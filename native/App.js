import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { validateListingDraft, listingPayload, listingPhotoPath, MAX_PHOTOS } from './lib/listing-creation';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Linking, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { validateSellerProfile } from './lib/seller-profile';
import { searchSellers, toggleFollowed } from './lib/sellers';
import { summarizeInventory } from './lib/inventory';
import { validateMessage, groupConversations, sortThreadMessages, MAX_MESSAGE_LENGTH } from './lib/messages';
import { isListingMessageInsert } from './lib/realtime-messages';
import { filterBuilds } from './lib/builds';
import { searchListings } from './lib/catalog';
import { validateVehicle, normalizeVehicle, vehicleLabel, filterListingsForVehicle } from './lib/garage';
import { normalizeOrder, buildOrderTimeline, carrierTrackingUrl, formatOrderAmount } from './lib/order-tracking';
import { REASONS, validateDispute, validateDisputeNote, normalizeDispute } from './lib/disputes';
import { validateOrderReview, normalizeOrderReview } from './lib/order-reviews';
import { validateShipment } from './lib/shipping';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const supabase = url && key ? createClient(url, key, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false }
}) : null;

const initial = { display_name: '', bio: '', specialty: '', fulfillment_method: 'shipping', handling_days: '3' };

export default function App() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [profile, setProfile] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [inventory, setInventory] = useState([]);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [inventoryError, setInventoryError] = useState('');
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState('');
  const [activeConversation, setActiveConversation] = useState(null);
  const [messageDraft, setMessageDraft] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [builds, setBuilds] = useState([]);
  const [buildQuery, setBuildQuery] = useState('');
  const [buildsLoading, setBuildsLoading] = useState(false);
  const [buildsError, setBuildsError] = useState('');
  const [catalog, setCatalog] = useState([]);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [favoriteBusy, setFavoriteBusy] = useState([]);
  const [garage, setGarage] = useState([]);
  const [garageLoading, setGarageLoading] = useState(false);
  const [garageError, setGarageError] = useState('');
  const [vehicleForm, setVehicleForm] = useState({year:'',make:'',model:'',trim:'',engine:''});
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [garageSaving, setGarageSaving] = useState(false);
  const [orders, setOrders] = useState([]);
  const [orderEvents, setOrderEvents] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [disputes, setDisputes] = useState([]);
  const [disputeNotes, setDisputeNotes] = useState([]);
  const [disputeOrderId, setDisputeOrderId] = useState('');
  const [disputeReason, setDisputeReason] = useState('not_received');
  const [disputeDetails, setDisputeDetails] = useState('');
  const [disputeNoteDraft, setDisputeNoteDraft] = useState('');
  const [disputeBusy, setDisputeBusy] = useState(false);
  const [orderReviews, setOrderReviews] = useState([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewDraft, setReviewDraft] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [listingDraft, setListingDraft] = useState({title:'',price:'',brand:'',category:'',fitment:'',condition:'Used',description:''});
  const [listingPhotos, setListingPhotos] = useState([]);
  const [listingBusy, setListingBusy] = useState(false);
  const [shipmentCarrier, setShipmentCarrier] = useState('UPS');
  const [shipmentTracking, setShipmentTracking] = useState('');
  const [shipmentBusy, setShipmentBusy] = useState(false);
  const [sellerDirectory, setSellerDirectory] = useState([]);
  const [sellerQuery, setSellerQuery] = useState('');
  const [followedSellerIds, setFollowedSellerIds] = useState([]);
  const [sellerDirectoryLoading, setSellerDirectoryLoading] = useState(false);
  const [sellerDirectoryError, setSellerDirectoryError] = useState('');
  const [activeSeller, setActiveSeller] = useState(null);
  const [sellerListings, setSellerListings] = useState([]);
  const [sellerListingsLoading, setSellerListingsLoading] = useState(false);

  async function openDispute(order) {
    const checked = validateDispute({id:order.id,buyer_id:order.buyerId,status:order.status,test_mode:order.testMode}, disputeReason, disputeDetails, session.user.id);
    if (!checked.ok) return Alert.alert('Cannot open dispute', checked.error);
    setDisputeBusy(true);
    try {
      const { error } = await supabase.from('test_order_disputes').insert(checked.value);
      if (error) throw error;
      setDisputeDetails(''); setDisputeOrderId('');
      await refreshOrders();
      Alert.alert('Test dispute opened', 'Your dispute is recorded in the test workflow. No payment or refund was initiated.');
    } catch (error) { Alert.alert('Dispute not opened', error.message); }
    finally { setDisputeBusy(false); }
  }

  async function submitOrderReview(order) {
    const checked = validateOrderReview({id:order.id,buyer_id:order.buyerId,status:order.status,test_mode:order.testMode}, reviewRating, reviewDraft, session.user.id);
    if (!checked.ok) return Alert.alert('Review not submitted', checked.error);
    setReviewBusy(true);
    try {
      const { error } = await supabase.from('test_order_reviews').insert(checked.value);
      if (error) throw error;
      setReviewDraft('');
      await refreshOrders();
      Alert.alert('Test review saved', 'Your review is attached to this delivered test order. It is not a live verified purchase.');
    } catch (error) { Alert.alert('Review not submitted', error.message); }
    finally { setReviewBusy(false); }
  }

  async function addDisputeNote(orderId) {
    const checked = validateDisputeNote(disputeNoteDraft);
    if (!checked.ok) return Alert.alert('Response not sent', checked.error);
    setDisputeBusy(true);
    try {
      const { error } = await supabase.from('test_dispute_notes').insert({order_id:orderId,author_id:session.user.id,body:checked.body});
      if (error) throw error;
      setDisputeNoteDraft('');
      await refreshOrders();
    } catch (error) { Alert.alert('Response not sent', error.message); }
    finally { setDisputeBusy(false); }
  }

  async function submitShipment(order) {
    if (shipmentBusy) return;
    const checked = validateShipment(order, shipmentCarrier, shipmentTracking);
    if (!checked.ok) return Alert.alert('Shipment not saved', checked.error);
    setShipmentBusy(true);
    try {
      const { error } = await supabase.rpc('ship_test_order', checked.value);
      if (error) throw error;
      setShipmentTracking('');
      await refreshOrders();
      Alert.alert('Test shipment recorded', 'The seller shipment and tracking details were saved to the test order timeline. No shipping label was purchased.');
    } catch (error) { Alert.alert('Shipment not saved', error.message); }
    finally { setShipmentBusy(false); }
  }

  async function refreshOrders() {
    if (!session?.user?.id) { setOrders([]); setOrderEvents([]); return; }
    setOrdersLoading(true); setOrdersError('');
    try {
      const { data, error } = await supabase.from('marketplace_orders')
        .select('id,listing_id,buyer_id,seller_id,amount_cents,currency,status,test_mode,carrier,tracking_number,created_at')
        .or(`buyer_id.eq.${session.user.id},seller_id.eq.${session.user.id}`)
        .order('created_at', { ascending: false }).limit(50);
      if (error) throw error;
      const normalized = (data || []).map(row => normalizeOrder({ ...row, viewerRole: row.buyer_id === session.user.id ? 'buyer' : 'seller' })).filter(Boolean);
      setOrders(normalized);
      const ids = normalized.map(order => order.id);
      if (!ids.length) { setOrderEvents([]); setDisputes([]); setDisputeNotes([]); setOrderReviews([]); return; }
      const disputeResult = await supabase.from('test_order_disputes').select('order_id,reason,details,status,created_at,resolution_note').in('order_id', ids);
      if (disputeResult.error) throw disputeResult.error;
      const normalizedDisputes = (disputeResult.data || []).map(normalizeDispute).filter(Boolean);
      setDisputes(normalizedDisputes);
      const reviewResult = await supabase.from('test_order_reviews').select('order_id,rating,body,created_at').in('order_id', ids);
      if (reviewResult.error) throw reviewResult.error;
      setOrderReviews((reviewResult.data || []).map(normalizeOrderReview).filter(Boolean));
      if (normalizedDisputes.length) {
        const noteResult = await supabase.from('test_dispute_notes').select('id,order_id,author_id,body,created_at').in('order_id', normalizedDisputes.map(d => d.orderId)).order('created_at', {ascending:true}).limit(200);
        if (noteResult.error) throw noteResult.error;
        setDisputeNotes(noteResult.data || []);
      } else setDisputeNotes([]);
      const eventResult = await supabase.from('marketplace_order_events')
        .select('id,order_id,event_type,from_status,to_status,carrier,tracking_number,created_at')
        .in('order_id', ids).order('created_at', { ascending: true }).limit(500);
      if (eventResult.error) throw eventResult.error;
      setOrderEvents(eventResult.data || []);
    } catch (error) { setOrdersError(error.message || 'Orders could not be loaded.'); }
    finally { setOrdersLoading(false); }
  }

  useEffect(() => {
    if (session?.user?.id) refreshOrders();
    else { setOrders([]); setOrderEvents([]); }
  }, [session?.user?.id]);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session)).finally(() => setLoading(false));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.user) return;
    let alive = true;
    supabase.from('seller_profiles').select('display_name,bio,specialty,fulfillment_method,handling_days')
      .eq('user_id', session.user.id).maybeSingle()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) Alert.alert('Profile unavailable', error.message);
        if (data) setProfile({ ...initial, ...data, handling_days: String(data.handling_days) });
      });
    return () => { alive = false; };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!supabase) return;
    refreshSellerDirectory();
  }, [session?.user?.id]);

  useEffect(() => {
    if (!session?.user?.id) { setInventory([]); return; }
    let alive = true;
    setInventoryLoading(true); setInventoryError('');
    supabase.from('listings').select('id,title,price,brand,category,fitment,condition,sold,created_at')
      .eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(50)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setInventoryError(error.message);
        else setInventory(data || []);
        setInventoryLoading(false);
      });
    return () => { alive = false; };
  }, [session?.user?.id]);

  async function refreshSellerDirectory() {
    setSellerDirectoryLoading(true); setSellerDirectoryError('');
    try {
      const { data, error } = await supabase.from('seller_profiles').select('user_id,display_name,bio,specialty,fulfillment_method,handling_days').order('display_name', { ascending: true }).limit(100);
      if (error) throw error;
      setSellerDirectory(data || []);
      if (session?.user?.id) {
        const { data: follows, error: followError } = await supabase.from('seller_follows').select('seller').eq('follower', session.user.id).limit(500);
        if (followError) throw followError;
        setFollowedSellerIds((follows || []).map(row => row.seller));
      } else setFollowedSellerIds([]);
    } catch (error) { setSellerDirectoryError(error.message); }
    finally { setSellerDirectoryLoading(false); }
  }

  async function toggleSellerFollow(seller) {
    if (!session?.user?.id) return Alert.alert('Sign in required', 'Sign in to follow PartsPlug sellers.');
    if (seller.userId === session.user.id) return;
    const following = followedSellerIds.includes(seller.userId);
    const result = following
      ? await supabase.from('seller_follows').delete().eq('follower', session.user.id).eq('seller', seller.userId)
      : await supabase.from('seller_follows').insert({ follower: session.user.id, seller: seller.userId });
    if (result.error) return Alert.alert('Follow not updated', result.error.message);
    setFollowedSellerIds(current => toggleFollowed(current, seller.userId));
  }

  async function openSellerStorefront(seller) {
    setActiveSeller(seller); setSellerListings([]); setSellerListingsLoading(true);
    const { data, error } = await supabase.from('listings').select('id,user_id,title,price,brand,category,fitment,condition,description,photo_path,sold,created_at')
      .eq('user_id', seller.userId).eq('sold', false).order('created_at', { ascending: false }).limit(50);
    if (error) Alert.alert('Storefront unavailable', error.message);
    else setSellerListings(data || []);
    setSellerListingsLoading(false);
  }

  async function refreshInventory() {
    if (!session?.user?.id) return;
    setInventoryLoading(true); setInventoryError('');
    const { data, error } = await supabase.from('listings').select('id,title,price,brand,category,fitment,condition,sold,created_at')
      .eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(50);
    if (error) setInventoryError(error.message); else setInventory(data || []);
    setInventoryLoading(false);
  }

  useEffect(() => {
    if (!session?.user?.id) { setMessages([]); setActiveConversation(null); return; }
    let alive = true;
    (async () => {
      setMessagesLoading(true); setMessagesError('');
      const { data, error } = await supabase.from('listing_messages')
        .select('id,listing_id,buyer,sender,body,created_at,listings(title)')
        .order('created_at', { ascending: false }).limit(200);
      if (!alive) return;
      if (error) setMessagesError(error.message); else setMessages(data || []);
      setMessagesLoading(false);
    })();
    return () => { alive = false; };
  }, [session?.user?.id]);

  async function refreshMessages() {
    if (!session?.user?.id) return;
    setMessagesLoading(true); setMessagesError('');
    const { data, error } = await supabase.from('listing_messages')
      .select('id,listing_id,buyer,sender,body,created_at,listings(title)')
      .order('created_at', { ascending: false }).limit(200);
    if (error) setMessagesError(error.message);
    else setMessages(data || []);
    setMessagesLoading(false);
  }

  useEffect(() => {
    if (!session?.user?.id || !supabase) return;
    const channel = supabase.channel('partsplug-listing-messages')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'listing_messages'
      }, payload => {
        // Treat Realtime as an invalidation signal; reload through RLS instead
        // of trusting event contents as the source of inbox data.
        if (isListingMessageInsert(payload)) refreshMessages();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [session?.user?.id]);

  async function refreshGarage() {
    if (!session?.user?.id) { setGarage([]); return; }
    setGarageLoading(true); setGarageError('');
    const { data, error } = await supabase.from('garage').select('id,year,make,model,trim,engine').eq('user_id', session.user.id).order('year', {ascending:false}).limit(30);
    if (error) setGarageError(error.message);
    else { const rows=(data||[]).map(normalizeVehicle).filter(Boolean); setGarage(rows); setSelectedVehicleId(current=>rows.some(v=>v.id===current)?current:(rows[0]?.id||'')); }
    setGarageLoading(false);
  }

  async function saveVehicle() {
    if (!session?.user?.id || garageSaving) return;
    const checked=validateVehicle(vehicleForm);
    if (!checked.ok) return Alert.alert('Vehicle details needed', checked.error);
    setGarageSaving(true);
    try {
      const {data,error}=await supabase.from('garage').insert({user_id:session.user.id,...checked.value}).select('id,year,make,model,trim,engine').single();
      if(error) throw error;
      const vehicle=normalizeVehicle(data);
      if(vehicle){setGarage(current=>[vehicle,...current]);setSelectedVehicleId(vehicle.id);setVehicleForm({year:'',make:'',model:'',trim:'',engine:''});}
    } catch(error){Alert.alert('Vehicle not saved',error.message);}
    finally{setGarageSaving(false);}
  }

  async function removeVehicle(vehicle) {
    const {error}=await supabase.from('garage').delete().eq('id',vehicle.id).eq('user_id',session.user.id);
    if(error) return Alert.alert('Vehicle not removed',error.message);
    setGarage(current=>current.filter(v=>v.id!==vehicle.id));
    if(selectedVehicleId===vehicle.id) setSelectedVehicleId('');
  }

  async function refreshCatalog() {
    setCatalogLoading(true); setCatalogError('');
    const { data, error } = await supabase.from('listings')
      .select('id,user_id,title,price,brand,category,fitment,condition,description,photo_path,sold,created_at')
      .order('created_at', { ascending: false }).limit(100);
    if (error) setCatalogError(error.message); else setCatalog(data || []);
    setCatalogLoading(false);
  }

  useEffect(() => {
    let alive = true;
    (async () => {
      setCatalogLoading(true);
      const { data, error } = await supabase.from('listings')
        .select('id,user_id,title,price,brand,category,fitment,condition,description,photo_path,sold,created_at')
        .order('created_at', { ascending: false }).limit(100);
      if (!alive) return;
      if (error) setCatalogError(error.message); else setCatalog(data || []);
      setCatalogLoading(false);
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!session?.user?.id) { setGarage([]); setSelectedVehicleId(''); return; }
    refreshGarage();
  }, [session?.user?.id]);

  useEffect(() => {
    if (!session?.user?.id) { setFavoriteIds([]); return; }
    let alive = true;
    supabase.from('favorites').select('listing_id').eq('user_id', session.user.id)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setCatalogError(error.message);
        else setFavoriteIds((data || []).map(row => row.listing_id));
      });
    return () => { alive = false; };
  }, [session?.user?.id]);

  async function toggleFavorite(item) {
    if (!session?.user?.id) return Alert.alert('Sign in required', 'Sign in to save parts to your favorites.');
    if (favoriteBusy.includes(item.id)) return;
    setFavoriteBusy(current => [...current, item.id]);
    const isSaved = favoriteIds.includes(item.id);
    try {
      const result = isSaved
        ? await supabase.from('favorites').delete().eq('user_id', session.user.id).eq('listing_id', item.id)
        : await supabase.from('favorites').insert({ user_id: session.user.id, listing_id: item.id });
      if (result.error) throw result.error;
      setFavoriteIds(current => isSaved ? current.filter(id => id !== item.id) : [...current, item.id]);
    } catch (error) { Alert.alert('Favorite not updated', error.message); }
    finally { setFavoriteBusy(current => current.filter(id => id !== item.id)); }
  }

  async function refreshBuilds() {
    setBuildsLoading(true); setBuildsError('');
    const { data, error } = await supabase.from('community_builds')
      .select('id,owner,title,vehicle,description,photo_paths,created_at')
      .order('created_at', { ascending: false }).limit(60);
    if (error) setBuildsError(error.message);
    else setBuilds(data || []);
    setBuildsLoading(false);
  }

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    (async () => {
      setBuildsLoading(true);
      const { data, error } = await supabase.from('community_builds')
        .select('id,owner,title,vehicle,description,photo_paths,created_at')
        .order('created_at', { ascending: false }).limit(60);
      if (!alive) return;
      if (error) setBuildsError(error.message);
      else setBuilds(data || []);
      setBuildsLoading(false);
    })();
    return () => { alive = false; };
  }, []);

  async function sendMessage() {
    if (!activeConversation || sendingMessage) return;
    const checked = validateMessage(messageDraft);
    if (!checked.ok) return Alert.alert('Message not sent', checked.error);
    setSendingMessage(true);
    try {
      const { error } = await supabase.from('listing_messages').insert({
        listing_id: activeConversation.listing_id,
        buyer: activeConversation.buyer,
        body: checked.body
      });
      if (error) throw error;
      setMessageDraft('');
      await refreshMessages();
    } catch (error) { Alert.alert('Message not sent', error.message); }
    finally { setSendingMessage(false); }
  }

  function updateListingDraft(field,value){setListingDraft(current=>({...current,[field]:value}));}

  async function chooseListingPhotos(){
    const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:true,selectionLimit:MAX_PHOTOS,quality:0.72});
    if(!result.canceled){setListingPhotos(result.assets.slice(0,MAX_PHOTOS));}
  }

  async function createListing(){
    if(!session?.user?.id||listingBusy)return;
    const checked=validateListingDraft({...listingDraft,photos:listingPhotos});
    if(!checked.ok)return Alert.alert('Check listing details',checked.error);
    setListingBusy(true);
    let listingId=null; const uploaded=[];
    try{
      const {data:created,error:createError}=await supabase.from('listings').insert(listingPayload(checked.value,session.user.id)).select('id').single();
      if(createError)throw createError; listingId=created.id;
      for(let i=0;i<listingPhotos.length;i++){
        const asset=listingPhotos[i];
        const processed=await ImageManipulator.manipulateAsync(asset.uri,[],{compress:0.72,format:ImageManipulator.SaveFormat.JPEG});
        const response=await fetch(processed.uri); if(!response.ok)throw new Error('Could not read selected photo '+(i+1)+'.');
        const bytes=await response.arrayBuffer();
        if(bytes.byteLength>2*1024*1024)throw new Error('Each photo must be 2 MB or smaller.');
        const path=listingPhotoPath(session.user.id,listingId,i,'jpg');
        const {error:uploadError}=await supabase.storage.from('listing-photos').upload(path,bytes,{contentType:'image/jpeg',upsert:false});
        if(uploadError)throw uploadError; uploaded.push(path);
      }
      if(uploaded.length){const {error:updateError}=await supabase.from('listings').update({photo_path:uploaded[0],extra_photos:uploaded.slice(1)}).eq('id',listingId).eq('user_id',session.user.id);if(updateError)throw updateError;}
      setListingDraft({title:'',price:'',brand:'',category:'',fitment:'',condition:'Used',description:''});setListingPhotos([]);
      await Promise.all([refreshInventory(),refreshCatalog()]);
      Alert.alert('Listing published','Your part is now available in the PartsPlug marketplace.');
    }catch(error){
      if(uploaded.length)await supabase.storage.from('listing-photos').remove(uploaded).catch(()=>{});
      if(listingId)await supabase.from('listings').delete().eq('id',listingId).eq('user_id',session.user.id);
      Alert.alert('Listing not published',error.message||'Please try again.');
    }finally{setListingBusy(false);}
  }

  async function toggleSold(item) {
    const { data, error } = await supabase.from('listings').update({ sold: !item.sold })
      .eq('id', item.id).eq('user_id', session.user.id).select('id,sold').maybeSingle();
    if (error || !data) return Alert.alert('Listing not updated', error?.message || 'No listing was changed.');
    setInventory(current => current.map(row => row.id === item.id ? { ...row, sold: data.sold } : row));
  }

  async function authenticate(mode) {
    if (!supabase) return Alert.alert('Configuration needed', 'Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in native/.env.');
    setSaving(true);
    try {
      const result = mode === 'signup'
        ? await supabase.auth.signUp({ email: email.trim(), password })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) throw result.error;
      if (!result.data.session) Alert.alert('Check your email', 'Confirm your email, then sign in to continue.');
      else setSession(result.data.session);
    } catch (error) { Alert.alert('Authentication failed', error.message); }
    finally { setSaving(false); }
  }

  async function saveProfile() {
    const checked = validateSellerProfile(profile);
    if (!checked.ok) return Alert.alert('Check your shop details', checked.error);
    setSaving(true);
    try {
      const { error } = await supabase.from('seller_profiles').upsert({
        user_id: session.user.id,
        ...checked.value
      }, { onConflict: 'user_id' });
      if (error) throw error;
      setSaved(true);
      Alert.alert('Shop profile saved', 'Your seller profile is now available to the PartsPlug marketplace.');
    } catch (error) { Alert.alert('Could not save profile', error.message); }
    finally { setSaving(false); }
  }

  const update = (field, value) => { setSaved(false); setProfile(current => ({ ...current, [field]: value })); };
  const inventorySummary = summarizeInventory(inventory);
  if (loading) return <SafeAreaView style={styles.center}><ActivityIndicator color="#d7ff55" /></SafeAreaView>;

  return <SafeAreaView style={styles.screen}>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.brand}>PARTSPLUG<Text style={styles.dot}>.</Text></Text>
        <Text style={styles.kicker}>SELLER STUDIO · NATIVE PREVIEW</Text>
        {!session ? <>
          <Text style={styles.heading}>Sign in to start selling.</Text>
          <Text style={styles.muted}>Use your existing PartsPlug account. Seller setup is saved to your Supabase profile.</Text>
          <Field label="EMAIL" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
          <Field label="PASSWORD" value={password} onChangeText={setPassword} secureTextEntry />
          <Action title="Sign in" onPress={() => authenticate('login')} disabled={saving} />
          <Action title="Create account" secondary onPress={() => authenticate('signup')} disabled={saving} />
        </> : <>
          <Text style={styles.heading}>Build your seller profile.</Text>
          <Text style={styles.muted}>Tell buyers what you sell and how quickly you ship. You can update these details later.</Text>
          <Field label="SHOP NAME" value={profile.display_name} onChangeText={v => update('display_name', v)} placeholder="e.g. Northern VA Performance" />
          <Field label="ABOUT YOUR SHOP" value={profile.bio} onChangeText={v => update('bio', v)} placeholder="What should buyers know?" multiline />
          <Field label="SPECIALTY" value={profile.specialty} onChangeText={v => update('specialty', v)} placeholder="BMW, Honda, wheels, OEM parts…" />
          <Text style={styles.label}>FULFILLMENT</Text>
          <View style={styles.choices}>
            {['shipping', 'pickup', 'both'].map(v => <Pressable key={v} onPress={() => update('fulfillment_method', v)} style={[styles.choice, profile.fulfillment_method === v && styles.selected]}><Text style={styles.choiceText}>{v === 'pickup' ? 'Pickup' : v === 'both' ? 'Both' : 'Shipping'}</Text></Pressable>)}
          </View>
          <Field label="HANDLING TIME (DAYS)" value={profile.handling_days} onChangeText={v => update('handling_days', v)} keyboardType="number-pad" />
          <Action title={saving ? 'Saving…' : 'Save seller profile'} onPress={saveProfile} disabled={saving} />
          {saved && <Text style={styles.success}>✓ Profile saved</Text>}
          <Text style={styles.sectionHeading}>CREATE A LISTING</Text>
          <Text style={styles.muted}>Publish a part with up to five JPEG photos. Each photo must be 2 MB or smaller.</Text>
          <Field label="PART TITLE (1–80 CHARACTERS)" value={listingDraft.title} onChangeText={v=>updateListingDraft('title',v)} placeholder="e.g. B58 charge pipe" maxLength={80}/>
          <Field label="PRICE (USD)" value={listingDraft.price} onChangeText={v=>updateListingDraft('price',v)} keyboardType="decimal-pad" placeholder="149.99"/>
          <Field label="BRAND" value={listingDraft.brand} onChangeText={v=>updateListingDraft('brand',v)} placeholder="OEM, Mishimoto…" maxLength={60}/>
          <Field label="CATEGORY" value={listingDraft.category} onChangeText={v=>updateListingDraft('category',v)} placeholder="Engine, wheels, suspension…" maxLength={60}/>
          <Field label="VEHICLE FITMENT" value={listingDraft.fitment} onChangeText={v=>updateListingDraft('fitment',v)} placeholder="Year, make, model and trim" maxLength={300}/>
          <Text style={styles.label}>CONDITION</Text><View style={styles.choices}>{['New','Used','Refurbished','For parts'].map(v=><Pressable key={v} onPress={()=>updateListingDraft('condition',v)} style={[styles.choice,listingDraft.condition===v&&styles.selected]}><Text style={styles.choiceText}>{v}</Text></Pressable>)}</View>
          <Field label="DESCRIPTION" value={listingDraft.description} onChangeText={v=>updateListingDraft('description',v)} placeholder="Describe condition, included hardware and known defects…" multiline maxLength={4000}/>
          <Action title={'Choose photos ('+listingPhotos.length+'/'+MAX_PHOTOS+')'} secondary onPress={chooseListingPhotos}/>
          {listingPhotos.map((photo,index)=><View key={photo.assetId||photo.uri} style={styles.inventoryCard}><Image source={{uri:photo.uri}} style={styles.buildPhoto}/><Action title="Remove photo" secondary onPress={()=>setListingPhotos(current=>current.filter((_,i)=>i!==index))}/></View>)}
          <Action title={listingBusy?'Publishing listing…':'Publish listing'} onPress={createListing} disabled={listingBusy}/>
          <Text style={styles.sectionHeading}>SELLER STOREFRONTS</Text>
          <Text style={styles.muted}>Discover public shops, browse available parts and follow sellers.</Text>
          <Field label="SEARCH SELLERS" value={sellerQuery} onChangeText={setSellerQuery} placeholder="Shop name, specialty or description…" />
          <Action title={sellerDirectoryLoading ? 'Loading sellers…' : 'Refresh seller directory'} secondary onPress={refreshSellerDirectory} disabled={sellerDirectoryLoading} />
          {!!sellerDirectoryError && <Text style={styles.error}>{sellerDirectoryError}</Text>}
          {searchSellers(sellerDirectory, sellerQuery).filter(seller => seller.userId !== session.user.id).map(seller => <View key={seller.userId} style={styles.inventoryCard}>
            <Text style={styles.inventoryTitle}>{seller.displayName}</Text>
            {!!seller.specialty && <Text style={styles.inventoryPrice}>{seller.specialty}</Text>}
            {!!seller.bio && <Text style={styles.muted}>{seller.bio}</Text>}
            <Text style={styles.footer}>{seller.fulfillmentMethod === 'both' ? 'Shipping & pickup' : seller.fulfillmentMethod === 'pickup' ? 'Local pickup' : 'Ships orders'} · {seller.handlingDays} handling day(s)</Text>
            <Action title="View storefront" secondary onPress={() => openSellerStorefront(seller)} />
            <Action title={followedSellerIds.includes(seller.userId) ? 'Unfollow seller' : 'Follow seller'} secondary onPress={() => toggleSellerFollow(seller)} />
          </View>)}
          {!sellerDirectoryLoading && !sellerDirectoryError && searchSellers(sellerDirectory, sellerQuery).filter(seller => seller.userId !== session.user.id).length === 0 && <Text style={styles.muted}>No seller profiles match that search.</Text>}
          {activeSeller && <View style={styles.inventoryCard}>
            <Text style={styles.inventoryTitle}>{activeSeller.displayName} · STOREFRONT</Text>
            {!!activeSeller.bio && <Text style={styles.muted}>{activeSeller.bio}</Text>}
            <Action title="Close storefront" secondary onPress={() => {setActiveSeller(null);setSellerListings([]);}} />
            {sellerListingsLoading && <ActivityIndicator color="#d7ff55" />}
            {sellerListings.map(item => <View key={item.id} style={styles.messageBubble}>
              <Text style={styles.messageBody}>{item.title}</Text>
              <Text style={styles.inventoryPrice}>{'
          <Text style={styles.muted}>{inventorySummary.active} available · {inventorySummary.sold} sold · ${inventorySummary.activeValue.toFixed(2)} active value. Your 50 most recent listings.</Text>
          <Action title={inventoryLoading ? 'Refreshing…' : 'Refresh inventory'} secondary onPress={refreshInventory} disabled={inventoryLoading} />
          {!!inventoryError && <Text style={styles.error}>{inventoryError}</Text>}
          {!inventoryLoading && inventory.length === 0 && !inventoryError && <Text style={styles.muted}>No listings found yet.</Text>}
          {inventory.map(item => <View key={item.id} style={styles.inventoryCard}>
            <Text style={styles.inventoryTitle}>{item.title}</Text>
            <Text style={styles.muted}>{[item.brand, item.category, item.condition].filter(Boolean).join(' · ')}</Text>
            <Text style={styles.inventoryPrice}>${Number(item.price || 0).toFixed(2)} · {item.sold ? 'SOLD' : 'AVAILABLE'}</Text>
            {!!item.fitment && <Text style={styles.muted}>Fitment: {item.fitment}</Text>}
            <Action title={item.sold ? 'Mark available' : 'Mark sold'} secondary onPress={() => toggleSold(item)} />
          </View>)}
          <Text style={styles.sectionHeading}>ORDERS & TRACKING</Text>
          <Text style={styles.muted}>Your purchases and sales, with the shipment activity recorded by PartsPlug. Carrier links open the carrier website; PartsPlug does not verify carrier scans.</Text>
          <Action title={ordersLoading ? 'Refreshing orders…' : 'Refresh orders'} secondary onPress={refreshOrders} disabled={ordersLoading} />
          {!!ordersError && <Text style={styles.error}>{ordersError}</Text>}
          {!ordersLoading && !ordersError && orders.length === 0 && <Text style={styles.muted}>No orders are associated with this account yet.</Text>}
          {orders.map(order => {
            const timeline = buildOrderTimeline(order, orderEvents);
            const trackingUrl = carrierTrackingUrl(order.carrier, order.trackingNumber);
            return <View key={order.id} style={styles.inventoryCard}>
              <Text style={styles.inventoryTitle}>{order.role === 'buyer' ? 'Purchase' : 'Sale'} · {order.status.toUpperCase()}</Text>
              <Text style={styles.inventoryPrice}>{formatOrderAmount(order)}</Text>
              {!!order.trackingNumber && <Text style={styles.muted}>{order.carrier || 'Carrier'} · {order.trackingNumber}</Text>}
              {!!trackingUrl && <Action title="Open carrier tracking" secondary onPress={() => Linking.openURL(trackingUrl).catch(error => Alert.alert('Tracking unavailable', error.message))} />}
              <Text style={styles.label}>ORDER ACTIVITY</Text>
              {timeline.map(event => <View key={event.id} style={styles.messageBubble}>
                <Text style={styles.messageBody}>{event.type.replace(/_/g, ' ')}{event.status ? ` · ${event.status}` : ''}</Text>
                {!!event.trackingNumber && <Text style={styles.messageTime}>{event.carrier || 'Carrier'} · {event.trackingNumber}</Text>}
                <Text style={styles.messageTime}>{new Date(event.createdAt).toLocaleString()}</Text>
              </View>)}
              {order.role === 'seller' && order.status === 'paid' && order.testMode && <>
                <Text style={styles.label}>FULFILL TEST ORDER</Text>
                <Text style={styles.muted}>Record the carrier and tracking number. This does not buy a label or charge you.</Text>
                <Field label="CARRIER (UPS, USPS, FEDEX, DHL)" value={shipmentCarrier} onChangeText={setShipmentCarrier} placeholder="UPS" autoCapitalize="characters" />
                <Field label="TRACKING NUMBER" value={shipmentTracking} onChangeText={setShipmentTracking} placeholder="Enter 8–40 letters or numbers" autoCapitalize="characters" maxLength={40} />
                <Action title={shipmentBusy ? 'Recording shipment…' : 'Mark shipped & save tracking'} onPress={() => submitShipment(order)} disabled={shipmentBusy} />
              </>}
              <Text style={styles.label}>BUYER PROTECTION · TEST MODE</Text>
              {(() => { const dispute = disputes.find(d => d.orderId === order.id); const notes = disputeNotes.filter(n => n.order_id === order.id); return <>
                {dispute ? <>
                  <Text style={styles.inventoryPrice}>Dispute: {dispute.status.toUpperCase()} · {dispute.reason.replace(/_/g,' ')}</Text>
                  <Text style={styles.muted}>{dispute.details}</Text>
                  {notes.map(note => <View key={note.id} style={styles.messageBubble}><Text style={styles.messageBody}>{note.body}</Text><Text style={styles.messageTime}>{new Date(note.created_at).toLocaleString()}</Text></View>)}
                  {['open','reviewing'].includes(dispute.status) && <>
                    <Field label="ADD DISPUTE RESPONSE" value={disputeNoteDraft} onChangeText={setDisputeNoteDraft} placeholder="Share information with the other participant…" multiline maxLength={2000} />
                    <Action title={disputeBusy ? 'Sending…' : 'Send response'} secondary disabled={disputeBusy} onPress={() => addDisputeNote(order.id)} />
                  </>}
                  {!!dispute.resolutionNote && <Text style={styles.muted}>Resolution: {dispute.resolutionNote}</Text>}
                </> : order.role === 'buyer' && ['paid','shipped','delivered'].includes(order.status) && <>
                  {disputeOrderId === order.id ? <>
                    <Text style={styles.muted}>Choose a reason and explain the issue. This is a test-only workflow.</Text>
                    <View style={styles.choices}>{REASONS.map(reason => <Pressable key={reason} onPress={() => setDisputeReason(reason)} style={[styles.choice,disputeReason===reason&&styles.selected]}><Text style={styles.choiceText}>{reason.replace(/_/g,' ')}</Text></Pressable>)}</View>
                    <Field label="DISPUTE DETAILS (10–2,000 CHARACTERS)" value={disputeDetails} onChangeText={setDisputeDetails} multiline maxLength={2000} placeholder="Describe what happened…" />
                    <Action title={disputeBusy ? 'Opening…' : 'Submit test dispute'} disabled={disputeBusy} onPress={() => openDispute(order)} />
                    <Action title="Cancel" secondary onPress={() => setDisputeOrderId('')} />
                  </> : <Action title="Open buyer protection dispute" secondary onPress={() => {setDisputeOrderId(order.id);setDisputeReason('not_received');setDisputeDetails('');}} />}
                </> : <Text style={styles.footer}>Dispute submission is available to buyers on eligible test orders only.</Text>}
              </>; })()}
              <Text style={styles.label}>PURCHASE REVIEW · TEST MODE</Text>
              {(() => { const review = orderReviews.find(r => r.orderId === order.id); return review ? <>
                <Text style={styles.inventoryPrice}>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)} · Test purchase review</Text>
                <Text style={styles.muted}>{review.body}</Text>
              </> : order.role === 'buyer' && order.status === 'delivered' ? <>
                <Text style={styles.muted}>Leave feedback after delivery. The database permits one review from the buyer for this test order.</Text>
                <View style={styles.choices}>{[1,2,3,4,5].map(star=><Pressable key={star} accessibilityRole="button" onPress={()=>setReviewRating(star)} style={[styles.choice,reviewRating===star&&styles.selected]}><Text style={styles.choiceText}>{star} ★</Text></Pressable>)}</View>
                <Field label="YOUR REVIEW (5–1,000 CHARACTERS)" value={reviewDraft} onChangeText={setReviewDraft} multiline maxLength={1000} placeholder="Describe the item and seller experience…" />
                <Action title={reviewBusy?'Saving review…':'Submit test review'} disabled={reviewBusy} onPress={()=>submitOrderReview(order)} />
              </> : <Text style={styles.footer}>A buyer review becomes available after delivery of an eligible test order.</Text>; })()}
            </View>;
          })}
          <Text style={styles.sectionHeading}>MY GARAGE</Text>
          <Text style={styles.muted}>Add your vehicles to narrow parts results to listings whose fitment text explicitly includes the year, make and model. This is a discovery aid, not a guaranteed compatibility check.</Text>
          <Field label="YEAR" value={vehicleForm.year} onChangeText={v=>setVehicleForm(x=>({...x,year:v}))} keyboardType="number-pad" placeholder="2018" />
          <Field label="MAKE" value={vehicleForm.make} onChangeText={v=>setVehicleForm(x=>({...x,make:v}))} placeholder="BMW" />
          <Field label="MODEL" value={vehicleForm.model} onChangeText={v=>setVehicleForm(x=>({...x,model:v}))} placeholder="X3" />
          <Field label="TRIM (OPTIONAL)" value={vehicleForm.trim} onChangeText={v=>setVehicleForm(x=>({...x,trim:v}))} placeholder="M40i" />
          <Field label="ENGINE (OPTIONAL)" value={vehicleForm.engine} onChangeText={v=>setVehicleForm(x=>({...x,engine:v}))} placeholder="3.0L turbo" />
          <Action title={garageSaving?'Saving vehicle…':'Add vehicle to garage'} onPress={saveVehicle} disabled={garageSaving} />
          <Action title={garageLoading?'Refreshing garage…':'Refresh garage'} secondary onPress={refreshGarage} disabled={garageLoading} />
          {!!garageError && <Text style={styles.error}>{garageError}</Text>}
          {garage.map(vehicle=><View key={vehicle.id} style={[styles.inventoryCard,selectedVehicleId===vehicle.id&&styles.selectedConversation]}>
            <Pressable accessibilityRole="button" onPress={()=>setSelectedVehicleId(vehicle.id)}><Text style={styles.inventoryTitle}>{vehicleLabel(vehicle)}</Text><Text style={styles.muted}>{vehicle.engine||'Engine not specified'}</Text></Pressable>
            <Action title="Remove vehicle" secondary onPress={()=>removeVehicle(vehicle)} />
          </View>)}
          {!!selectedVehicleId && <Action title="Show all parts" secondary onPress={()=>setSelectedVehicleId('')} />}
          <Text style={styles.sectionHeading}>PARTS MARKETPLACE</Text>
          <Text style={styles.muted}>Browse active listings, search by vehicle fitment and save parts to your favorites.</Text>
          <Field label="SEARCH PARTS" value={catalogQuery} onChangeText={setCatalogQuery} placeholder="Part, brand, category or vehicle…" />
          <Action title={catalogLoading ? 'Loading marketplace…' : 'Refresh marketplace'} secondary onPress={refreshCatalog} disabled={catalogLoading} />
          {!!catalogError && <Text style={styles.error}>{catalogError}</Text>}
          {(selectedVehicleId ? filterListingsForVehicle(searchListings(catalog, catalogQuery), garage.find(v=>v.id===selectedVehicleId)) : searchListings(catalog, catalogQuery)).map(item => {
            const photoUrl = item.photoPath ? supabase.storage.from('listing-photos').getPublicUrl(item.photoPath).data.publicUrl : null;
            const isSaved = favoriteIds.includes(item.id);
            return <View key={item.id} style={styles.inventoryCard}>
              {!!photoUrl && <Image source={{uri:photoUrl}} accessibilityLabel={item.title + ' listing photo'} style={styles.buildPhoto} />}
              <Text style={styles.inventoryTitle}>{item.title}</Text>
              <Text style={styles.inventoryPrice}>{item.price === null ? 'Contact seller' : '
          <Text style={styles.muted}>Explore public vehicle projects shared by the PartsPlug community.</Text>
          <Field label="SEARCH BUILDS" value={buildQuery} onChangeText={setBuildQuery} placeholder="Search cars, titles or modifications…" />
          <Action title={buildsLoading ? 'Loading builds…' : 'Refresh public builds'} secondary onPress={refreshBuilds} disabled={buildsLoading} />
          {!!buildsError && <Text style={styles.error}>{buildsError}</Text>}
          {filterBuilds(builds, buildQuery).map(build => {
            const photoPath = build.photoPaths[0];
            const photoUrl = photoPath ? supabase.storage.from('community-build-photos').getPublicUrl(photoPath).data.publicUrl : null;
            return <View key={build.id} style={styles.inventoryCard}>
              {!!photoUrl && <Image source={{ uri: photoUrl }} accessibilityLabel={build.title + ' build photo'} style={styles.buildPhoto} />}
              <Text style={styles.inventoryTitle}>{build.title}</Text>
              <Text style={styles.inventoryPrice}>{build.vehicle}</Text>
              {!!build.description && <Text style={styles.muted}>{build.description}</Text>}
              <Text style={styles.footer}>{build.photoPaths.length} photo(s) · {build.createdAt ? new Date(build.createdAt).toLocaleDateString() : 'Community build'}</Text>
            </View>;
          })}
          {!buildsLoading && !buildsError && filterBuilds(builds, buildQuery).length === 0 && <Text style={styles.muted}>No public builds match that search.</Text>}
          <Text style={styles.sectionHeading}>MESSAGES</Text>
          <Text style={styles.muted}>Conversations are grouped by listing and buyer. Access is controlled by your Supabase participant policies.</Text>
          <Action title={messagesLoading ? 'Refreshing messages…' : 'Refresh messages'} secondary onPress={refreshMessages} disabled={messagesLoading} />
          {!!messagesError && <Text style={styles.error}>{messagesError}</Text>}
          {groupConversations(messages, session.user.id).map(conversation => <Pressable key={conversation.key} accessibilityRole="button" onPress={() => { setActiveConversation(conversation); setMessageDraft(''); }} style={[styles.inventoryCard, activeConversation?.key === conversation.key && styles.selectedConversation]}>
            <Text style={styles.inventoryTitle}>{conversation.title}</Text>
            <Text style={styles.muted}>{conversation.sentByMe ? 'You: ' : 'Buyer: '}{conversation.preview}</Text>
            <Text style={styles.footer}>{conversation.count} loaded message(s) · {new Date(conversation.latest.created_at).toLocaleString()}</Text>
          </Pressable>)}
          {activeConversation && <>
            <Text style={styles.label}>CONVERSATION · {activeConversation.title}</Text>
            {sortThreadMessages(messages.filter(m => m.listing_id === activeConversation.listing_id && m.buyer === activeConversation.buyer)).map(m => <View key={m.id} style={[styles.messageBubble, m.sender === session.user.id && styles.myMessage]}>
              <Text style={styles.messageBody}>{m.body}</Text>
              <Text style={styles.messageTime}>{new Date(m.created_at).toLocaleString()}</Text>
            </View>)}
            <Field label="YOUR MESSAGE" value={messageDraft} onChangeText={setMessageDraft} placeholder="Write to this buyer…" multiline maxLength={MAX_MESSAGE_LENGTH} />
            <Text style={styles.footer}>{messageDraft.trim().length}/{MAX_MESSAGE_LENGTH} characters</Text>
            <Action title={sendingMessage ? 'Sending…' : 'Send message'} onPress={sendMessage} disabled={sendingMessage || !messageDraft.trim()} />
          </>}
          <Action title="Sign out" secondary onPress={() => supabase.auth.signOut()} />
        </>}
        <Text style={styles.footer}>Test mode only · No payments · No shipping labels · Your existing RLS policies protect profile writes.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function Field({ label, ...props }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput placeholderTextColor="#777" style={[styles.input, props.multiline && styles.multiline]} {...props} /></View>;
}
function Action({ title, onPress, secondary, disabled }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.action, secondary && styles.secondary, disabled && styles.disabled]}><Text style={styles.actionText}>{title}</Text></Pressable>;
}
const styles = StyleSheet.create({
  flex:{flex:1},screen:{flex:1,backgroundColor:'#111'},center:{flex:1,backgroundColor:'#111',alignItems:'center',justifyContent:'center'},content:{padding:24,paddingTop:36,paddingBottom:60},brand:{fontSize:29,fontWeight:'900',letterSpacing:-1.5,color:'#f4f4ee'},dot:{color:'#d7ff55'},kicker:{color:'#d7ff55',fontSize:10,letterSpacing:2,marginTop:8,marginBottom:38},heading:{color:'#fff',fontSize:32,fontWeight:'800',letterSpacing:-1,lineHeight:38},muted:{color:'#aaa',fontSize:14,lineHeight:22,marginTop:10,marginBottom:26},field:{marginBottom:18},label:{color:'#aaa',fontSize:10,fontWeight:'800',letterSpacing:1.5,marginBottom:8},input:{borderWidth:1,borderColor:'#393939',backgroundColor:'#1c1c1c',padding:15,color:'#fff',fontSize:16,borderRadius:8},multiline:{minHeight:105,textAlignVertical:'top'},choices:{flexDirection:'row',gap:8,marginBottom:20},choice:{flex:1,padding:13,borderWidth:1,borderColor:'#393939',borderRadius:8,alignItems:'center'},selected:{borderColor:'#d7ff55',backgroundColor:'#292f1a'},choiceText:{color:'#fff',fontWeight:'700'},action:{backgroundColor:'#d7ff55',padding:16,borderRadius:8,alignItems:'center',marginTop:10},secondary:{backgroundColor:'#242424',borderWidth:1,borderColor:'#444'},actionText:{color:'#111',fontWeight:'900'},disabled:{opacity:.5},success:{color:'#d7ff55',marginTop:14,fontWeight:'700'},sectionHeading:{color:'#d7ff55',fontSize:16,fontWeight:'900',marginTop:34,marginBottom:8},selectedConversation:{borderColor:'#d7ff55'},messageBubble:{alignSelf:'flex-start',maxWidth:'88%',backgroundColor:'#252525',padding:12,borderRadius:10,marginTop:8},myMessage:{alignSelf:'flex-end',backgroundColor:'#30391f'},messageBody:{color:'#fff',fontSize:14},messageTime:{color:'#aaa',fontSize:10,marginTop:6},inventoryCard:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:12},buildPhoto:{width:'100%',height:190,borderRadius:8,marginBottom:12,backgroundColor:'#242424'},inventoryTitle:{color:'#fff',fontSize:16,fontWeight:'800'},inventoryPrice:{color:'#d7ff55',fontWeight:'800',marginTop:8},error:{color:'#ff8b8b',marginTop:10},footer:{color:'#777',fontSize:11,lineHeight:17,marginTop:38}
});
 + item.price.toFixed(2)}</Text>
              <Text style={styles.muted}>{[item.brand,item.category,item.condition].filter(Boolean).join(' · ')}</Text>
              {!!item.fitment && <Text style={styles.muted}>Fitment: {item.fitment}</Text>}
              {!!item.description && <Text style={styles.muted}>{item.description}</Text>}
              <Action title={favoriteBusy.includes(item.id) ? 'Saving…' : isSaved ? 'Remove favorite' : 'Save to favorites'} secondary onPress={() => toggleFavorite(item)} disabled={favoriteBusy.includes(item.id)} />
            </View>;
          })}
          {!catalogLoading && !catalogError && (selectedVehicleId ? filterListingsForVehicle(searchListings(catalog,catalogQuery),garage.find(v=>v.id===selectedVehicleId)) : searchListings(catalog,catalogQuery)).length === 0 && <Text style={styles.muted}>{selectedVehicleId?'No listings explicitly match this vehicle in their fitment text.':'No active listings match that search.'}</Text>}
          <Text style={styles.sectionHeading}>COMMUNITY BUILDS</Text>
          <Text style={styles.muted}>Explore public vehicle projects shared by the PartsPlug community.</Text>
          <Field label="SEARCH BUILDS" value={buildQuery} onChangeText={setBuildQuery} placeholder="Search cars, titles or modifications…" />
          <Action title={buildsLoading ? 'Loading builds…' : 'Refresh public builds'} secondary onPress={refreshBuilds} disabled={buildsLoading} />
          {!!buildsError && <Text style={styles.error}>{buildsError}</Text>}
          {filterBuilds(builds, buildQuery).map(build => {
            const photoPath = build.photoPaths[0];
            const photoUrl = photoPath ? supabase.storage.from('community-build-photos').getPublicUrl(photoPath).data.publicUrl : null;
            return <View key={build.id} style={styles.inventoryCard}>
              {!!photoUrl && <Image source={{ uri: photoUrl }} accessibilityLabel={build.title + ' build photo'} style={styles.buildPhoto} />}
              <Text style={styles.inventoryTitle}>{build.title}</Text>
              <Text style={styles.inventoryPrice}>{build.vehicle}</Text>
              {!!build.description && <Text style={styles.muted}>{build.description}</Text>}
              <Text style={styles.footer}>{build.photoPaths.length} photo(s) · {build.createdAt ? new Date(build.createdAt).toLocaleDateString() : 'Community build'}</Text>
            </View>;
          })}
          {!buildsLoading && !buildsError && filterBuilds(builds, buildQuery).length === 0 && <Text style={styles.muted}>No public builds match that search.</Text>}
          <Text style={styles.sectionHeading}>MESSAGES</Text>
          <Text style={styles.muted}>Conversations are grouped by listing and buyer. Access is controlled by your Supabase participant policies.</Text>
          <Action title={messagesLoading ? 'Refreshing messages…' : 'Refresh messages'} secondary onPress={refreshMessages} disabled={messagesLoading} />
          {!!messagesError && <Text style={styles.error}>{messagesError}</Text>}
          {groupConversations(messages, session.user.id).map(conversation => <Pressable key={conversation.key} accessibilityRole="button" onPress={() => { setActiveConversation(conversation); setMessageDraft(''); }} style={[styles.inventoryCard, activeConversation?.key === conversation.key && styles.selectedConversation]}>
            <Text style={styles.inventoryTitle}>{conversation.title}</Text>
            <Text style={styles.muted}>{conversation.sentByMe ? 'You: ' : 'Buyer: '}{conversation.preview}</Text>
            <Text style={styles.footer}>{conversation.count} loaded message(s) · {new Date(conversation.latest.created_at).toLocaleString()}</Text>
          </Pressable>)}
          {activeConversation && <>
            <Text style={styles.label}>CONVERSATION · {activeConversation.title}</Text>
            {sortThreadMessages(messages.filter(m => m.listing_id === activeConversation.listing_id && m.buyer === activeConversation.buyer)).map(m => <View key={m.id} style={[styles.messageBubble, m.sender === session.user.id && styles.myMessage]}>
              <Text style={styles.messageBody}>{m.body}</Text>
              <Text style={styles.messageTime}>{new Date(m.created_at).toLocaleString()}</Text>
            </View>)}
            <Field label="YOUR MESSAGE" value={messageDraft} onChangeText={setMessageDraft} placeholder="Write to this buyer…" multiline maxLength={MAX_MESSAGE_LENGTH} />
            <Text style={styles.footer}>{messageDraft.trim().length}/{MAX_MESSAGE_LENGTH} characters</Text>
            <Action title={sendingMessage ? 'Sending…' : 'Send message'} onPress={sendMessage} disabled={sendingMessage || !messageDraft.trim()} />
          </>}
          <Action title="Sign out" secondary onPress={() => supabase.auth.signOut()} />
        </>}
        <Text style={styles.footer}>Test mode only · No payments · No shipping labels · Your existing RLS policies protect profile writes.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function Field({ label, ...props }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput placeholderTextColor="#777" style={[styles.input, props.multiline && styles.multiline]} {...props} /></View>;
}
function Action({ title, onPress, secondary, disabled }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.action, secondary && styles.secondary, disabled && styles.disabled]}><Text style={styles.actionText}>{title}</Text></Pressable>;
}
const styles = StyleSheet.create({
  flex:{flex:1},screen:{flex:1,backgroundColor:'#111'},center:{flex:1,backgroundColor:'#111',alignItems:'center',justifyContent:'center'},content:{padding:24,paddingTop:36,paddingBottom:60},brand:{fontSize:29,fontWeight:'900',letterSpacing:-1.5,color:'#f4f4ee'},dot:{color:'#d7ff55'},kicker:{color:'#d7ff55',fontSize:10,letterSpacing:2,marginTop:8,marginBottom:38},heading:{color:'#fff',fontSize:32,fontWeight:'800',letterSpacing:-1,lineHeight:38},muted:{color:'#aaa',fontSize:14,lineHeight:22,marginTop:10,marginBottom:26},field:{marginBottom:18},label:{color:'#aaa',fontSize:10,fontWeight:'800',letterSpacing:1.5,marginBottom:8},input:{borderWidth:1,borderColor:'#393939',backgroundColor:'#1c1c1c',padding:15,color:'#fff',fontSize:16,borderRadius:8},multiline:{minHeight:105,textAlignVertical:'top'},choices:{flexDirection:'row',gap:8,marginBottom:20},choice:{flex:1,padding:13,borderWidth:1,borderColor:'#393939',borderRadius:8,alignItems:'center'},selected:{borderColor:'#d7ff55',backgroundColor:'#292f1a'},choiceText:{color:'#fff',fontWeight:'700'},action:{backgroundColor:'#d7ff55',padding:16,borderRadius:8,alignItems:'center',marginTop:10},secondary:{backgroundColor:'#242424',borderWidth:1,borderColor:'#444'},actionText:{color:'#111',fontWeight:'900'},disabled:{opacity:.5},success:{color:'#d7ff55',marginTop:14,fontWeight:'700'},sectionHeading:{color:'#d7ff55',fontSize:16,fontWeight:'900',marginTop:34,marginBottom:8},selectedConversation:{borderColor:'#d7ff55'},messageBubble:{alignSelf:'flex-start',maxWidth:'88%',backgroundColor:'#252525',padding:12,borderRadius:10,marginTop:8},myMessage:{alignSelf:'flex-end',backgroundColor:'#30391f'},messageBody:{color:'#fff',fontSize:14},messageTime:{color:'#aaa',fontSize:10,marginTop:6},inventoryCard:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:12},buildPhoto:{width:'100%',height:190,borderRadius:8,marginBottom:12,backgroundColor:'#242424'},inventoryTitle:{color:'#fff',fontSize:16,fontWeight:'800'},inventoryPrice:{color:'#d7ff55',fontWeight:'800',marginTop:8},error:{color:'#ff8b8b',marginTop:10},footer:{color:'#777',fontSize:11,lineHeight:17,marginTop:38}
});
 + Number(item.price || 0).toFixed(2)}</Text>
              {!!item.fitment && <Text style={styles.messageTime}>{item.fitment}</Text>}
            </View>)}
            {!sellerListingsLoading && sellerListings.length === 0 && <Text style={styles.muted}>This shop has no available listings right now.</Text>}
          </View>}
          <Text style={styles.sectionHeading}>YOUR INVENTORY</Text>
          <Text style={styles.muted}>{inventorySummary.active} available · {inventorySummary.sold} sold · ${inventorySummary.activeValue.toFixed(2)} active value. Your 50 most recent listings.</Text>
          <Action title={inventoryLoading ? 'Refreshing…' : 'Refresh inventory'} secondary onPress={refreshInventory} disabled={inventoryLoading} />
          {!!inventoryError && <Text style={styles.error}>{inventoryError}</Text>}
          {!inventoryLoading && inventory.length === 0 && !inventoryError && <Text style={styles.muted}>No listings found yet.</Text>}
          {inventory.map(item => <View key={item.id} style={styles.inventoryCard}>
            <Text style={styles.inventoryTitle}>{item.title}</Text>
            <Text style={styles.muted}>{[item.brand, item.category, item.condition].filter(Boolean).join(' · ')}</Text>
            <Text style={styles.inventoryPrice}>${Number(item.price || 0).toFixed(2)} · {item.sold ? 'SOLD' : 'AVAILABLE'}</Text>
            {!!item.fitment && <Text style={styles.muted}>Fitment: {item.fitment}</Text>}
            <Action title={item.sold ? 'Mark available' : 'Mark sold'} secondary onPress={() => toggleSold(item)} />
          </View>)}
          <Text style={styles.sectionHeading}>ORDERS & TRACKING</Text>
          <Text style={styles.muted}>Your purchases and sales, with the shipment activity recorded by PartsPlug. Carrier links open the carrier website; PartsPlug does not verify carrier scans.</Text>
          <Action title={ordersLoading ? 'Refreshing orders…' : 'Refresh orders'} secondary onPress={refreshOrders} disabled={ordersLoading} />
          {!!ordersError && <Text style={styles.error}>{ordersError}</Text>}
          {!ordersLoading && !ordersError && orders.length === 0 && <Text style={styles.muted}>No orders are associated with this account yet.</Text>}
          {orders.map(order => {
            const timeline = buildOrderTimeline(order, orderEvents);
            const trackingUrl = carrierTrackingUrl(order.carrier, order.trackingNumber);
            return <View key={order.id} style={styles.inventoryCard}>
              <Text style={styles.inventoryTitle}>{order.role === 'buyer' ? 'Purchase' : 'Sale'} · {order.status.toUpperCase()}</Text>
              <Text style={styles.inventoryPrice}>{formatOrderAmount(order)}</Text>
              {!!order.trackingNumber && <Text style={styles.muted}>{order.carrier || 'Carrier'} · {order.trackingNumber}</Text>}
              {!!trackingUrl && <Action title="Open carrier tracking" secondary onPress={() => Linking.openURL(trackingUrl).catch(error => Alert.alert('Tracking unavailable', error.message))} />}
              <Text style={styles.label}>ORDER ACTIVITY</Text>
              {timeline.map(event => <View key={event.id} style={styles.messageBubble}>
                <Text style={styles.messageBody}>{event.type.replace(/_/g, ' ')}{event.status ? ` · ${event.status}` : ''}</Text>
                {!!event.trackingNumber && <Text style={styles.messageTime}>{event.carrier || 'Carrier'} · {event.trackingNumber}</Text>}
                <Text style={styles.messageTime}>{new Date(event.createdAt).toLocaleString()}</Text>
              </View>)}
              {order.role === 'seller' && order.status === 'paid' && order.testMode && <>
                <Text style={styles.label}>FULFILL TEST ORDER</Text>
                <Text style={styles.muted}>Record the carrier and tracking number. This does not buy a label or charge you.</Text>
                <Field label="CARRIER (UPS, USPS, FEDEX, DHL)" value={shipmentCarrier} onChangeText={setShipmentCarrier} placeholder="UPS" autoCapitalize="characters" />
                <Field label="TRACKING NUMBER" value={shipmentTracking} onChangeText={setShipmentTracking} placeholder="Enter 8–40 letters or numbers" autoCapitalize="characters" maxLength={40} />
                <Action title={shipmentBusy ? 'Recording shipment…' : 'Mark shipped & save tracking'} onPress={() => submitShipment(order)} disabled={shipmentBusy} />
              </>}
              <Text style={styles.label}>BUYER PROTECTION · TEST MODE</Text>
              {(() => { const dispute = disputes.find(d => d.orderId === order.id); const notes = disputeNotes.filter(n => n.order_id === order.id); return <>
                {dispute ? <>
                  <Text style={styles.inventoryPrice}>Dispute: {dispute.status.toUpperCase()} · {dispute.reason.replace(/_/g,' ')}</Text>
                  <Text style={styles.muted}>{dispute.details}</Text>
                  {notes.map(note => <View key={note.id} style={styles.messageBubble}><Text style={styles.messageBody}>{note.body}</Text><Text style={styles.messageTime}>{new Date(note.created_at).toLocaleString()}</Text></View>)}
                  {['open','reviewing'].includes(dispute.status) && <>
                    <Field label="ADD DISPUTE RESPONSE" value={disputeNoteDraft} onChangeText={setDisputeNoteDraft} placeholder="Share information with the other participant…" multiline maxLength={2000} />
                    <Action title={disputeBusy ? 'Sending…' : 'Send response'} secondary disabled={disputeBusy} onPress={() => addDisputeNote(order.id)} />
                  </>}
                  {!!dispute.resolutionNote && <Text style={styles.muted}>Resolution: {dispute.resolutionNote}</Text>}
                </> : order.role === 'buyer' && ['paid','shipped','delivered'].includes(order.status) && <>
                  {disputeOrderId === order.id ? <>
                    <Text style={styles.muted}>Choose a reason and explain the issue. This is a test-only workflow.</Text>
                    <View style={styles.choices}>{REASONS.map(reason => <Pressable key={reason} onPress={() => setDisputeReason(reason)} style={[styles.choice,disputeReason===reason&&styles.selected]}><Text style={styles.choiceText}>{reason.replace(/_/g,' ')}</Text></Pressable>)}</View>
                    <Field label="DISPUTE DETAILS (10–2,000 CHARACTERS)" value={disputeDetails} onChangeText={setDisputeDetails} multiline maxLength={2000} placeholder="Describe what happened…" />
                    <Action title={disputeBusy ? 'Opening…' : 'Submit test dispute'} disabled={disputeBusy} onPress={() => openDispute(order)} />
                    <Action title="Cancel" secondary onPress={() => setDisputeOrderId('')} />
                  </> : <Action title="Open buyer protection dispute" secondary onPress={() => {setDisputeOrderId(order.id);setDisputeReason('not_received');setDisputeDetails('');}} />}
                </> : <Text style={styles.footer}>Dispute submission is available to buyers on eligible test orders only.</Text>}
              </>; })()}
              <Text style={styles.label}>PURCHASE REVIEW · TEST MODE</Text>
              {(() => { const review = orderReviews.find(r => r.orderId === order.id); return review ? <>
                <Text style={styles.inventoryPrice}>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)} · Test purchase review</Text>
                <Text style={styles.muted}>{review.body}</Text>
              </> : order.role === 'buyer' && order.status === 'delivered' ? <>
                <Text style={styles.muted}>Leave feedback after delivery. The database permits one review from the buyer for this test order.</Text>
                <View style={styles.choices}>{[1,2,3,4,5].map(star=><Pressable key={star} accessibilityRole="button" onPress={()=>setReviewRating(star)} style={[styles.choice,reviewRating===star&&styles.selected]}><Text style={styles.choiceText}>{star} ★</Text></Pressable>)}</View>
                <Field label="YOUR REVIEW (5–1,000 CHARACTERS)" value={reviewDraft} onChangeText={setReviewDraft} multiline maxLength={1000} placeholder="Describe the item and seller experience…" />
                <Action title={reviewBusy?'Saving review…':'Submit test review'} disabled={reviewBusy} onPress={()=>submitOrderReview(order)} />
              </> : <Text style={styles.footer}>A buyer review becomes available after delivery of an eligible test order.</Text>; })()}
            </View>;
          })}
          <Text style={styles.sectionHeading}>MY GARAGE</Text>
          <Text style={styles.muted}>Add your vehicles to narrow parts results to listings whose fitment text explicitly includes the year, make and model. This is a discovery aid, not a guaranteed compatibility check.</Text>
          <Field label="YEAR" value={vehicleForm.year} onChangeText={v=>setVehicleForm(x=>({...x,year:v}))} keyboardType="number-pad" placeholder="2018" />
          <Field label="MAKE" value={vehicleForm.make} onChangeText={v=>setVehicleForm(x=>({...x,make:v}))} placeholder="BMW" />
          <Field label="MODEL" value={vehicleForm.model} onChangeText={v=>setVehicleForm(x=>({...x,model:v}))} placeholder="X3" />
          <Field label="TRIM (OPTIONAL)" value={vehicleForm.trim} onChangeText={v=>setVehicleForm(x=>({...x,trim:v}))} placeholder="M40i" />
          <Field label="ENGINE (OPTIONAL)" value={vehicleForm.engine} onChangeText={v=>setVehicleForm(x=>({...x,engine:v}))} placeholder="3.0L turbo" />
          <Action title={garageSaving?'Saving vehicle…':'Add vehicle to garage'} onPress={saveVehicle} disabled={garageSaving} />
          <Action title={garageLoading?'Refreshing garage…':'Refresh garage'} secondary onPress={refreshGarage} disabled={garageLoading} />
          {!!garageError && <Text style={styles.error}>{garageError}</Text>}
          {garage.map(vehicle=><View key={vehicle.id} style={[styles.inventoryCard,selectedVehicleId===vehicle.id&&styles.selectedConversation]}>
            <Pressable accessibilityRole="button" onPress={()=>setSelectedVehicleId(vehicle.id)}><Text style={styles.inventoryTitle}>{vehicleLabel(vehicle)}</Text><Text style={styles.muted}>{vehicle.engine||'Engine not specified'}</Text></Pressable>
            <Action title="Remove vehicle" secondary onPress={()=>removeVehicle(vehicle)} />
          </View>)}
          {!!selectedVehicleId && <Action title="Show all parts" secondary onPress={()=>setSelectedVehicleId('')} />}
          <Text style={styles.sectionHeading}>PARTS MARKETPLACE</Text>
          <Text style={styles.muted}>Browse active listings, search by vehicle fitment and save parts to your favorites.</Text>
          <Field label="SEARCH PARTS" value={catalogQuery} onChangeText={setCatalogQuery} placeholder="Part, brand, category or vehicle…" />
          <Action title={catalogLoading ? 'Loading marketplace…' : 'Refresh marketplace'} secondary onPress={refreshCatalog} disabled={catalogLoading} />
          {!!catalogError && <Text style={styles.error}>{catalogError}</Text>}
          {(selectedVehicleId ? filterListingsForVehicle(searchListings(catalog, catalogQuery), garage.find(v=>v.id===selectedVehicleId)) : searchListings(catalog, catalogQuery)).map(item => {
            const photoUrl = item.photoPath ? supabase.storage.from('listing-photos').getPublicUrl(item.photoPath).data.publicUrl : null;
            const isSaved = favoriteIds.includes(item.id);
            return <View key={item.id} style={styles.inventoryCard}>
              {!!photoUrl && <Image source={{uri:photoUrl}} accessibilityLabel={item.title + ' listing photo'} style={styles.buildPhoto} />}
              <Text style={styles.inventoryTitle}>{item.title}</Text>
              <Text style={styles.inventoryPrice}>{item.price === null ? 'Contact seller' : '
          <Text style={styles.muted}>Explore public vehicle projects shared by the PartsPlug community.</Text>
          <Field label="SEARCH BUILDS" value={buildQuery} onChangeText={setBuildQuery} placeholder="Search cars, titles or modifications…" />
          <Action title={buildsLoading ? 'Loading builds…' : 'Refresh public builds'} secondary onPress={refreshBuilds} disabled={buildsLoading} />
          {!!buildsError && <Text style={styles.error}>{buildsError}</Text>}
          {filterBuilds(builds, buildQuery).map(build => {
            const photoPath = build.photoPaths[0];
            const photoUrl = photoPath ? supabase.storage.from('community-build-photos').getPublicUrl(photoPath).data.publicUrl : null;
            return <View key={build.id} style={styles.inventoryCard}>
              {!!photoUrl && <Image source={{ uri: photoUrl }} accessibilityLabel={build.title + ' build photo'} style={styles.buildPhoto} />}
              <Text style={styles.inventoryTitle}>{build.title}</Text>
              <Text style={styles.inventoryPrice}>{build.vehicle}</Text>
              {!!build.description && <Text style={styles.muted}>{build.description}</Text>}
              <Text style={styles.footer}>{build.photoPaths.length} photo(s) · {build.createdAt ? new Date(build.createdAt).toLocaleDateString() : 'Community build'}</Text>
            </View>;
          })}
          {!buildsLoading && !buildsError && filterBuilds(builds, buildQuery).length === 0 && <Text style={styles.muted}>No public builds match that search.</Text>}
          <Text style={styles.sectionHeading}>MESSAGES</Text>
          <Text style={styles.muted}>Conversations are grouped by listing and buyer. Access is controlled by your Supabase participant policies.</Text>
          <Action title={messagesLoading ? 'Refreshing messages…' : 'Refresh messages'} secondary onPress={refreshMessages} disabled={messagesLoading} />
          {!!messagesError && <Text style={styles.error}>{messagesError}</Text>}
          {groupConversations(messages, session.user.id).map(conversation => <Pressable key={conversation.key} accessibilityRole="button" onPress={() => { setActiveConversation(conversation); setMessageDraft(''); }} style={[styles.inventoryCard, activeConversation?.key === conversation.key && styles.selectedConversation]}>
            <Text style={styles.inventoryTitle}>{conversation.title}</Text>
            <Text style={styles.muted}>{conversation.sentByMe ? 'You: ' : 'Buyer: '}{conversation.preview}</Text>
            <Text style={styles.footer}>{conversation.count} loaded message(s) · {new Date(conversation.latest.created_at).toLocaleString()}</Text>
          </Pressable>)}
          {activeConversation && <>
            <Text style={styles.label}>CONVERSATION · {activeConversation.title}</Text>
            {sortThreadMessages(messages.filter(m => m.listing_id === activeConversation.listing_id && m.buyer === activeConversation.buyer)).map(m => <View key={m.id} style={[styles.messageBubble, m.sender === session.user.id && styles.myMessage]}>
              <Text style={styles.messageBody}>{m.body}</Text>
              <Text style={styles.messageTime}>{new Date(m.created_at).toLocaleString()}</Text>
            </View>)}
            <Field label="YOUR MESSAGE" value={messageDraft} onChangeText={setMessageDraft} placeholder="Write to this buyer…" multiline maxLength={MAX_MESSAGE_LENGTH} />
            <Text style={styles.footer}>{messageDraft.trim().length}/{MAX_MESSAGE_LENGTH} characters</Text>
            <Action title={sendingMessage ? 'Sending…' : 'Send message'} onPress={sendMessage} disabled={sendingMessage || !messageDraft.trim()} />
          </>}
          <Action title="Sign out" secondary onPress={() => supabase.auth.signOut()} />
        </>}
        <Text style={styles.footer}>Test mode only · No payments · No shipping labels · Your existing RLS policies protect profile writes.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function Field({ label, ...props }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput placeholderTextColor="#777" style={[styles.input, props.multiline && styles.multiline]} {...props} /></View>;
}
function Action({ title, onPress, secondary, disabled }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.action, secondary && styles.secondary, disabled && styles.disabled]}><Text style={styles.actionText}>{title}</Text></Pressable>;
}
const styles = StyleSheet.create({
  flex:{flex:1},screen:{flex:1,backgroundColor:'#111'},center:{flex:1,backgroundColor:'#111',alignItems:'center',justifyContent:'center'},content:{padding:24,paddingTop:36,paddingBottom:60},brand:{fontSize:29,fontWeight:'900',letterSpacing:-1.5,color:'#f4f4ee'},dot:{color:'#d7ff55'},kicker:{color:'#d7ff55',fontSize:10,letterSpacing:2,marginTop:8,marginBottom:38},heading:{color:'#fff',fontSize:32,fontWeight:'800',letterSpacing:-1,lineHeight:38},muted:{color:'#aaa',fontSize:14,lineHeight:22,marginTop:10,marginBottom:26},field:{marginBottom:18},label:{color:'#aaa',fontSize:10,fontWeight:'800',letterSpacing:1.5,marginBottom:8},input:{borderWidth:1,borderColor:'#393939',backgroundColor:'#1c1c1c',padding:15,color:'#fff',fontSize:16,borderRadius:8},multiline:{minHeight:105,textAlignVertical:'top'},choices:{flexDirection:'row',gap:8,marginBottom:20},choice:{flex:1,padding:13,borderWidth:1,borderColor:'#393939',borderRadius:8,alignItems:'center'},selected:{borderColor:'#d7ff55',backgroundColor:'#292f1a'},choiceText:{color:'#fff',fontWeight:'700'},action:{backgroundColor:'#d7ff55',padding:16,borderRadius:8,alignItems:'center',marginTop:10},secondary:{backgroundColor:'#242424',borderWidth:1,borderColor:'#444'},actionText:{color:'#111',fontWeight:'900'},disabled:{opacity:.5},success:{color:'#d7ff55',marginTop:14,fontWeight:'700'},sectionHeading:{color:'#d7ff55',fontSize:16,fontWeight:'900',marginTop:34,marginBottom:8},selectedConversation:{borderColor:'#d7ff55'},messageBubble:{alignSelf:'flex-start',maxWidth:'88%',backgroundColor:'#252525',padding:12,borderRadius:10,marginTop:8},myMessage:{alignSelf:'flex-end',backgroundColor:'#30391f'},messageBody:{color:'#fff',fontSize:14},messageTime:{color:'#aaa',fontSize:10,marginTop:6},inventoryCard:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:12},buildPhoto:{width:'100%',height:190,borderRadius:8,marginBottom:12,backgroundColor:'#242424'},inventoryTitle:{color:'#fff',fontSize:16,fontWeight:'800'},inventoryPrice:{color:'#d7ff55',fontWeight:'800',marginTop:8},error:{color:'#ff8b8b',marginTop:10},footer:{color:'#777',fontSize:11,lineHeight:17,marginTop:38}
});
 + item.price.toFixed(2)}</Text>
              <Text style={styles.muted}>{[item.brand,item.category,item.condition].filter(Boolean).join(' · ')}</Text>
              {!!item.fitment && <Text style={styles.muted}>Fitment: {item.fitment}</Text>}
              {!!item.description && <Text style={styles.muted}>{item.description}</Text>}
              <Action title={favoriteBusy.includes(item.id) ? 'Saving…' : isSaved ? 'Remove favorite' : 'Save to favorites'} secondary onPress={() => toggleFavorite(item)} disabled={favoriteBusy.includes(item.id)} />
            </View>;
          })}
          {!catalogLoading && !catalogError && (selectedVehicleId ? filterListingsForVehicle(searchListings(catalog,catalogQuery),garage.find(v=>v.id===selectedVehicleId)) : searchListings(catalog,catalogQuery)).length === 0 && <Text style={styles.muted}>{selectedVehicleId?'No listings explicitly match this vehicle in their fitment text.':'No active listings match that search.'}</Text>}
          <Text style={styles.sectionHeading}>COMMUNITY BUILDS</Text>
          <Text style={styles.muted}>Explore public vehicle projects shared by the PartsPlug community.</Text>
          <Field label="SEARCH BUILDS" value={buildQuery} onChangeText={setBuildQuery} placeholder="Search cars, titles or modifications…" />
          <Action title={buildsLoading ? 'Loading builds…' : 'Refresh public builds'} secondary onPress={refreshBuilds} disabled={buildsLoading} />
          {!!buildsError && <Text style={styles.error}>{buildsError}</Text>}
          {filterBuilds(builds, buildQuery).map(build => {
            const photoPath = build.photoPaths[0];
            const photoUrl = photoPath ? supabase.storage.from('community-build-photos').getPublicUrl(photoPath).data.publicUrl : null;
            return <View key={build.id} style={styles.inventoryCard}>
              {!!photoUrl && <Image source={{ uri: photoUrl }} accessibilityLabel={build.title + ' build photo'} style={styles.buildPhoto} />}
              <Text style={styles.inventoryTitle}>{build.title}</Text>
              <Text style={styles.inventoryPrice}>{build.vehicle}</Text>
              {!!build.description && <Text style={styles.muted}>{build.description}</Text>}
              <Text style={styles.footer}>{build.photoPaths.length} photo(s) · {build.createdAt ? new Date(build.createdAt).toLocaleDateString() : 'Community build'}</Text>
            </View>;
          })}
          {!buildsLoading && !buildsError && filterBuilds(builds, buildQuery).length === 0 && <Text style={styles.muted}>No public builds match that search.</Text>}
          <Text style={styles.sectionHeading}>MESSAGES</Text>
          <Text style={styles.muted}>Conversations are grouped by listing and buyer. Access is controlled by your Supabase participant policies.</Text>
          <Action title={messagesLoading ? 'Refreshing messages…' : 'Refresh messages'} secondary onPress={refreshMessages} disabled={messagesLoading} />
          {!!messagesError && <Text style={styles.error}>{messagesError}</Text>}
          {groupConversations(messages, session.user.id).map(conversation => <Pressable key={conversation.key} accessibilityRole="button" onPress={() => { setActiveConversation(conversation); setMessageDraft(''); }} style={[styles.inventoryCard, activeConversation?.key === conversation.key && styles.selectedConversation]}>
            <Text style={styles.inventoryTitle}>{conversation.title}</Text>
            <Text style={styles.muted}>{conversation.sentByMe ? 'You: ' : 'Buyer: '}{conversation.preview}</Text>
            <Text style={styles.footer}>{conversation.count} loaded message(s) · {new Date(conversation.latest.created_at).toLocaleString()}</Text>
          </Pressable>)}
          {activeConversation && <>
            <Text style={styles.label}>CONVERSATION · {activeConversation.title}</Text>
            {sortThreadMessages(messages.filter(m => m.listing_id === activeConversation.listing_id && m.buyer === activeConversation.buyer)).map(m => <View key={m.id} style={[styles.messageBubble, m.sender === session.user.id && styles.myMessage]}>
              <Text style={styles.messageBody}>{m.body}</Text>
              <Text style={styles.messageTime}>{new Date(m.created_at).toLocaleString()}</Text>
            </View>)}
            <Field label="YOUR MESSAGE" value={messageDraft} onChangeText={setMessageDraft} placeholder="Write to this buyer…" multiline maxLength={MAX_MESSAGE_LENGTH} />
            <Text style={styles.footer}>{messageDraft.trim().length}/{MAX_MESSAGE_LENGTH} characters</Text>
            <Action title={sendingMessage ? 'Sending…' : 'Send message'} onPress={sendMessage} disabled={sendingMessage || !messageDraft.trim()} />
          </>}
          <Action title="Sign out" secondary onPress={() => supabase.auth.signOut()} />
        </>}
        <Text style={styles.footer}>Test mode only · No payments · No shipping labels · Your existing RLS policies protect profile writes.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function Field({ label, ...props }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput placeholderTextColor="#777" style={[styles.input, props.multiline && styles.multiline]} {...props} /></View>;
}
function Action({ title, onPress, secondary, disabled }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.action, secondary && styles.secondary, disabled && styles.disabled]}><Text style={styles.actionText}>{title}</Text></Pressable>;
}
const styles = StyleSheet.create({
  flex:{flex:1},screen:{flex:1,backgroundColor:'#111'},center:{flex:1,backgroundColor:'#111',alignItems:'center',justifyContent:'center'},content:{padding:24,paddingTop:36,paddingBottom:60},brand:{fontSize:29,fontWeight:'900',letterSpacing:-1.5,color:'#f4f4ee'},dot:{color:'#d7ff55'},kicker:{color:'#d7ff55',fontSize:10,letterSpacing:2,marginTop:8,marginBottom:38},heading:{color:'#fff',fontSize:32,fontWeight:'800',letterSpacing:-1,lineHeight:38},muted:{color:'#aaa',fontSize:14,lineHeight:22,marginTop:10,marginBottom:26},field:{marginBottom:18},label:{color:'#aaa',fontSize:10,fontWeight:'800',letterSpacing:1.5,marginBottom:8},input:{borderWidth:1,borderColor:'#393939',backgroundColor:'#1c1c1c',padding:15,color:'#fff',fontSize:16,borderRadius:8},multiline:{minHeight:105,textAlignVertical:'top'},choices:{flexDirection:'row',gap:8,marginBottom:20},choice:{flex:1,padding:13,borderWidth:1,borderColor:'#393939',borderRadius:8,alignItems:'center'},selected:{borderColor:'#d7ff55',backgroundColor:'#292f1a'},choiceText:{color:'#fff',fontWeight:'700'},action:{backgroundColor:'#d7ff55',padding:16,borderRadius:8,alignItems:'center',marginTop:10},secondary:{backgroundColor:'#242424',borderWidth:1,borderColor:'#444'},actionText:{color:'#111',fontWeight:'900'},disabled:{opacity:.5},success:{color:'#d7ff55',marginTop:14,fontWeight:'700'},sectionHeading:{color:'#d7ff55',fontSize:16,fontWeight:'900',marginTop:34,marginBottom:8},selectedConversation:{borderColor:'#d7ff55'},messageBubble:{alignSelf:'flex-start',maxWidth:'88%',backgroundColor:'#252525',padding:12,borderRadius:10,marginTop:8},myMessage:{alignSelf:'flex-end',backgroundColor:'#30391f'},messageBody:{color:'#fff',fontSize:14},messageTime:{color:'#aaa',fontSize:10,marginTop:6},inventoryCard:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:12},buildPhoto:{width:'100%',height:190,borderRadius:8,marginBottom:12,backgroundColor:'#242424'},inventoryTitle:{color:'#fff',fontSize:16,fontWeight:'800'},inventoryPrice:{color:'#d7ff55',fontWeight:'800',marginTop:8},error:{color:'#ff8b8b',marginTop:10},footer:{color:'#777',fontSize:11,lineHeight:17,marginTop:38}
});
