import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return json({ error: "Authentication required" }, 401);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "Push service is not configured" }, 503);
  try {
    const { messageId } = await req.json();
    if (typeof messageId !== "string" || !/^[0-9a-f-]{36}$/i.test(messageId)) return json({ error: "Valid messageId required" }, 400);
    const userClient = createClient(url, anon, { global: { headers: { Authorization: auth } } });
    const token = auth.slice(7);
    const { data: userData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !userData.user) return json({ error: "Invalid session" }, 401);
    const userId = userData.user.id;
    const { data: message, error: messageError } = await userClient.from("listing_messages")
      .select("id,listing_id,buyer,sender,body").eq("id", messageId).maybeSingle();
    if (messageError || !message) return json({ error: "Message not found or not accessible" }, 404);
    if (message.sender !== userId) return json({ error: "Only the message sender can dispatch its notification" }, 403);
    const { data: listing, error: listingError } = await userClient.from("listings")
      .select("user_id,title").eq("id", message.listing_id).maybeSingle();
    if (listingError || !listing?.user_id) return json({ error: "Listing unavailable" }, 404);
    const recipientId = message.sender === message.buyer ? listing.user_id : message.buyer;
    if (recipientId === userId) return json({ sent: 0, reason: "No other recipient" });
    const admin = createClient(url, service);
    const { data: devices, error: deviceError } = await admin.from("expo_push_tokens")
      .select("expo_push_token").eq("user_id", recipientId);
    if (deviceError) throw deviceError;
    const valid = (devices || []).map((d: { expo_push_token: string }) => d.expo_push_token)
      .filter((t: string) => /^Expo(Push)?Token\\[.+\\]$/.test(t));
    if (!valid.length) return json({ sent: 0, reason: "Recipient has no registered devices" });
    const preview = String(message.body || "").replace(/\\s+/g, " ").slice(0, 120);
    const payload = valid.map((to: string) => ({ to, sound: "default", title: "New PartsPlug message", body: preview || "You received a new message", data: { screen: "messages", listingId: message.listing_id } }));
    const response = await fetch("https://exp.host/--/api/v2/push/send", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(payload) });
    if (!response.ok) return json({ error: "Expo push service rejected the request" }, 502);
    const result = await response.json();
    const tickets = result.data || [];
    const accepted = tickets.filter((t: { status?: string }) => t.status === "ok").length;
    return json({ sent: accepted, attempted: payload.length, tickets });
  } catch (error) {
    console.error("push dispatch failed", error);
    return json({ error: "Unable to dispatch notification" }, 500);
  }
});
