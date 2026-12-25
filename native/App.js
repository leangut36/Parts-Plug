import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { validateListingDraft, listingPayload, listingPhotoPath, MAX_PHOTOS } from './lib/listing-creation';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Linking, Platform, Pressable, SafeAreaView, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { validateSellerProfile } from './lib/seller-profile';
import { validateSellerAvatar } from './lib/seller-avatar';
import { saveSellerProfileDraft, loadSellerProfileDraft, clearSellerProfileDraft } from './lib/seller-profile-draft';
import { getSellerOnboardingProgress } from './lib/seller-onboarding';
import { sellerListingQuality } from './lib/seller-listing-quality';
import { summarizeSellerFitmentCoverage } from './lib/seller-fitment-coverage';
import SellerDirectory from './SellerDirectory';
import SellerShippingPreferences from './SellerShippingPreferences';
import PushNotifications from './PushNotifications';
import { pushDispatchPayload, pushDispatchResult } from './lib/push-dispatch';
import * as Notifications from 'expo-notifications';
import { notificationConversationTarget, findConversationForNotification } from './lib/notification-routing';
import { summarizeInventory } from './lib/inventory';
import { validateMessage, groupConversations, sortThreadMessages, MAX_MESSAGE_LENGTH } from './lib/messages';
import { MESSAGE_THREAD_PAGE_SIZE, messagePageCursor, messagePageFilter, mergeMessagePages } from './lib/message-pagination';
import { listingConversation } from './lib/listing-inquiry';
import { isListingMessageInsert } from './lib/realtime-messages';
import { filterBuilds, filterBuildsForVehicle, groupBuildsByVehicle } from './lib/builds';
import { recommendBuildsForVehicle } from './lib/build-vehicle-recommendations';
import { rankBuildsByEngagement } from './lib/public-build-discovery';
import { publicBuildShareMessage } from './lib/public-build-share';
import { parsePublicBuildDeepLink } from './lib/public-build-deep-link';
import { DEFAULT_BUILD_PAGE_SIZE, buildPageCursor, buildPageFilter, mergeBuildPages } from './lib/build-pagination';
import { normalizeBuildEngagement, reconcileBuildEngagement } from './lib/build-engagement';
import { searchListings } from './lib/catalog';
import { validateVehicle, normalizeVehicle, vehicleLabel, filterListingsForVehicle } from './lib/garage';
import { summarizeVehicleFitment, filterListingsByFitmentConfidence } from './lib/fitment-explainer';
import { summarizeFitmentExclusions } from './lib/fitment-exclusion-summary';
import { buyerFitmentBadge } from './lib/buyer-fitment-badge';
import { normalizeOrder, buildOrderTimeline, orderEventLabel, carrierTrackingUrl, formatOrderAmount, latestShipmentTracking } from './lib/order-tracking';
import { summarizeShipmentProgress } from './lib/shipment-progress';
import { summarizeShipmentDurations } from './lib/shipment-duration-summary';
import { REASONS, validateDispute, disputeRpcArgs, validateDisputeNote, normalizeDispute, disputeNoteAuthorLabel } from './lib/disputes';
import { disputeResponseState } from './lib/dispute-response';
import { disputeNextAction } from './lib/dispute-next-action';
import { buildDisputeActivity, summarizeDisputeTiming } from './lib/dispute-activity';
import { summarizeDisputeInbox } from './lib/dispute-inbox-summary';
import { summarizeShipmentExceptions } from './lib/shipment-exception-inbox';
import { disputeEvidenceChecklist } from './lib/dispute-evidence-checklist';
import { validateOrderReview, normalizeOrderReview, orderReviewAvailability } from './lib/order-reviews';
import { verifiedOrderReviewLabel } from './lib/verified-order-review';
import { reviewReceiptEligibility } from './lib/review-receipt-eligibility';
import { validateShipment } from './lib/shipping';
import { validateTrackingCorrection } from './lib/tracking-correction';
import { parseShipmentReference } from './lib/shipment-reference';
import { orderEventRequest, orderNotificationTarget } from './lib/order-notification';
import { deliveryConfirmationRequest } from './lib/delivery-confirmation';
import { uploadDisputeEvidence } from './lib/dispute-evidence-upload';
import { createDisputeEvidenceLink } from './lib/dispute-evidence-link';
import { summarizeSellerDispatchQueue } from './lib/seller-dispatch-queue';
import { summarizeSellerDispatchPerformance } from './lib/seller-dispatch-performance';
import { orderDispatchPromise } from './lib/order-dispatch-promise';
import { buyerDispatchStatus } from './lib/buyer-dispatch-status';
import { summarizeDispatchOutcome } from './lib/dispatch-outcome';
import { shipmentAttention } from './lib/shipment-attention';
import { inspectShipmentIntegrity } from './lib/shipment-integrity';
import { deliveryVerification } from './lib/delivery-verification';
import { shipmentActionGuidance } from './lib/shipment-action-guidance';
import { inspectSellerFitment } from './lib/fitment-listing-guidance';
import { buildOrderActivityShareText } from './lib/order-activity-share';
import { indexPublicBuildCreators, publicBuildCreatorDetails } from './lib/public-build-creators';
import { publicBuildPortfolioSummary } from './lib/public-build-portfolio';
import { filterBuildsByCreator } from './lib/build-creator-filter';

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
  const [avatarPath, setAvatarPath] = useState('');
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [profileHydrated, setProfileHydrated] = useState(false);
  const [profileDraftSaved, setProfileDraftSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [inventory, setInventory] = useState([]);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [inventoryError, setInventoryError] = useState('');
  const [messages, setMessages] = useState([]);
  const [messageReads, setMessageReads] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState('');
  const [activeConversation, setActiveConversation] = useState(null);
  const [messageDraft, setMessageDraft] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [threadLoading, setThreadLoading] = useState(false);
  const [olderMessagesLoading, setOlderMessagesLoading] = useState(false);
  const [olderMessagesHasMore, setOlderMessagesHasMore] = useState(false);
  const [olderMessagesCursor, setOlderMessagesCursor] = useState(null);
  const [builds, setBuilds] = useState([]);
  const [buildCursor, setBuildCursor] = useState(null);
  const [buildsHasMore, setBuildsHasMore] = useState(false);
  const [buildQuery, setBuildQuery] = useState('');
  const [buildsForGarageOnly, setBuildsForGarageOnly] = useState(false);
  const [buildSort, setBuildSort] = useState('newest');
  const [buildsLoading, setBuildsLoading] = useState(false);
  const [buildsError, setBuildsError] = useState('');
  const [buildLikeCounts, setBuildLikeCounts] = useState({});
  const [likedBuildIds, setLikedBuildIds] = useState([]);
  const [buildLikeBusy, setBuildLikeBusy] = useState([]);
  const [buildCreators, setBuildCreators] = useState({});
  const [selectedBuildCreator, setSelectedBuildCreator] = useState('');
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
  const [includePartialFitment, setIncludePartialFitment] = useState(false);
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
  const [deliveryBusy, setDeliveryBusy] = useState(false);
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const [disputeEvidence, setDisputeEvidence] = useState([]);

  async function addDisputeEvidence(order) {
    if (evidenceBusy) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 5, quality: 0.85
    });
    if (result.canceled || !result.assets?.length) return;
    setEvidenceBusy(true);
    try {
      const uploaded = await uploadDisputeEvidence(supabase, result.assets.map(asset => ({
        uri: asset.uri, mimeType: asset.mimeType, fileSize: asset.fileSize
      })), order.id, session.user.id);
      if (!uploaded.ok) throw new Error(uploaded.error);
      await refreshOrders();
      Alert.alert('Evidence attached', uploaded.value.length + ' private evidence file(s) added to this test dispute.');
    } catch (error) { Alert.alert('Evidence not uploaded', error.message); }
    finally { setEvidenceBusy(false); }
  }

  async function openDisputeEvidence(file, order) {
    const result = await createDisputeEvidenceLink(supabase, file, order, session?.user?.id);
    if (!result.ok) return Alert.alert('Evidence unavailable', result.error);
    try { await Linking.openURL(result.value.url); }
    catch (error) { Alert.alert('Evidence unavailable', error.message || 'Could not open the private file.'); }
  }

  async function openDispute(order) {
    const checked = validateDispute({id:order.id,buyer_id:order.buyerId,status:order.status,test_mode:order.testMode}, disputeReason, disputeDetails, session.user.id, disputes);
    if (!checked.ok) return Alert.alert('Cannot open dispute', checked.error);
    setDisputeBusy(true);
    try {
      const args = disputeRpcArgs(checked.value);
      if (!args) throw new Error('Dispute details could not be prepared.');
      const { error } = await supabase.rpc('open_test_dispute', args);
      if (error) throw error;
      setDisputeDetails(''); setDisputeOrderId('');
      await refreshOrders();
      Alert.alert('Test dispute opened', 'Your dispute is recorded in the test workflow. No payment or refund was initiated.');
    } catch (error) { Alert.alert('Dispute not opened', error.message); }
    finally { setDisputeBusy(false); }
  }

  async function submitOrderReview(order) {
    const receiptGate = reviewReceiptEligibility(order, orderEvents, session.user.id);
    if (!receiptGate.eligible) return Alert.alert('Review unavailable', receiptGate.reason);
    const availability = orderReviewAvailability({id:order.id,buyer_id:order.buyerId,status:order.status,test_mode:order.testMode}, orderReviews, session.user.id, disputes);
    if (!availability.eligible) return Alert.alert('Review unavailable', availability.reason);
    const checked = validateOrderReview({id:order.id,buyer_id:order.buyerId,status:order.status,test_mode:order.testMode}, reviewRating, reviewDraft, session.user.id);
    if (!checked.ok) return Alert.alert('Review not submitted', checked.error);
    setReviewBusy(true);
    try {
      const { error } = await supabase.rpc('submit_test_review', {
        p_order: checked.value.order_id,
        p_rating: checked.value.rating,
        p_body: checked.value.body
      });
      if (error) throw error;
      setReviewDraft('');
      await refreshOrders();
      Alert.alert('Test review saved', 'Your review is attached to this delivered test order. It is not a live verified purchase.');
    } catch (error) {
      if (error.code === '23505') { await refreshOrders(); Alert.alert('Already reviewed', 'This order already has its one permitted buyer review.'); }
      else Alert.alert('Review not submitted', error.message);
    }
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

  async function shareOrderActivity(order) {
    const message = buildOrderActivityShareText(order, buildOrderTimeline(order, orderEvents));
    if (!message) return Alert.alert('Activity unavailable', 'This order activity could not be prepared for sharing.');
    try {
      await Share.share({ title: 'PartsPlug order activity', message });
    } catch (error) {
      Alert.alert('Could not share activity', error.message || 'Please try again.');
    }
  }

  async function submitShipment(order) {
    if (shipmentBusy) return;
    const parsed = parseShipmentReference(shipmentCarrier, shipmentTracking);
    if (!parsed.ok) return Alert.alert('Shipment not saved', parsed.error);
    const checked = validateShipment(order, parsed.value.carrier, parsed.value.trackingNumber);
    if (!checked.ok) return Alert.alert('Shipment not saved', checked.error);
    setShipmentBusy(true);
    try {
      const { error } = await supabase.rpc('ship_test_order', checked.value);
      if (error) throw error;
      setShipmentTracking('');
      // Push is best-effort: never roll back or misreport a successfully recorded shipment.
      try {
        const { data: event } = await supabase.from('marketplace_order_events')
          .select('id').eq('order_id', order.id).eq('actor_id', session.user.id)
          .eq('event_type', 'tracking_added').order('created_at', { ascending: false }).limit(1).maybeSingle();
        const request = orderEventRequest(event?.id);
        if (request.ok) await supabase.functions.invoke('dispatch-order-push', { body: request.value });
      } catch (pushError) {
        console.warn('Shipment saved; order notification could not be dispatched.', pushError);
      }
      await refreshOrders();
      Alert.alert('Test shipment recorded', 'The seller shipment and tracking details were saved to the test order timeline. No shipping label was purchased.');
    } catch (error) { Alert.alert('Shipment not saved', error.message); }
    finally { setShipmentBusy(false); }
  }

  async function correctShipmentTracking(order) {
    if (shipmentBusy) return;
    const parsed = parseShipmentReference(shipmentCarrier, shipmentTracking);
    if (!parsed.ok) return Alert.alert('Tracking not updated', parsed.error);
    const checked = validateTrackingCorrection(order, parsed.value.carrier, parsed.value.trackingNumber);
    if (!checked.ok) return Alert.alert('Tracking not updated', checked.error);
    setShipmentBusy(true);
    try {
      const { error } = await supabase.rpc('update_test_order_tracking', checked.value);
      if (error) throw error;
      setShipmentTracking('');
      try {
        const { data: event } = await supabase.from('marketplace_order_events')
          .select('id').eq('order_id', order.id).eq('actor_id', session.user.id)
          .eq('event_type', 'tracking_updated').order('created_at', { ascending: false }).limit(1).maybeSingle();
        const request = orderEventRequest(event?.id);
        if (request.ok) await supabase.functions.invoke('dispatch-order-push', { body: request.value });
      } catch (pushError) { console.warn('Tracking updated; notification could not be dispatched.', pushError); }
      await refreshOrders();
      Alert.alert('Tracking updated', 'The corrected tracking details were added to the test order timeline. No shipping label was purchased.');
    } catch (error) { Alert.alert('Tracking not updated', error.message || 'Please try again.'); }
    finally { setShipmentBusy(false); }
  }

  async function confirmDelivery(order) {
    if (deliveryBusy) return;
    const request = deliveryConfirmationRequest(order, orderEvents);
    if (!request.ok) return Alert.alert('Cannot confirm delivery', request.error);
    setDeliveryBusy(true);
    try {
      const { error } = await supabase.rpc('confirm_test_delivery', request.value);
      if (error) throw error;
      await refreshOrders();
      // The database audit trigger records the buyer's delivered transition. Notify the seller
      // from that exact event so the push function can independently validate the actor.
      try {
        const { data: event } = await supabase.from('marketplace_order_events')
          .select('id,order_id,actor_id,event_type')
          .eq('order_id', order.id).eq('actor_id', session.user.id)
          .eq('to_status', 'delivered').order('created_at', { ascending: false }).limit(1).maybeSingle();
        const target = orderNotificationTarget(event, {
          id: order.id, buyer_id: order.buyerId, seller_id: order.sellerId, test_mode: order.testMode
        }, session.user.id);
        const request = orderEventRequest(event?.id);
        if (target && request.ok) {
          await supabase.functions.invoke('dispatch-order-push', { body: request.value });
        }
      } catch (pushError) {
        console.warn('Delivery confirmed; seller notification could not be dispatched.', pushError);
      }
      Alert.alert('Delivery confirmed', 'The test order is marked delivered. The seller was notified when push delivery was available. You can now leave a test purchase review. No payment or refund was initiated.');
    } catch (error) {
      Alert.alert('Delivery not confirmed', error.message || 'Please refresh the order and try again.');
    } finally {
      setDeliveryBusy(false);
    }
  }

  async function refreshOrders() {
    if (!session?.user?.id) { setOrders([]); setOrderEvents([]); return; }
    setOrdersLoading(true); setOrdersError('');
    try {
      const { data, error } = await supabase.from('marketplace_orders')
        .select('id,listing_id,buyer_id,seller_id,amount_cents,currency,status,test_mode,carrier,tracking_number,created_at,promised_handling_days')
        .or(`buyer_id.eq.${session.user.id},seller_id.eq.${session.user.id}`)
        .order('created_at', { ascending: false }).limit(50);
      if (error) throw error;
      const normalized = (data || []).map(row => normalizeOrder({ ...row, viewerRole: row.buyer_id === session.user.id ? 'buyer' : 'seller' })).filter(Boolean);
      // Seller profiles are publicly readable; expose only the advertised handling window,
      // never private shipping preferences, to calculate a buyer-facing dispatch promise.
      const sellerIds = [...new Set(normalized.map(order => order.sellerId).filter(Boolean))];
      let handlingBySeller = {};
      if (sellerIds.length) {
        const { data: sellerRows, error: sellerError } = await supabase.from('seller_profiles')
          .select('user_id,handling_days').in('user_id', sellerIds);
        if (sellerError) throw sellerError;
        handlingBySeller = Object.fromEntries((sellerRows || []).map(row => [row.user_id, row.handling_days]));
      }
      const ordersWithPromises = normalized.map(order => {
        const promiseSnapshot = (data || []).find(row => row.id === order.id)?.promised_handling_days ?? null;
        const handlingDays = promiseSnapshot ?? handlingBySeller[order.sellerId];
        return { ...order, promisedHandlingDays: promiseSnapshot,
          dispatchPromise: orderDispatchPromise(order, handlingDays), handlingDays };
      });
      setOrders(ordersWithPromises);
      const ids = normalized.map(order => order.id);
      if (!ids.length) { setOrderEvents([]); setDisputes([]); setDisputeNotes([]); setOrderReviews([]); setDisputeEvidence([]); return; }
      const disputeResult = await supabase.from('test_order_disputes').select('order_id,reason,details,status,created_at,resolution_note,seller_responded_at,response_due_at').in('order_id', ids);
      if (disputeResult.error) throw disputeResult.error;
      const normalizedDisputes = (disputeResult.data || []).map(normalizeDispute).filter(Boolean);
      setDisputes(normalizedDisputes);
      const reviewResult = await supabase.from('test_order_reviews').select('order_id,rating,body,created_at').in('order_id', ids);
      if (reviewResult.error) throw reviewResult.error;
      setOrderReviews((reviewResult.data || []).map(normalizeOrderReview).filter(Boolean));
      const evidenceResult = await supabase.from('test_dispute_evidence').select('id,order_id,uploader_id,object_path,mime_type,size_bytes,created_at').in('order_id', ids).order('created_at', { ascending: true });
      if (evidenceResult.error) throw evidenceResult.error;
      setDisputeEvidence(evidenceResult.data || []);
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
    let alive = true;
    async function openSharedBuild(incomingUrl) {
      const buildId = parsePublicBuildDeepLink(incomingUrl);
      if (!buildId || !supabase) return;
      const { data, error } = await supabase.from('community_builds')
        .select('id,owner,title,vehicle,description,photo_paths,created_at')
        .eq('id', buildId).maybeSingle();
      if (!alive) return;
      if (error) { setBuildsError('Shared build could not be loaded.'); return; }
      if (!data) { setBuildsError('This build is unavailable or is no longer public.'); return; }
      setBuilds([data]);
      setBuildCursor(null);
      setBuildsHasMore(false);
      setBuildQuery('');
      setBuildsForGarageOnly(false);
      setBuildsError('');
    }
    Linking.getInitialURL().then(value => { if (value) openSharedBuild(value); }).catch(() => {});
    const subscription = Linking.addEventListener('url', event => openSharedBuild(event.url));
    return () => { alive = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session)).finally(() => setLoading(false));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session?.user?.id) {
      setProfileHydrated(false);
      setProfileDraftSaved(false);
      setProfile(initial);
      setAvatarPath('');
      return;
    }
    let alive = true;
    (async () => {
      const { data, error } = await supabase.from('seller_profiles')
        .select('display_name,bio,specialty,avatar_path,fulfillment_method,handling_days')
        .eq('user_id', session.user.id).maybeSingle();
      if (!alive) return;
      if (error) Alert.alert('Profile unavailable', error.message);
      const serverProfile = data ? { ...initial, ...data, handling_days: String(data.handling_days) } : initial;
      setAvatarPath(typeof data?.avatar_path === 'string' ? data.avatar_path : '');
      const draft = await loadSellerProfileDraft(AsyncStorage, session.user.id);
      if (!alive) return;
      if (draft.ok && draft.value) {
        setProfile({ ...serverProfile, ...draft.value.profile });
        setProfileDraftSaved(true);
      } else {
        setProfile(serverProfile);
        setProfileDraftSaved(false);
      }
      setProfileHydrated(true);
    })().catch(error => {
      if (alive) {
        Alert.alert('Profile unavailable', error.message || 'Could not restore your seller profile.');
        setProfileHydrated(true);
      }
    });
    return () => { alive = false; };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!session?.user?.id || !profileHydrated) return;
    const userId = session.user.id;
    const timer = setTimeout(async () => {
      const result = await saveSellerProfileDraft(AsyncStorage, userId, profile);
      if (result.ok) setProfileDraftSaved(true);
    }, 500);
    return () => clearTimeout(timer);
  }, [session?.user?.id, profileHydrated, profile]);

  useEffect(() => {
    if (!session?.user?.id) { setInventory([]); return; }
    let alive = true;
    setInventoryLoading(true); setInventoryError('');
    supabase.from('listings').select('id,title,price,brand,category,fitment,condition,sold,photo_path,created_at')
      .eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(50)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setInventoryError(error.message);
        else setInventory(data || []);
        setInventoryLoading(false);
      });
    return () => { alive = false; };
  }, [session?.user?.id]);

  async function refreshInventory() {
    if (!session?.user?.id) return;
    setInventoryLoading(true); setInventoryError('');
    const { data, error } = await supabase.from('listings').select('id,title,price,brand,category,fitment,condition,sold,photo_path,created_at')
      .eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(50);
    if (error) setInventoryError(error.message); else setInventory(data || []);
    setInventoryLoading(false);
  }

  useEffect(() => {
    if (!session?.user?.id) { setMessages([]); setMessageReads([]); setActiveConversation(null); return; }
    let alive = true;
    (async () => {
      setMessagesLoading(true); setMessagesError('');
      const { data, error } = await supabase.from('listing_messages')
        .select('id,listing_id,buyer,sender,body,created_at,listings(title)')
        .order('created_at', { ascending: false }).limit(200);
      if (!alive) return;
      if (error) setMessagesError(error.message); else {
        setMessages(data || []);
        const reads = await supabase.from('listing_conversation_reads').select('listing_id,buyer,last_read_at').eq('user_id', session.user.id);
        if (!reads.error) setMessageReads(reads.data || []);
      }
      setMessagesLoading(false);
    })();
    return () => { alive = false; };
  }, [session?.user?.id]);

  async function openConversation(conversation) {
    if (!session?.user?.id || !conversation || threadLoading) return;
    setActiveConversation(conversation);
    setMessageDraft('');
    setThreadLoading(true);
    setOlderMessagesHasMore(false);
    setOlderMessagesCursor(null);
    setMessagesError('');
    try {
      const { data, error } = await supabase.from('listing_messages')
        .select('id,listing_id,buyer,sender,body,created_at,listings(title)')
        .eq('listing_id', conversation.listing_id)
        .eq('buyer', conversation.buyer)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(MESSAGE_THREAD_PAGE_SIZE);
      if (error) throw error;
      const page = data || [];
      setMessages(current => mergeMessagePages(current, page));
      setOlderMessagesCursor(messagePageCursor(page));
      setOlderMessagesHasMore(page.length === MESSAGE_THREAD_PAGE_SIZE);
      await markConversationRead(conversation);
    } catch (error) {
      setMessagesError(error.message || 'Conversation could not be loaded.');
    } finally {
      setThreadLoading(false);
    }
  }

  async function loadOlderMessages() {
    if (!activeConversation || olderMessagesLoading || !olderMessagesHasMore) return;
    const filter = messagePageFilter(olderMessagesCursor);
    if (!filter) {
      setMessagesError('Older messages could not be paged safely. Refresh this conversation and try again.');
      setOlderMessagesHasMore(false);
      return;
    }
    setOlderMessagesLoading(true);
    setMessagesError('');
    try {
      const { data, error } = await supabase.from('listing_messages')
        .select('id,listing_id,buyer,sender,body,created_at,listings(title)')
        .eq('listing_id', activeConversation.listing_id)
        .eq('buyer', activeConversation.buyer)
        .or(filter)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(MESSAGE_THREAD_PAGE_SIZE);
      if (error) throw error;
      const page = data || [];
      setMessages(current => mergeMessagePages(current, page));
      setOlderMessagesCursor(messagePageCursor(page));
      setOlderMessagesHasMore(page.length === MESSAGE_THREAD_PAGE_SIZE);
    } catch (error) {
      setMessagesError(error.message || 'Older messages could not be loaded.');
    } finally {
      setOlderMessagesLoading(false);
    }
  }

  async function markConversationRead(conversation) {
    if (!session?.user?.id || !conversation) return;
    const marker = { user_id: session.user.id, listing_id: conversation.listing_id, buyer: conversation.buyer, last_read_at: new Date().toISOString() };
    const { error } = await supabase.from('listing_conversation_reads').upsert(marker, { onConflict: 'user_id,listing_id,buyer' });
    if (error) { setMessagesError(error.message); return; }
    setMessageReads(current => [...current.filter(row => !(row.listing_id === marker.listing_id && row.buyer === marker.buyer)), marker]);
  }

  async function refreshMessages() {
    if (!session?.user?.id) return;
    setMessagesLoading(true); setMessagesError('');
    const { data, error } = await supabase.from('listing_messages')
      .select('id,listing_id,buyer,sender,body,created_at,listings(title)')
      .order('created_at', { ascending: false }).limit(200);
    if (error) setMessagesError(error.message);
    else {
      setMessages(data || []);
      const reads = await supabase.from('listing_conversation_reads').select('listing_id,buyer,last_read_at').eq('user_id', session.user.id);
      if (!reads.error) setMessageReads(reads.data || []);
    }
    setMessagesLoading(false);
  }

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || !supabase) return;
    let alive = true;
    const channel = supabase.channel('partsplug-listing-messages-' + userId)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'listing_messages'
      }, async payload => {
        // Validate the event participant first, then re-read the row through
        // the caller's RLS policies before adding it to the inbox.
        if (!isListingMessageInsert(payload, userId)) return;
        const { data, error } = await supabase.from('listing_messages')
          .select('id,listing_id,buyer,sender,body,created_at,listings(title)')
          .eq('id', payload.new.id).maybeSingle();
        if (!alive) return;
        if (error) { setMessagesError(error.message); return; }
        if (!data) return;
        setMessages(current => {
          if (current.some(message => message.id === data.id)) return current;
          return [data, ...current].slice(0, 200);
        });
      })
      .subscribe(status => {
        if (alive && status === 'CHANNEL_ERROR') {
          setMessagesError('Live message updates are unavailable. Use Refresh messages to check your inbox.');
        }
      });
    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!session?.user?.id) return;
    let alive = true;
    async function openNotification(response) {
      const target = notificationConversationTarget(response?.notification?.request?.content?.data);
      if (!target || !alive) return;
      await refreshMessages();
      if (!alive) return;
      const { data, error } = await supabase.from('listing_messages')
        .select('id,listing_id,buyer,sender,body,created_at,listings(title)')
        .eq('listing_id', target.listingId)
        .order('created_at', { ascending: false }).limit(200);
      if (error) { setMessagesError(error.message); return; }
      const rows = data || [];
      setMessages(current => {
        const merged = new Map([...current, ...rows].map(row => [row.id, row]));
        return [...merged.values()];
      });
      const threads = groupConversations(rows, session.user.id);
      const conversation = findConversationForNotification(threads, target);
      if (conversation) setActiveConversation(conversation);
      else Alert.alert('Conversation unavailable', 'This notification does not identify one accessible conversation.');
    }
    Notifications.getLastNotificationResponseAsync().then(openNotification).catch(() => {});
    const subscription = Notifications.addNotificationResponseReceivedListener(openNotification);
    return () => { alive = false; subscription.remove(); };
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
      .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(DEFAULT_BUILD_PAGE_SIZE);
    if (error) setBuildsError(error.message);
    else {
      setBuilds(data || []);
      setBuildCursor(buildPageCursor(data || []));
      setBuildsHasMore((data || []).length === DEFAULT_BUILD_PAGE_SIZE);
      const [counts, ownLikes] = await Promise.all([
        supabase.rpc('community_build_like_counts', { p_build_ids: (data || []).map(build => build.id) }),
        session?.user?.id
          ? supabase.from('community_build_likes').select('build_id').eq('user_id', session.user.id)
          : Promise.resolve({ data: [], error: null })
      ]);
      if (!counts.error && !ownLikes.error) {
        const engagement = normalizeBuildEngagement(counts.data, ownLikes.data);
        setBuildLikeCounts(engagement.counts);
        setLikedBuildIds(engagement.likedIds);
      }
    }
    setBuildsLoading(false);
  }

  async function loadMoreBuilds() {
    if (buildsLoading || !buildsHasMore || !buildCursor) return;
    setBuildsLoading(true); setBuildsError('');
    try {
      let query = supabase.from('community_builds')
        .select('id,owner,title,vehicle,description,photo_paths,created_at')
        .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(DEFAULT_BUILD_PAGE_SIZE);
      const filter = buildPageFilter(buildCursor);
      if (!filter) throw new Error('Could not continue public-build pagination safely.');
      const { data, error } = await query.or(filter);
      if (error) throw error;
      const page = data || [];
      setBuilds(current => mergeBuildPages(current, page));
      setBuildCursor(buildPageCursor(page));
      setBuildsHasMore(page.length === DEFAULT_BUILD_PAGE_SIZE);
      const [counts, ownLikes] = await Promise.all([
        supabase.rpc('community_build_like_counts', { p_build_ids: page.map(build => build.id) }),
        session?.user?.id
          ? supabase.from('community_build_likes').select('build_id').eq('user_id', session.user.id)
          : Promise.resolve({ data: [], error: null })
      ]);
      if (!counts.error && !ownLikes.error) {
        const engagement = normalizeBuildEngagement(counts.data, ownLikes.data);
        setBuildLikeCounts(current => ({ ...current, ...engagement.counts }));
        setLikedBuildIds(current => Array.from(new Set([...current, ...engagement.likedIds])));
      }
    } catch (error) { setBuildsError(error.message || 'Could not load more builds.'); }
    finally { setBuildsLoading(false); }
  }

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    (async () => {
      setBuildsLoading(true);
      const { data, error } = await supabase.from('community_builds')
        .select('id,owner,title,vehicle,description,photo_paths,created_at')
        .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(DEFAULT_BUILD_PAGE_SIZE);
      if (!alive) return;
      if (error) setBuildsError(error.message);
      else {
        setBuilds(data || []);
        setBuildCursor(buildPageCursor(data || []));
        setBuildsHasMore((data || []).length === DEFAULT_BUILD_PAGE_SIZE);
        const [counts, ownLikes] = await Promise.all([
          supabase.rpc('community_build_like_counts', { p_build_ids: (data || []).map(build => build.id) }),
          session?.user?.id
            ? supabase.from('community_build_likes').select('build_id').eq('user_id', session.user.id)
            : Promise.resolve({ data: [], error: null })
        ]);
        if (alive && !counts.error && !ownLikes.error) {
          const engagement = normalizeBuildEngagement(counts.data, ownLikes.data);
          setBuildLikeCounts(engagement.counts);
          setLikedBuildIds(engagement.likedIds);
        }
      }
      if (alive) setBuildsLoading(false);
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const ownerIds = Array.from(new Set(builds.map(build => build.owner).filter(Boolean)));
    if (!ownerIds.length) { setBuildCreators({}); return undefined; }
    let active = true;
    supabase.from('seller_profiles').select('user_id,display_name,bio,specialty').in('user_id', ownerIds)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.warn('Public builds loaded; creator names are temporarily unavailable.', error.message);
          setBuildCreators({});
        } else setBuildCreators(indexPublicBuildCreators(data));
      });
    return () => { active = false; };
  }, [builds, supabase]);

  async function toggleBuildLike(build) {
    if (!session?.user?.id) return Alert.alert('Sign in required', 'Sign in to like community builds.');
    if (build.owner === session.user.id) return Alert.alert('Your build', 'You cannot like your own build.');
    if (buildLikeBusy.includes(build.id)) return;
    const isLiked = likedBuildIds.includes(build.id);
    setBuildLikeBusy(current => [...current, build.id]);
    try {
      const result = isLiked
        ? await supabase.from('community_build_likes').delete().eq('build_id', build.id).eq('user_id', session.user.id)
        : await supabase.from('community_build_likes').insert({ build_id: build.id, user_id: session.user.id });
      if (result.error) throw result.error;
      // Reconcile with the database so likes from other devices are not lost
      // behind a stale local +/- counter.
      const [counts, ownLikes] = await Promise.all([
        supabase.rpc('community_build_like_counts', { p_build_ids: [build.id] }),
        supabase.from('community_build_likes').select('build_id')
          .eq('build_id', build.id).eq('user_id', session.user.id).maybeSingle()
      ]);
      if (!counts.error && !ownLikes.error) {
        const engagement = reconcileBuildEngagement(counts.data, ownLikes.data ? [ownLikes.data] : [], build.id);
        setLikedBuildIds(current => engagement.likedByViewer
          ? (current.includes(build.id) ? current : [...current, build.id])
          : current.filter(id => id !== build.id));
        setBuildLikeCounts(current => ({ ...current, [build.id]: engagement.likeCount }));
      } else {
        console.warn('Build like saved; engagement will refresh on the next gallery load.');
        setLikedBuildIds(current => isLiked ? current.filter(id => id !== build.id) : [...current, build.id]);
        setBuildLikeCounts(current => ({ ...current, [build.id]: Math.max(0, (current[build.id] || 0) + (isLiked ? -1 : 1)) }));
      }
    } catch (error) { Alert.alert('Like not updated', error.message); }
    finally { setBuildLikeBusy(current => current.filter(id => id !== build.id)); }
  }

  function contactSeller(item) {
    if (!session?.user?.id) return Alert.alert('Sign in required', 'Sign in to contact the seller.');
    const conversation = listingConversation(item, session.user.id);
    if (!conversation) return Alert.alert('Unavailable', 'You cannot contact yourself about your own listing.');
    setActiveConversation(conversation);
    setMessageDraft('Hi, I’m interested in this part. Is it still available?');
    Alert.alert('Message seller', 'Your message is ready in the Messages section. Review it and tap Send message.');
  }

  async function sendMessage() {
    if (!activeConversation || sendingMessage) return;
    const checked = validateMessage(messageDraft);
    if (!checked.ok) return Alert.alert('Message not sent', checked.error);
    setSendingMessage(true);
    try {
      const { data: sentMessage, error } = await supabase.from('listing_messages').insert({
        listing_id: activeConversation.listing_id,
        buyer: activeConversation.buyer,
        body: checked.body
      }).select('id').single();
      if (error) throw error;
      setMessageDraft('');
      await refreshMessages();
      const dispatch = pushDispatchPayload(sentMessage?.id);
      if (dispatch.ok) {
        const { data: pushData, error: pushError } = await supabase.functions.invoke('dispatch-message-push', { body: dispatch.value });
        if (pushError) console.warn('Message sent; push notification could not be dispatched:', pushError.message);
        else {
          const outcome = pushDispatchResult(pushData);
          if (outcome.attempted && !outcome.sent) console.warn('Message sent; no push tickets were accepted.');
        }
      }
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
        ...checked.value,
        avatar_path: avatarPath || null
      }, { onConflict: 'user_id' });
      if (error) throw error;
      await clearSellerProfileDraft(AsyncStorage, session.user.id);
      setProfileDraftSaved(false);
      setSaved(true);
      Alert.alert('Shop profile saved', 'Your seller profile is now available to the PartsPlug marketplace.');
    } catch (error) { Alert.alert('Could not save profile', error.message); }
    finally { setSaving(false); }
  }


  async function chooseSellerAvatar() {
    if (!session?.user?.id || avatarBusy) return;
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9
    });
    if (picked.canceled || !picked.assets?.[0]) return;
    setAvatarBusy(true);
    try {
      const resized = await ImageManipulator.manipulateAsync(
        picked.assets[0].uri,
        [{ resize: { width: 640, height: 640 } }],
        { compress: 0.82, format: ImageManipulator.SaveFormat.JPEG }
      );
      const response = await fetch(resized.uri);
      if (!response.ok) throw new Error('The selected image could not be read.');
      const blob = await response.blob();
      const checked = validateSellerAvatar({ uri: resized.uri, mimeType: 'image/jpeg', fileSize: blob.size }, session.user.id);
      if (!checked.ok) throw new Error(checked.error);
      const { error } = await supabase.storage.from('seller-avatars').upload(
        checked.value.path, blob, { contentType: 'image/jpeg', upsert: false, cacheControl: '3600' }
      );
      if (error) throw error;
      setAvatarPath(checked.value.path);
      setSaved(false);
      Alert.alert('Photo uploaded', 'Save your seller profile to publish this photo on your storefront.');
    } catch (error) {
      Alert.alert('Photo not uploaded', error.message || 'Please choose another image and try again.');
    } finally { setAvatarBusy(false); }
  }

  const update = (field, value) => { setSaved(false); setProfile(current => ({ ...current, [field]: value })); };
  const discoveryBuilds = rankBuildsByEngagement(filterBuildsByCreator(builds, selectedBuildCreator), buildLikeCounts, buildSort);
  const sellerOnboarding = getSellerOnboardingProgress(profile, inventory, avatarPath);
  const listingQuality = sellerListingQuality(inventory);
  const fitmentCoverage = summarizeSellerFitmentCoverage(inventory);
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
          <View style={styles.onboardingCard}>
            <Text style={styles.sectionHeading}>SELLER LAUNCH CHECKLIST · {sellerOnboarding.percent}%</Text>
            <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${sellerOnboarding.percent}%` }]} /></View>
            {sellerOnboarding.items.map(item => <Text key={item.key} style={item.complete ? styles.success : styles.muted}>{item.complete ? "✓" : "○"} {item.label}</Text>)}
            <Text style={styles.muted}>{sellerOnboarding.readiness.headline + " " + sellerOnboarding.readiness.detail}</Text>
            {!!sellerOnboarding.nextStep && <Text style={styles.success}>NEXT ACTION: {sellerOnboarding.nextStep.label}</Text>}
            <Text style={styles.muted}>Active listings: {sellerOnboarding.activeListings}</Text>
            <Text style={styles.muted}>Listing completeness: {listingQuality.completionPercent}% · {listingQuality.completeListings} ready · {listingQuality.needsWorkListings} need attention</Text>
            <Text style={styles.sectionHeading}>VEHICLE FITMENT COVERAGE · {fitmentCoverage.coveragePercent}%</Text>
            <Text style={styles.muted}>{fitmentCoverage.taggedListings} of {fitmentCoverage.activeListings} active listings include vehicle fitment · {fitmentCoverage.platformCount} distinct vehicle platforms</Text>
            {fitmentCoverage.topPlatforms.map(item => <Text key={item.label} style={styles.muted}>{item.label} · {item.listings} listing(s)</Text>)}
            {!!fitmentCoverage.universalListings && <Text style={styles.muted}>{fitmentCoverage.universalListings} listing(s) marked universal fit</Text>}
            {fitmentCoverage.recommendations.map(item => <Text key={item.key} style={styles.success}>NEXT: {item.label} · {item.count} listing(s)</Text>)}
            <Text style={styles.sectionHeading}>LISTING QUALITY OPPORTUNITIES</Text>
            <Text style={styles.muted}>{listingQuality.headline}</Text>
            {listingQuality.recommendations.map(item => <Text key={item.key} style={styles.muted}>• {item.label}: {item.affected} listing(s)</Text>)}
            {listingQuality.listingScores.filter(item => item.score < 100).slice(0, 3).map(item => <Text key={item.id} style={styles.muted}>{item.title} · {item.score}% complete · NEXT: {item.nextAction}</Text>)}
          </View>
          {avatarPath ? <Image source={{ uri: supabase.storage.from('seller-avatars').getPublicUrl(avatarPath).data.publicUrl }} accessibilityLabel="Seller profile photo" style={{ width: 88, height: 88, borderRadius: 44, marginBottom: 12 }} /> : <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: '#252525', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}><Text style={styles.muted}>SHOP</Text></View>}
          <Action title={avatarBusy ? 'Uploading photo…' : (avatarPath ? 'Change shop photo' : 'Add shop photo')} secondary disabled={avatarBusy} onPress={chooseSellerAvatar} />
          <Text style={styles.footer}>JPEG, PNG or WebP · up to 2 MB · square crop recommended.</Text>
          <Field label="SHOP NAME" value={profile.display_name} onChangeText={v => update('display_name', v)} placeholder="e.g. Northern VA Performance" />
          <Field label="ABOUT YOUR SHOP" value={profile.bio} onChangeText={v => update('bio', v)} placeholder="What should buyers know?" multiline />
          <Field label="SPECIALTY" value={profile.specialty} onChangeText={v => update('specialty', v)} placeholder="BMW, Honda, wheels, OEM parts…" />
          <Text style={styles.label}>FULFILLMENT</Text>
          <View style={styles.choices}>
            {['shipping', 'pickup', 'both'].map(v => <Pressable key={v} onPress={() => update('fulfillment_method', v)} style={[styles.choice, profile.fulfillment_method === v && styles.selected]}><Text style={styles.choiceText}>{v === 'pickup' ? 'Pickup' : v === 'both' ? 'Both' : 'Shipping'}</Text></Pressable>)}
          </View>
          <Field label="HANDLING TIME (DAYS)" value={profile.handling_days} onChangeText={v => update('handling_days', v)} keyboardType="number-pad" />
          <Action title={saving ? 'Saving…' : 'Save seller profile'} onPress={saveProfile} disabled={saving} />
          {profileDraftSaved && !saved && <Text style={styles.footer}>Draft saved privately on this device · restores when you return to this account.</Text>}
          {saved && <Text style={styles.success}>✓ Profile saved</Text>}
          <Text style={styles.sectionHeading}>CREATE A LISTING</Text>
          <Text style={styles.muted}>Publish a part with up to five JPEG photos. Each photo must be 2 MB or smaller.</Text>
          <Field label="PART TITLE (1–80 CHARACTERS)" value={listingDraft.title} onChangeText={v=>updateListingDraft('title',v)} placeholder="e.g. B58 charge pipe" maxLength={80}/>
          <Field label="PRICE (USD)" value={listingDraft.price} onChangeText={v=>updateListingDraft('price',v)} keyboardType="decimal-pad" placeholder="149.99"/>
          <Field label="BRAND" value={listingDraft.brand} onChangeText={v=>updateListingDraft('brand',v)} placeholder="OEM, Mishimoto…" maxLength={60}/>
          <Field label="CATEGORY" value={listingDraft.category} onChangeText={v=>updateListingDraft('category',v)} placeholder="Engine, wheels, suspension…" maxLength={60}/>
          <Field label="VEHICLE FITMENT" value={listingDraft.fitment} onChangeText={v=>updateListingDraft('fitment',v)} placeholder="Year, make, model and trim" maxLength={300}/>
          {(() => { const guidance = inspectSellerFitment(listingDraft.fitment); return <Text style={guidance.level === 'error' ? styles.error : styles.footer}>{guidance.message}</Text>; })()}
          <Text style={styles.label}>CONDITION</Text><View style={styles.choices}>{['New','Used','Refurbished','For parts'].map(v=><Pressable key={v} onPress={()=>updateListingDraft('condition',v)} style={[styles.choice,listingDraft.condition===v&&styles.selected]}><Text style={styles.choiceText}>{v}</Text></Pressable>)}</View>
          <Field label="DESCRIPTION" value={listingDraft.description} onChangeText={v=>updateListingDraft('description',v)} placeholder="Describe condition, included hardware and known defects…" multiline maxLength={4000}/>
          <Action title={'Choose photos ('+listingPhotos.length+'/'+MAX_PHOTOS+')'} secondary onPress={chooseListingPhotos}/>
          {listingPhotos.map((photo,index)=><View key={photo.assetId||photo.uri} style={styles.inventoryCard}><Image source={{uri:photo.uri}} style={styles.buildPhoto}/><Action title="Remove photo" secondary onPress={()=>setListingPhotos(current=>current.filter((_,i)=>i!==index))}/></View>)}
          <Action title={listingBusy?'Publishing listing…':'Publish listing'} onPress={createListing} disabled={listingBusy}/>
          <SellerDirectory supabase={supabase} session={session} />
          <SellerShippingPreferences supabase={supabase} session={session} />
          <Text style={styles.sectionHeading}>YOUR INVENTORY</Text>
          <Text style={styles.muted}>{inventorySummary.active} available · {inventorySummary.sold} sold · ${inventorySummary.activeValue.toFixed(2)} active value. Your 50 most recent listings.</Text>
          <Action title={inventoryLoading ? 'Refreshing…' : 'Refresh inventory'} secondary onPress={refreshInventory} disabled={inventoryLoading} />
          {!!inventoryError && <Text style={styles.error}>{inventoryError}</Text>}
          {!inventoryLoading && inventory.length === 0 && !inventoryError && <Text style={styles.muted}>No listings found yet.</Text>}
          {inventory.map(item => <View key={item.id} style={styles.inventoryCard}>
            <Text style={styles.inventoryTitle}>{item.title}</Text>
              {!!item.buyerFitment && <Text style={styles.footer}>{item.buyerFitment.label} · {item.buyerFitment.detail}</Text>}
            <Text style={styles.muted}>{[item.brand, item.category, item.condition].filter(Boolean).join(' · ')}</Text>
            <Text style={styles.inventoryPrice}>${Number(item.price || 0).toFixed(2)} · {item.sold ? 'SOLD' : 'AVAILABLE'}</Text>
            {!!item.fitment && <Text style={styles.muted}>Fitment: {item.fitment}</Text>}
              {!!selectedVehicleId && <Text style={styles.muted}>{vehicleFitmentExplanation(item, garage.find(v=>v.id===selectedVehicleId)).label}</Text>}
            <Action title={item.sold ? 'Mark available' : 'Mark sold'} secondary onPress={() => toggleSold(item)} />
          </View>)}
          {(() => {
            const queue = summarizeSellerDispatchQueue(orders.map(order => ({
              id: order.id, seller_id: order.sellerId, status: order.status,
              test_mode: order.testMode, created_at: order.createdAt
            })), session?.user?.id, Date.now(), Number(profile.handling_days));
            const performance = summarizeSellerDispatchPerformance(orders.map(order => ({
              id: order.id, seller_id: order.sellerId, status: order.status,
              test_mode: order.testMode, created_at: order.createdAt
            })), orderEvents, session?.user?.id, Date.now(), Number(profile.handling_days));
            return <>{performance.sampleSize > 0 ? <View style={styles.inventoryCard}>
              <Text style={styles.inventoryTitle}>DISPATCH PERFORMANCE · {performance.sampleSize} SHIPPED TEST ORDER(S)</Text>
              <Text style={styles.footer}>{performance.onTimeRate}% dispatched within your {Number(profile.handling_days) || 3}-day handling window · {performance.onTimeCount} on time · {performance.lateCount} late.</Text>
              <Text style={styles.muted}>Average recorded dispatch time: {performance.averageDispatchHours} hour(s). Based on recorded order and shipment events only.</Text>
            </View> : null}
            {queue.count > 0 ? <View style={styles.inventoryCard}>
              <Text style={styles.inventoryTitle}>SELLER DISPATCH QUEUE · {queue.count}</Text>
              <Text style={styles.muted}>Paid test order(s) awaiting your tracking details.</Text>
              <Text style={styles.footer}>Oldest waiting: {queue.oldestAgeHours} hour(s) · Order {queue.oldestOrderId}</Text>
              {queue.attentionCount > 0 && <Text style={styles.error}>{queue.attentionCount} overdue order(s) · {queue.overdueOrderIds.join(', ')}. Dispatch these first.</Text>}
              {queue.dueSoonOrderIds.length > 0 && <Text style={styles.footer}>{queue.dueSoonOrderIds.length} order(s) due within 24 hours: {queue.dueSoonOrderIds.join(', ')}.</Text>}
              <Text style={styles.footer}>{queue.onTrackCount} order(s) remain within the handling window. Queue order prioritizes overdue, then due-soon, then on-track orders.</Text>
              {queue.items.map(item => <Text key={item.id} style={item.state === 'overdue' ? styles.error : styles.footer}>
                {item.id} · {item.state === 'overdue' ? 'Overdue by ' + item.remainingHours + ' hour(s)' : item.state === 'due_soon' ? 'Dispatch due within ' + item.remainingHours + ' hour(s)' : 'Dispatch due in ' + item.remainingHours + ' hour(s)'} · Due {new Date(item.dueAt).toLocaleString()}
              </Text>)}
            </View> : null}</>;
          })()}
          <Text style={styles.sectionHeading}>ORDERS & TRACKING</Text>
          <Text style={styles.muted}>Your purchases and sales, with the shipment activity recorded by PartsPlug. Carrier links open the carrier website; PartsPlug does not verify carrier scans.</Text>
          <Action title={ordersLoading ? 'Refreshing orders…' : 'Refresh orders'} secondary onPress={refreshOrders} disabled={ordersLoading} />
          {!!ordersError && <Text style={styles.error}>{ordersError}</Text>}
          {!ordersLoading && !ordersError && orders.length === 0 && <Text style={styles.muted}>No orders are associated with this account yet.</Text>}
          {disputes.length > 0 && (() => { const inbox = summarizeDisputeInbox(disputes.map(dispute => { const order = orders.find(item => item.id === dispute.orderId); return order ? { ...dispute, buyer_id: order.buyerId, seller_id: order.sellerId } : null; }).filter(Boolean), session.user.id); return inbox.total || inbox.closed ? <View style={styles.onboardingCard}><Text style={styles.inventoryTitle}>Dispute inbox · {inbox.total} active</Text><Text style={styles.messageTime}>{inbox.needsMyResponse} need your response · {inbox.overdue} overdue · {inbox.waitingOnOtherParty} waiting on the other party · {inbox.closed} closed</Text></View> : null; })()}
          {(() => { const exceptions = summarizeShipmentExceptions(orders, orderEvents, session?.user?.id, Date.now()); return exceptions.total ? <View style={styles.inventoryCard}>
            <Text style={styles.inventoryTitle}>SHIPMENT EXCEPTIONS · {exceptions.total}</Text>
            <Text style={styles.messageTime}>{exceptions.dispatchOverdue} dispatch overdue · {exceptions.trackingIntegrity} record conflicts · {exceptions.trackingReused} reused tracking numbers · {exceptions.carrierFollowUp} carrier follow-ups · {exceptions.trackingMissing} missing tracking</Text>
            {exceptions.items.slice(0, 4).map(item => <View key={item.orderId} style={styles.messageBubble}>
              <Text style={item.severity === 'urgent' ? styles.error : styles.messageBody}>{item.label} · {item.role === 'buyer' ? 'Purchase' : 'Sale'}</Text>
              <Text style={styles.messageTime}>Order {item.orderId} · {item.detail}</Text>
            </View>)}
            <Text style={styles.footer}>Prioritized from recorded test-order events and advertised handling windows. Carrier scans are not independently verified.</Text>
          </View> : null; })()}
          {orders.map(order => {
            const timeline = buildOrderTimeline(order, orderEvents);
            const shipmentTracking = latestShipmentTracking(order, orderEvents);
            const trackingAttention = shipmentAttention(order, orderEvents);
            const shipmentIntegrity = inspectShipmentIntegrity(order, orderEvents);
            const receiptVerification = deliveryVerification(order, orderEvents);
            const shipmentGuidance = shipmentActionGuidance(order, trackingAttention, shipmentIntegrity);
            const trackingUrl = shipmentTracking?.trackingUrl || null;
            return <View key={order.id} style={styles.inventoryCard}>
              <Text style={styles.inventoryTitle}>{order.role === 'buyer' ? 'Purchase' : 'Sale'} · {order.status.toUpperCase()}</Text>
              <Text style={styles.inventoryPrice}>{formatOrderAmount(order)}</Text>
              <Action title="Share order activity" secondary onPress={() => shareOrderActivity(order)} />
              {order.role === 'buyer' && (() => {
                const dispatch = buyerDispatchStatus(order, order.handlingDays, orderEvents);
                if (dispatch.state === 'unavailable') return null;
                const late = dispatch.state === 'dispatch_overdue' || dispatch.state === 'dispatched_late';
                const title = {
                  within_window: 'Seller dispatch promise',
                  dispatch_overdue: 'Seller dispatch deadline passed',
                  dispatched_on_time: 'Seller dispatched within the promised window',
                  dispatched_late: 'Seller dispatched after the promised deadline'
                }[dispatch.state];
                const detail = dispatch.state === 'within_window'
                  ? 'Dispatch expected by ' + new Date(dispatch.dueAt).toLocaleString() + ' · ' + dispatch.remainingHours + ' hour(s) remaining'
                  : dispatch.state === 'dispatch_overdue'
                    ? dispatch.remainingHours + ' hour(s) past the advertised handling deadline; no dispatch event is recorded.'
                    : dispatch.state === 'dispatched_late'
                      ? 'First dispatch recorded ' + dispatch.latenessHours + ' hour(s) after the advertised deadline · ' + new Date(dispatch.dispatchedAt).toLocaleString()
                      : 'First dispatch recorded ' + new Date(dispatch.dispatchedAt).toLocaleString() + ' · within the advertised handling deadline';
                return <View style={styles.messageBubble}>
                  <Text style={styles.messageBody}>{title}</Text>
                  <Text style={late ? styles.error : styles.messageTime}>{detail}</Text>
                  <Text style={styles.messageTime}>Based on the seller's public handling-time setting and the first recorded dispatch event. This is not a carrier delivery estimate.</Text>
                </View>;
              })()}
              {(() => { const progress = summarizeShipmentProgress(order, orderEvents); const durations = summarizeShipmentDurations(order, orderEvents); return <>
                <Text style={styles.label}>SHIPMENT MILESTONES</Text>
                {progress.terminalStatus && <Text style={styles.muted}>Order {progress.terminalStatus}; shipment progress is inactive.</Text>}
                {progress.integrityWarnings?.map(warning => <View key={warning.code} style={styles.messageBubble}><Text style={styles.error}>{warning.title}</Text><Text style={styles.messageTime}>{warning.detail}</Text></View>)}
                {(durations?.dispatchLabel || durations?.transitLabel) && <View style={styles.messageBubble}>
                  <Text style={styles.messageBody}>RECORDED SHIPPING TIMES</Text>
                  {!!durations.dispatchLabel && <Text style={styles.messageTime}>Order to dispatch · {durations.dispatchLabel}</Text>}
                  {!!durations.transitLabel && <Text style={styles.messageTime}>Dispatch to delivery · {durations.transitLabel}</Text>}
                  <Text style={styles.footer}>Calculated from PartsPlug order events, not carrier scan verification.</Text>
                </View>}
                {progress.stages.map((step, index) => <View key={step.key} style={styles.messageBubble}>
                  <Text style={styles.messageBody}>{step.complete ? '✓ ' : '○ '}{index + 1}. {step.label}</Text>
                  <Text style={styles.messageTime}>{step.timestamp ? new Date(step.timestamp).toLocaleString() : 'Not recorded yet'}</Text>
                </View>)}
                <Text style={styles.footer}>Milestones use this order's recorded events. Carrier scans are not independently verified by PartsPlug.</Text>
              </>; })()}
              {receiptVerification && <View style={styles.messageBubble}><Text style={styles.messageBody}>{receiptVerification.title}</Text><Text style={styles.messageTime}>{receiptVerification.detail}</Text>{!!receiptVerification.confirmedAt && <Text style={styles.footer}>Buyer confirmation recorded {new Date(receiptVerification.confirmedAt).toLocaleString()}.</Text>}</View>}
              {shipmentIntegrity?.issues.map(issue => <Text key={issue.code} style={issue.severity === 'warning' ? styles.error : styles.footer}>{issue.label}</Text>)}
              {shipmentGuidance.state !== 'unavailable' && <View style={styles.messageBubble}><Text style={styles.messageBody}>{shipmentGuidance.title}</Text><Text style={styles.messageTime}>{shipmentGuidance.detail}</Text></View>}
              {trackingAttention.state === 'awaiting_dispatch' && <Text style={styles.muted}>Awaiting seller dispatch · tracking has not been recorded.</Text>}
              {trackingAttention.state === 'tracking_unavailable' && <Text style={styles.muted}>Shipment status is recorded, but no valid tracking event is available yet.</Text>}
              {trackingAttention.state === 'tracking_recorded' && <Text style={styles.muted}>Tracking recorded {trackingAttention.ageHours} hour(s) ago. Carrier scans are not verified by PartsPlug.</Text>}
              {trackingAttention.state === 'follow_up' && <Text style={styles.error}>Tracking was last recorded {trackingAttention.ageHours} hour(s) ago. Check the carrier directly if the package has not moved.</Text>}
              {!!shipmentTracking && <Text style={styles.muted}>{shipmentTracking.carrier || 'Carrier'} · {shipmentTracking.trackingNumber}</Text>}
              {!!trackingUrl && <Action title="Open carrier tracking" secondary onPress={() => Linking.openURL(trackingUrl).catch(error => Alert.alert('Tracking unavailable', error.message))} />}
              {order.role === 'buyer' && order.status === 'shipped' && order.testMode && <Action title={deliveryBusy ? 'Confirming delivery…' : 'Confirm package received'} secondary disabled={deliveryBusy} onPress={() => confirmDelivery(order)} />}
              {order.role === 'seller' && order.status === 'shipped' && order.testMode && <>
                <Text style={styles.label}>CORRECT TRACKING</Text>
                <Text style={styles.muted}>Add corrected carrier details if the original tracking entry was wrong. The earlier shipment event remains in the order history.</Text>
                <Field label="CARRIER (UPS, USPS, FEDEX, DHL)" value={shipmentCarrier} onChangeText={setShipmentCarrier} placeholder="UPS" autoCapitalize="characters" />
                <Field label="CORRECTED TRACKING NUMBER" value={shipmentTracking} onChangeText={setShipmentTracking} placeholder="Enter 8–40 letters or numbers" autoCapitalize="characters" maxLength={40} />
                <Action title={shipmentBusy ? 'Updating tracking…' : 'Save tracking correction'} secondary onPress={() => correctShipmentTracking(order)} disabled={shipmentBusy} />
              </>}
              <Text style={styles.label}>ORDER ACTIVITY</Text>
              {timeline.map(event => <View key={event.id} style={styles.messageBubble}>
                <Text style={styles.messageBody}>{orderEventLabel(event.type)}{event.status ? ` · ${event.status}` : ''}</Text>
                {!!event.trackingNumber && <Text style={styles.messageTime}>{event.carrier || 'Carrier'} · {event.trackingNumber}</Text>}
                {!!event.trackingUrl && <Action title="Track this shipment update" secondary onPress={() => Linking.openURL(event.trackingUrl).catch(error => Alert.alert('Tracking unavailable', error.message))} />}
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
                  {(() => { const guidance = disputeNextAction({ ...dispute, buyer_id: order.buyerId, seller_id: order.sellerId }, session.user.id); return guidance ? <View style={styles.messageBubble}><Text style={styles.messageBody}>{guidance.label}</Text><Text style={styles.messageTime}>{guidance.detail}</Text></View> : null; })()}
                  {(() => { const checklist = disputeEvidenceChecklist(dispute, order, disputeEvidence, notes, orderEvents); return checklist ? <View style={styles.onboardingCard}><Text style={styles.inventoryTitle}>Evidence checklist · {checklist.summary}</Text>{checklist.items.map(item => <Text key={item.key} style={styles.messageTime}>{item.complete ? '✓' : '○'} {item.label} · {item.complete ? 'Recorded' : item.detail}</Text>)}{checklist.nextAction && <Text style={styles.creatorSpecialty}>Next: {checklist.nextAction.label}</Text>}</View> : null; })()}
                  <Text style={styles.messageTime}>{disputeResponseState(dispute)?.label}{disputeResponseState(dispute)?.timestamp ? ' · ' + new Date(disputeResponseState(dispute).timestamp).toLocaleString() : ''}</Text>
                  <Text style={styles.muted}>{dispute.details}</Text>
                  {(() => { const timing = summarizeDisputeTiming(dispute); if (!timing) return null; const target = { met: 'Response target met', missed: 'Response target missed', overdue: 'Response overdue', open: 'Response window open', unavailable: 'Response target unavailable' }[timing.responseTarget]; const duration = timing.resolutionMinutes !== null ? ` · Resolved in ${Math.round(timing.resolutionMinutes / 60)}h` : timing.responseMinutes !== null ? ` · First response in ${Math.round(timing.responseMinutes / 60)}h` : ''; return <View style={styles.onboardingCard}><Text style={styles.inventoryTitle}>Case timing · {target}</Text><Text style={styles.messageTime}>Opened {new Date(timing.openedAt).toLocaleString()}{duration}</Text></View>; })()}
                  {(() => {
                    const activity = buildDisputeActivity({ ...dispute, orderId: order.id }, notes.map(note => ({ ...note, authorLabel: disputeNoteAuthorLabel(note, order) })), disputeEvidence);
                    return activity.map(item => {
                      const file = item.type === 'evidence' ? disputeEvidence.find(entry => entry.id === item.evidenceId) : null;
                      return <View key={item.id} style={styles.messageBubble}>
                        <Text style={styles.messageTime}>{item.actor} · {new Date(item.timestamp).toLocaleString()}</Text>
                        <Text style={styles.messageBody}>{item.title}</Text>
                        {!!item.body && <Text style={styles.messageTime}>{item.body}</Text>}
                        {file && <Action title="View private evidence" secondary onPress={() => openDisputeEvidence(file, order)} />}
                      </View>;
                    });
                  })()}
                  {['open','reviewing'].includes(dispute.status) && <Action title={evidenceBusy ? 'Uploading evidence…' : 'Attach dispute photos'} secondary disabled={evidenceBusy} onPress={() => addDisputeEvidence(order)} />}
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
                <Text style={styles.inventoryPrice}>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)} · {verifiedOrderReviewLabel(review, order, orderEvents)}</Text>
                <Text style={styles.muted}>{review.body}</Text>
              </> : order.role === 'buyer' && order.status === 'delivered' ? (() => {
                const gate = reviewReceiptEligibility(order, orderEvents, session?.user?.id);
                const reviewGate = orderReviewAvailability({id:order.id,buyer_id:order.buyerId,status:order.status,test_mode:order.testMode}, orderReviews, session?.user?.id, disputes);
                return !reviewGate.eligible ? <Text style={styles.footer}>{reviewGate.reason}</Text> : gate.eligible ? <>
                  <Text style={styles.muted}>Leave feedback after confirming receipt. Only buyer-confirmed test purchases can submit a verified review.</Text>
                  <View style={styles.choices}>{[1,2,3,4,5].map(star=><Pressable key={star} accessibilityRole="button" onPress={()=>setReviewRating(star)} style={[styles.choice,reviewRating===star&&styles.selected]}><Text style={styles.choiceText}>{star} ★</Text></Pressable>)}</View>
                  <Field label="YOUR REVIEW (5–1,000 CHARACTERS)" value={reviewDraft} onChangeText={setReviewDraft} multiline maxLength={1000} placeholder="Describe the item and seller experience…" />
                  <Action title={reviewBusy?'Saving review…':'Submit verified test review'} disabled={reviewBusy} onPress={()=>submitOrderReview(order)} />
                </> : <Text style={styles.footer}>{gate.reason}</Text>;
              })() : <Text style={styles.footer}>A buyer review becomes available after delivery of an eligible test order.</Text>; })()}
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
          {selectedVehicleId && (() => {
            const summary = summarizeVehicleFitment(searchListings(catalog, catalogQuery), garage.find(v => v.id === selectedVehicleId));
            return <>
              <Text style={styles.muted}>{summary.confirmed} confirmed fitment · {summary.partial} partial (trim/engine unconfirmed) · {summary.incompatible} not matched</Text>
              {(() => {
                const exclusions = summarizeFitmentExclusions(searchListings(catalog, catalogQuery), garage.find(v => v.id === selectedVehicleId));
                return exclusions.excluded > 0 ? <Text style={styles.footer}>Why other parts are hidden: {exclusions.reasons.slice(0, 3).map(reason => reason.label + ' (' + reason.count + ')').join(' · ')}</Text> : null;
              })()}
              <Action title={includePartialFitment ? 'Showing partial matches · Hide partial' : 'Show partial fitment matches'} secondary onPress={() => setIncludePartialFitment(value => !value)} />
              <Text style={styles.footer}>Confirmed matches are shown by default. Partial matches have unconfirmed trim or engine details; verify with the seller before ordering.</Text>
            </>;
          })()}
          <Field label="SEARCH PARTS" value={catalogQuery} onChangeText={setCatalogQuery} placeholder="Part, brand, category or vehicle…" />
          <Action title={catalogLoading ? 'Loading marketplace…' : 'Refresh marketplace'} secondary onPress={refreshCatalog} disabled={catalogLoading} />
          {!!catalogError && <Text style={styles.error}>{catalogError}</Text>}
          {(selectedVehicleId
            ? filterListingsByFitmentConfidence(searchListings(catalog, catalogQuery), garage.find(v => v.id === selectedVehicleId), { includePartial: includePartialFitment }).map(result => ({ ...result.listing, buyerFitment: buyerFitmentBadge(result) }))
            : searchListings(catalog, catalogQuery)).map(item => {
            const photoUrl = item.photoPath ? supabase.storage.from('listing-photos').getPublicUrl(item.photoPath).data.publicUrl : null;
            const isSaved = favoriteIds.includes(item.id);
            return <View key={item.id} style={styles.inventoryCard}>
              {!!photoUrl && <Image source={{uri:photoUrl}} accessibilityLabel={item.title + ' listing photo'} style={styles.buildPhoto} />}
              <Text style={styles.inventoryTitle}>{item.title}</Text>
              <Text style={styles.inventoryPrice}>{item.price === null ? 'Contact seller' : '
          <Text style={styles.muted}>Explore public vehicle projects shared by the PartsPlug community.</Text>
          <Field label="SEARCH BUILDS" value={buildQuery} onChangeText={setBuildQuery} placeholder="Search cars, titles or modifications…" />
          {!!selectedBuildCreator && <Action title="Clear creator filter · Show all creators" secondary onPress={() => setSelectedBuildCreator('')} /> }
          <Text style={styles.label}>DISCOVERY SORT</Text>
          <View style={styles.choices}>
            <Pressable accessibilityRole="button" onPress={() => setBuildSort('newest')} style={[styles.choice, buildSort === 'newest' && styles.selected]}><Text style={styles.choiceText}>Newest</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => setBuildSort('popular')} style={[styles.choice, buildSort === 'popular' && styles.selected]}><Text style={styles.choiceText}>Most liked</Text></Pressable>
          </View>
          <Text style={styles.footer}>Most liked uses live aggregate counts for the builds currently loaded. Equal counts are ordered by newest first.</Text>
          {!!selectedVehicleId && <Action title={buildsForGarageOnly ? 'Showing my garage vehicle · Show all builds' : 'Show builds for my garage vehicle'} secondary onPress={() => setBuildsForGarageOnly(value => !value)} />}
          {buildsForGarageOnly && !selectedVehicleId && <Text style={styles.footer}>Select a vehicle in My Garage to filter community builds.</Text>}
          <Action title={buildsLoading ? 'Loading builds…' : 'Refresh public builds'} secondary onPress={refreshBuilds} disabled={buildsLoading} />
          {!!buildsError && <Text style={styles.error}>{buildsError}</Text>}
          {buildsHasMore && <Action title={buildsLoading ? 'Loading more builds…' : 'Load more community builds'} secondary onPress={loadMoreBuilds} disabled={buildsLoading} />}
          {!!selectedVehicleId && !buildsForGarageOnly && recommendBuildsForVehicle(discoveryBuilds, garage.find(vehicle => vehicle.id === selectedVehicleId), 5).length > 0 && <View style={styles.inventoryCard}>
            <Text style={styles.inventoryTitle}>BUILDS FOR YOUR GARAGE VEHICLE</Text>
            <Text style={styles.footer}>Community projects ranked by year, make, model, trim and engine details.</Text>
            {recommendBuildsForVehicle(discoveryBuilds, garage.find(vehicle => vehicle.id === selectedVehicleId), 5).map(build => <View key={'garage-recommendation-' + build.id} style={styles.creatorProfile}>
              <Text style={styles.inventoryTitle}>{build.title}</Text>
              <Text style={styles.muted}>{build.vehicle}</Text>
              <Text style={styles.creatorSpecialty}>{build.vehicleMatch.match.replace(/_/g, ' ').toUpperCase()}</Text>
            </View>)}
            <Text style={styles.footer}>These are community build similarities, not verified parts compatibility. Always check each listing's fitment declaration.</Text>
          </View>}
          {groupBuildsByVehicle(buildsForGarageOnly ? filterBuildsForVehicle(discoveryBuilds, garage.find(vehicle => vehicle.id === selectedVehicleId)) : discoveryBuilds, buildQuery).map(group => <View key={group.key}>
            <Text style={styles.sectionHeading}>{group.vehicle} · {group.builds.length} build(s)</Text>
            {group.builds.map(build => {
              const photoPath = build.photoPaths[0];
              const photoUrl = photoPath ? supabase.storage.from('community-build-photos').getPublicUrl(photoPath).data.publicUrl : null;
              return <View key={build.id} style={styles.inventoryCard}>
                {!!photoUrl && <Image source={{ uri: photoUrl }} accessibilityLabel={build.title + ' build photo'} style={styles.buildPhoto} />}
                <Text style={styles.inventoryTitle}>{build.title}</Text>
                {!!build.description && <Text style={styles.muted}>{build.description}</Text>}
                <Text style={styles.footer}>{build.photoPaths.length} photo(s) · {build.createdAt ? new Date(build.createdAt).toLocaleDateString() : 'Community build'}</Text>
                <Action title={buildLikeBusy.includes(build.id) ? 'Updating…' : (likedBuildIds.includes(build.id) ? 'Unlike' : 'Like') + ' · ' + (buildLikeCounts[build.id] || 0)} secondary onPress={() => toggleBuildLike(build)} disabled={buildLikeBusy.includes(build.id) || build.owner === session?.user?.id} />
                <Action title="Share community build" secondary onPress={async () => {
                  const message = publicBuildShareMessage(build);
                  if (!message) return Alert.alert('Build cannot be shared', 'This build is missing its title or vehicle.');
                  try { await Share.share({ message }); }
                  catch (error) { Alert.alert('Share unavailable', error.message || 'Could not open the share sheet.'); }
                }} />
              </View>;
            })}
          </View>)}
          {!buildsLoading && !buildsError && filterBuilds(buildsForGarageOnly ? filterBuildsForVehicle(filterBuildsByCreator(builds, selectedBuildCreator), garage.find(vehicle => vehicle.id === selectedVehicleId)) : filterBuildsByCreator(builds, selectedBuildCreator), buildQuery).length === 0 && <Text style={styles.muted}>No public builds match that search.</Text>}
          <Text style={styles.sectionHeading}>MESSAGES</Text>
          <Text style={styles.muted}>Conversations are grouped by listing and buyer. Access is controlled by your Supabase participant policies.</Text>
          <Action title={messagesLoading ? 'Refreshing messages…' : 'Refresh messages'} secondary onPress={refreshMessages} disabled={messagesLoading} />
          {!!messagesError && <Text style={styles.error}>{messagesError}</Text>}
          {groupConversations(messages, session.user.id, messageReads).map(conversation => <Pressable key={conversation.key} accessibilityRole="button" onPress={() => { setActiveConversation(conversation); setMessageDraft(''); markConversationRead(conversation); }} style={[styles.inventoryCard, activeConversation?.key === conversation.key && styles.selectedConversation]}>
            <Text style={styles.inventoryTitle}>{conversation.title}</Text>
            <Text style={styles.muted}>{conversation.sentByMe ? 'You: ' : 'Buyer: '}{conversation.preview}</Text>
            <Text style={styles.footer}>{conversation.unreadCount ? `${conversation.unreadCount} unread · ` : ''}{conversation.count} loaded message(s) · {new Date(conversation.latest.created_at).toLocaleString()}</Text>
          </Pressable>)}
          {activeConversation && <>
            <Text style={styles.label}>CONVERSATION · {activeConversation.title}</Text>
            {threadLoading && <ActivityIndicator color="#d7ff55" />}
            {olderMessagesHasMore && <Action title={olderMessagesLoading ? 'Loading older messages…' : 'Load older messages'} secondary onPress={loadOlderMessages} disabled={olderMessagesLoading || threadLoading} />}
            {sortThreadMessages(messages.filter(m => m.listing_id === activeConversation.listing_id && m.buyer === activeConversation.buyer)).map(m => <View key={m.id} style={[styles.messageBubble, m.sender === session.user.id && styles.myMessage]}>
              <Text style={styles.messageBody}>{m.body}</Text>
              <Text style={styles.messageTime}>{new Date(m.created_at).toLocaleString()}</Text>
            </View>)}
            <Field label="YOUR MESSAGE" value={messageDraft} onChangeText={setMessageDraft} placeholder="Write to this buyer…" multiline maxLength={MAX_MESSAGE_LENGTH} />
            <Text style={styles.footer}>{messageDraft.trim().length}/{MAX_MESSAGE_LENGTH} characters</Text>
            <Action title={sendingMessage ? 'Sending…' : 'Send message'} onPress={sendMessage} disabled={sendingMessage || !messageDraft.trim()} />
          </>}
          <PushNotifications supabase={supabase} userId={session.user.id} />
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
  flex:{flex:1},screen:{flex:1,backgroundColor:'#111'},center:{flex:1,backgroundColor:'#111',alignItems:'center',justifyContent:'center'},content:{padding:24,paddingTop:36,paddingBottom:60},brand:{fontSize:29,fontWeight:'900',letterSpacing:-1.5,color:'#f4f4ee'},dot:{color:'#d7ff55'},kicker:{color:'#d7ff55',fontSize:10,letterSpacing:2,marginTop:8,marginBottom:38},heading:{color:'#fff',fontSize:32,fontWeight:'800',letterSpacing:-1,lineHeight:38},muted:{color:'#aaa',fontSize:14,lineHeight:22,marginTop:10,marginBottom:26},field:{marginBottom:18},label:{color:'#aaa',fontSize:10,fontWeight:'800',letterSpacing:1.5,marginBottom:8},input:{borderWidth:1,borderColor:'#393939',backgroundColor:'#1c1c1c',padding:15,color:'#fff',fontSize:16,borderRadius:8},multiline:{minHeight:105,textAlignVertical:'top'},choices:{flexDirection:'row',gap:8,marginBottom:20},choice:{flex:1,padding:13,borderWidth:1,borderColor:'#393939',borderRadius:8,alignItems:'center'},selected:{borderColor:'#d7ff55',backgroundColor:'#292f1a'},choiceText:{color:'#fff',fontWeight:'700'},action:{backgroundColor:'#d7ff55',padding:16,borderRadius:8,alignItems:'center',marginTop:10},secondary:{backgroundColor:'#242424',borderWidth:1,borderColor:'#444'},actionText:{color:'#111',fontWeight:'900'},disabled:{opacity:.5},success:{color:'#d7ff55',marginTop:14,fontWeight:'700'},sectionHeading:{color:'#d7ff55',fontSize:16,fontWeight:'900',marginTop:34,marginBottom:8},selectedConversation:{borderColor:'#d7ff55'},messageBubble:{alignSelf:'flex-start',maxWidth:'88%',backgroundColor:'#252525',padding:12,borderRadius:10,marginTop:8},myMessage:{alignSelf:'flex-end',backgroundColor:'#30391f'},messageBody:{color:'#fff',fontSize:14},messageTime:{color:'#aaa',fontSize:10,marginTop:6},onboardingCard:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:12,marginBottom:12},progressTrack:{height:7,backgroundColor:'#393939',borderRadius:8,overflow:'hidden',marginTop:10,marginBottom:12},progressFill:{height:7,backgroundColor:'#d7ff55',borderRadius:8},inventoryCard:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:12},buildPhoto:{width:'100%',height:190,borderRadius:8,marginBottom:12,backgroundColor:'#242424'},inventoryTitle:{color:'#fff',fontSize:16,fontWeight:'800'},creatorProfile:{borderLeftWidth:2,borderLeftColor:'#d7ff55',paddingLeft:10,marginTop:8,marginBottom:6},creatorSpecialty:{color:'#d7ff55',fontSize:11,fontWeight:'800',marginTop:3},creatorBio:{color:'#aaa',fontSize:12,lineHeight:18,marginTop:4},inventoryPrice:{color:'#d7ff55',fontWeight:'800',marginTop:8},error:{color:'#ff8b8b',marginTop:10},footer:{color:'#777',fontSize:11,lineHeight:17,marginTop:38}
});
 + item.price.toFixed(2)}</Text>
              <Text style={styles.muted}>{[item.brand,item.category,item.condition].filter(Boolean).join(' · ')}</Text>
              {!!item.fitment && <Text style={styles.muted}>Fitment: {item.fitment}</Text>}
              {!!item.description && <Text style={styles.muted}>{item.description}</Text>}
              <Action title={favoriteBusy.includes(item.id) ? 'Saving…' : isSaved ? 'Remove favorite' : 'Save to favorites'} secondary onPress={() => toggleFavorite(item)} disabled={favoriteBusy.includes(item.id)} />
              {item.sellerId !== session?.user?.id && <Action title="Message seller" secondary onPress={() => contactSeller(item)} />}
            </View>;
          })}
          {!catalogLoading && !catalogError && (selectedVehicleId ? filterListingsForVehicle(searchListings(catalog,catalogQuery),garage.find(v=>v.id===selectedVehicleId)) : searchListings(catalog,catalogQuery)).length === 0 && <Text style={styles.muted}>{selectedVehicleId?'No listings explicitly match this vehicle in their fitment text.':'No active listings match that search.'}</Text>}
          <Text style={styles.sectionHeading}>COMMUNITY BUILDS</Text>
          <Text style={styles.muted}>Explore public vehicle projects shared by the PartsPlug community.</Text>
          <Field label="SEARCH BUILDS" value={buildQuery} onChangeText={setBuildQuery} placeholder="Search cars, titles or modifications…" />
          {!!selectedVehicleId && <Action title={buildsForGarageOnly ? 'Showing my garage vehicle · Show all builds' : 'Show builds for my garage vehicle'} secondary onPress={() => setBuildsForGarageOnly(value => !value)} />}
          {buildsForGarageOnly && !selectedVehicleId && <Text style={styles.footer}>Select a vehicle in My Garage to filter community builds.</Text>}
          <Action title={buildsLoading ? 'Loading builds…' : 'Refresh public builds'} secondary onPress={refreshBuilds} disabled={buildsLoading} />
          {!!buildsError && <Text style={styles.error}>{buildsError}</Text>}
          {filterBuilds(buildsForGarageOnly ? filterBuildsForVehicle(builds, garage.find(vehicle => vehicle.id === selectedVehicleId)) : builds, buildQuery).map(build => {
            const photoPath = build.photoPaths[0];
            const photoUrl = photoPath ? supabase.storage.from('community-build-photos').getPublicUrl(photoPath).data.publicUrl : null;
            return <View key={build.id} style={styles.inventoryCard}>
              {!!photoUrl && <Image source={{ uri: photoUrl }} accessibilityLabel={build.title + ' build photo'} style={styles.buildPhoto} />}
              <Text style={styles.inventoryTitle}>{build.title}</Text>
              <Text style={styles.inventoryPrice}>{build.vehicle}</Text>
              <>{(() => { const creator = publicBuildCreatorDetails(build.owner, buildCreators); const portfolio = publicBuildPortfolioSummary(build.owner, builds); return <View style={styles.creatorProfile}><Text style={styles.footer}>Build by {creator.displayName}</Text><Text style={styles.creatorSpecialty}>{portfolio.projectCount} projects · {portfolio.vehicleCount} vehicles · {portfolio.photoCount} photos</Text><Text style={styles.creatorSpecialty}>PORTFOLIO QUALITY · {portfolio.qualityPercent}% · {portfolio.completeProjectCount}/{portfolio.projectCount} complete</Text>{!!portfolio.nextAction && <Text style={styles.creatorSpecialty}>NEXT: {portfolio.nextAction.label} ({portfolio.nextAction.affected})</Text>}{!!creator.specialty && <Text style={styles.creatorSpecialty}>{creator.specialty}</Text>}{!!creator.bio && <Text style={styles.creatorBio}>{creator.bio}</Text>}
                {!!build.owner && <Action title="View this creator’s builds" secondary onPress={() => setSelectedBuildCreator(build.owner)} /> }</View>; })()}</>
              {!!build.description && <Text style={styles.muted}>{build.description}</Text>}
              <Text style={styles.footer}>{build.photoPaths.length} photo(s) · {build.createdAt ? new Date(build.createdAt).toLocaleDateString() : 'Community build'}</Text>
            </View>;
          })}
          {!buildsLoading && !buildsError && filterBuilds(buildsForGarageOnly ? filterBuildsForVehicle(builds, garage.find(vehicle => vehicle.id === selectedVehicleId)) : builds, buildQuery).length === 0 && <Text style={styles.muted}>No public builds match that search.</Text>}
          <Text style={styles.sectionHeading}>MESSAGES</Text>
          <Text style={styles.muted}>Conversations are grouped by listing and buyer. Access is controlled by your Supabase participant policies.</Text>
          <Action title={messagesLoading ? 'Refreshing messages…' : 'Refresh messages'} secondary onPress={refreshMessages} disabled={messagesLoading} />
          {!!messagesError && <Text style={styles.error}>{messagesError}</Text>}
          {groupConversations(messages, session.user.id).map(conversation => <Pressable key={conversation.key} accessibilityRole="button" onPress={() => openConversation(conversation)} style={[styles.inventoryCard, activeConversation?.key === conversation.key && styles.selectedConversation]}>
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
  flex:{flex:1},screen:{flex:1,backgroundColor:'#111'},center:{flex:1,backgroundColor:'#111',alignItems:'center',justifyContent:'center'},content:{padding:24,paddingTop:36,paddingBottom:60},brand:{fontSize:29,fontWeight:'900',letterSpacing:-1.5,color:'#f4f4ee'},dot:{color:'#d7ff55'},kicker:{color:'#d7ff55',fontSize:10,letterSpacing:2,marginTop:8,marginBottom:38},heading:{color:'#fff',fontSize:32,fontWeight:'800',letterSpacing:-1,lineHeight:38},muted:{color:'#aaa',fontSize:14,lineHeight:22,marginTop:10,marginBottom:26},field:{marginBottom:18},label:{color:'#aaa',fontSize:10,fontWeight:'800',letterSpacing:1.5,marginBottom:8},input:{borderWidth:1,borderColor:'#393939',backgroundColor:'#1c1c1c',padding:15,color:'#fff',fontSize:16,borderRadius:8},multiline:{minHeight:105,textAlignVertical:'top'},choices:{flexDirection:'row',gap:8,marginBottom:20},choice:{flex:1,padding:13,borderWidth:1,borderColor:'#393939',borderRadius:8,alignItems:'center'},selected:{borderColor:'#d7ff55',backgroundColor:'#292f1a'},choiceText:{color:'#fff',fontWeight:'700'},action:{backgroundColor:'#d7ff55',padding:16,borderRadius:8,alignItems:'center',marginTop:10},secondary:{backgroundColor:'#242424',borderWidth:1,borderColor:'#444'},actionText:{color:'#111',fontWeight:'900'},disabled:{opacity:.5},success:{color:'#d7ff55',marginTop:14,fontWeight:'700'},sectionHeading:{color:'#d7ff55',fontSize:16,fontWeight:'900',marginTop:34,marginBottom:8},selectedConversation:{borderColor:'#d7ff55'},messageBubble:{alignSelf:'flex-start',maxWidth:'88%',backgroundColor:'#252525',padding:12,borderRadius:10,marginTop:8},myMessage:{alignSelf:'flex-end',backgroundColor:'#30391f'},messageBody:{color:'#fff',fontSize:14},messageTime:{color:'#aaa',fontSize:10,marginTop:6},inventoryCard:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:12},buildPhoto:{width:'100%',height:190,borderRadius:8,marginBottom:12,backgroundColor:'#242424'},inventoryTitle:{color:'#fff',fontSize:16,fontWeight:'800'},creatorProfile:{borderLeftWidth:2,borderLeftColor:'#d7ff55',paddingLeft:10,marginTop:8,marginBottom:6},creatorSpecialty:{color:'#d7ff55',fontSize:11,fontWeight:'800',marginTop:3},creatorBio:{color:'#aaa',fontSize:12,lineHeight:18,marginTop:4},inventoryPrice:{color:'#d7ff55',fontWeight:'800',marginTop:8},error:{color:'#ff8b8b',marginTop:10},footer:{color:'#777',fontSize:11,lineHeight:17,marginTop:38}
});
