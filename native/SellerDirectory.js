import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, Text, TextInput, View, StyleSheet } from 'react-native';
import { searchSellers, toggleFollowed } from './lib/sellers';
import { summarizeStorefrontInventory } from './lib/storefront-inventory';
import { sellerReviewSummaryResult, mergeSellerReviewSummaries } from './lib/seller-review-summary';
import { indexSellerRatingDistribution } from './lib/seller-rating-distribution';
import { sellerTrustLabel } from './lib/seller-trust-label';
import { sellerDispatchEstimate } from './lib/seller-dispatch-estimate';
import { sellerProfileCompleteness } from './lib/seller-profile-completeness';
import { storefrontListingPhotoUrl, storefrontListingPhotoLabel } from './lib/storefront-listing-photo';
import { rankSellerDirectory } from './lib/seller-directory-ranking';
import { indexSellerFollowerCounts, sellerFollowerCount, adjustSellerFollowerCount } from './lib/seller-follower-counts';
import { filterFollowedSellers } from './lib/followed-seller-filter';
import { storefrontCategories, discoverStorefrontListings } from './lib/storefront-discovery';
import { searchStorefrontListings } from './lib/storefront-search';
import { filterStorefrontByFitment } from './lib/storefront-fitment-filter';
import { STOREFRONT_PAGE_SIZE, storefrontPageRange, mergeStorefrontPages } from './lib/storefront-pagination';
import { SELLER_DIRECTORY_PAGE_SIZE, sellerDirectoryPageRange, mergeSellerDirectoryPages } from './lib/seller-directory-pagination';

export default function SellerDirectory({ supabase, session }) {
  const [rows, setRows] = useState([]);
  const [sellerPage, setSellerPage] = useState(0);
  const [sellerHasMore, setSellerHasMore] = useState(false);
  const [sellerLoadingMore, setSellerLoadingMore] = useState(false);
  const [query, setQuery] = useState('');
  const [fulfillment, setFulfillment] = useState('all');
  const [sellerSort, setSellerSort] = useState('name');
  const [minimumReviews, setMinimumReviews] = useState(0);
  const [followed, setFollowed] = useState([]);
  const [followingOnly, setFollowingOnly] = useState(false);
  const [followerCounts, setFollowerCounts] = useState({});
  const [activeSeller, setActiveSeller] = useState(null);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [storeLoading, setStoreLoading] = useState(false);
  const [reviewSummaries, setReviewSummaries] = useState({});
  const [ratingDistributions, setRatingDistributions] = useState({});
  const [storeCategory, setStoreCategory] = useState('all');
  const [storeSort, setStoreSort] = useState('newest');
  const [storeQuery, setStoreQuery] = useState('');
  const [vehicleFitmentQuery, setVehicleFitmentQuery] = useState('');
  const [storePage, setStorePage] = useState(0);
  const [storeHasMore, setStoreHasMore] = useState(false);
  const [storeLoadingMore, setStoreLoadingMore] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { data, error: profileError } = await supabase.from('seller_profiles')
        .select('user_id,display_name,bio,specialty,avatar_path,fulfillment_method,handling_days')
        .order('display_name', { ascending: true }).order('user_id', { ascending: true }).range(0, SELLER_DIRECTORY_PAGE_SIZE - 1);
      if (profileError) throw profileError;
      setRows(data || []);
      setSellerPage(0);
      setSellerHasMore((data || []).length === SELLER_DIRECTORY_PAGE_SIZE);
      const sellerIds = (data || []).map(row => row.user_id).filter(Boolean);
      const { data: followerData, error: followerError } = sellerIds.length
        ? await supabase.rpc('public_seller_follower_counts', { p_seller_ids: sellerIds })
        : { data: [], error: null };
      if (followerError) {
        console.warn('Seller profiles loaded; follower totals are temporarily unavailable.', followerError.message);
        setFollowerCounts({});
      } else setFollowerCounts(indexSellerFollowerCounts(followerData));
      const { data: reviewData, error: reviewError } = await supabase.rpc('public_test_order_review_summaries');
      const reviewResult = sellerReviewSummaryResult(reviewData, reviewError);
      if (reviewResult.unavailable) console.warn('Seller profiles loaded; review summaries are temporarily unavailable.', reviewError?.message);
      setReviewSummaries(reviewResult.summaries);
      const { data: distributionData, error: distributionError } = await supabase.rpc('public_test_order_review_rating_distribution');
      if (distributionError) console.warn('Seller rating breakdown is temporarily unavailable.', distributionError.message);
      setRatingDistributions(indexSellerRatingDistribution(distributionError ? [] : distributionData));
      if (session?.user?.id) {
        const { data: follows, error: followError } = await supabase.from('seller_follows')
          .select('seller').eq('follower', session.user.id).limit(500);
        if (followError) throw followError;
        setFollowed((follows || []).map(row => row.seller));
      } else setFollowed([]);
    } catch (e) { setError(e.message || 'Could not load seller directory.'); }
    finally { setLoading(false); }
  }, [supabase, session?.user?.id]);

  useEffect(() => { if (supabase) refresh(); }, [refresh]);

  async function loadMoreSellers() {
    if (loading || sellerLoadingMore || !sellerHasMore) return;
    const nextPage = sellerPage + 1;
    const range = sellerDirectoryPageRange(nextPage);
    setSellerLoadingMore(true);
    try {
      const { data, error: pageError } = await supabase.from('seller_profiles')
        .select('user_id,display_name,bio,specialty,avatar_path,fulfillment_method,handling_days')
        .order('display_name', { ascending: true })
        .order('user_id', { ascending: true })
        .range(range.from, range.to);
      if (pageError) throw pageError;
      const pageRows = data || [];
      setRows(current => mergeSellerDirectoryPages(current, pageRows));
      const pageSellerIds = pageRows.map(row => row.user_id).filter(Boolean);
      if (pageSellerIds.length) {
        const { data: pageFollowerData, error: pageFollowerError } = await supabase.rpc('public_seller_follower_counts', { p_seller_ids: pageSellerIds });
        if (pageFollowerError) {
          console.warn('Additional sellers loaded; follower totals are temporarily unavailable.', pageFollowerError.message);
        } else {
          const pageCounts = indexSellerFollowerCounts(pageFollowerData);
          setFollowerCounts(current => ({ ...current, ...pageCounts }));
        }
      }
      if (pageSellerIds.length) {
        const { data: pageReviewData, error: pageReviewError } = await supabase.rpc('public_test_order_review_summaries');
        const pageReviewResult = sellerReviewSummaryResult(pageReviewData, pageReviewError);
        if (pageReviewResult.unavailable) {
          console.warn('Additional sellers loaded; review summaries are temporarily unavailable.', pageReviewError?.message);
        } else {
          setReviewSummaries(current => mergeSellerReviewSummaries(current, pageReviewResult.summaries));
        }
      }
      setSellerPage(nextPage);
      setSellerHasMore(pageRows.length === SELLER_DIRECTORY_PAGE_SIZE);
    } catch (e) {
      Alert.alert('More sellers unavailable', e.message || 'Could not load more storefronts.');
    } finally {
      setSellerLoadingMore(false);
    }
  }

  async function follow(seller) {
    if (!session?.user?.id) return Alert.alert('Sign in required', 'Sign in to follow sellers.');
    if (seller.userId === session.user.id) return;
    const isFollowing = followed.includes(seller.userId);
    const result = isFollowing
      ? await supabase.from('seller_follows').delete().eq('follower', session.user.id).eq('seller', seller.userId)
      : await supabase.from('seller_follows').insert({ follower: session.user.id, seller: seller.userId });
    if (result.error) return Alert.alert('Follow not updated', result.error.message);
    setFollowed(current => toggleFollowed(current, seller.userId));
    setFollowerCounts(current => adjustSellerFollowerCount(current, seller.userId, isFollowing ? -1 : 1));
  }

  async function openStore(seller) {
    setActiveSeller(seller); setListings([]); setStoreCategory('all'); setStoreSort('newest'); setStoreQuery(''); setVehicleFitmentQuery(''); setStorePage(0); setStoreHasMore(false); setStoreLoading(true);
    const range = storefrontPageRange(0);
    const { data, error: queryError } = await supabase.from('listings')
      .select('id,user_id,title,price,brand,category,fitment,condition,photo_path,created_at')
      .eq('user_id', seller.userId).eq('sold', false)
      .order('created_at', { ascending: false }).range(range.from, range.to);
    if (queryError) Alert.alert('Storefront unavailable', queryError.message);
    else { setListings(data || []); setStoreHasMore((data || []).length === STOREFRONT_PAGE_SIZE); }
    setStoreLoading(false);
  }

  async function loadMoreStoreListings() {
    if (!activeSeller || storeLoadingMore || !storeHasMore) return;
    const nextPage = storePage + 1;
    const range = storefrontPageRange(nextPage);
    setStoreLoadingMore(true);
    const { data, error: queryError } = await supabase.from('listings')
      .select('id,user_id,title,price,brand,category,fitment,condition,photo_path,created_at')
      .eq('user_id', activeSeller.userId).eq('sold', false)
      .order('created_at', { ascending: false }).range(range.from, range.to);
    if (queryError) Alert.alert('More parts unavailable', queryError.message);
    else { setListings(current => mergeStorefrontPages(current, data || [])); setStorePage(nextPage); setStoreHasMore((data || []).length === STOREFRONT_PAGE_SIZE); }
    setStoreLoadingMore(false);
  }

  const visible = filterFollowedSellers(rankSellerDirectory(searchSellers(rows, query, fulfillment).filter(s => s.userId !== session?.user?.id), reviewSummaries, { sort: sellerSort, minReviews: minimumReviews }), followed, followingOnly);
  const storefrontSummary = summarizeStorefrontInventory(listings);
  const availableStoreCategories = storefrontCategories(listings);
  const searchedStoreListings = searchStorefrontListings(discoverStorefrontListings(listings, { category: storeCategory, sort: storeSort }), storeQuery);
  const visibleStoreListings = filterStorefrontByFitment(searchedStoreListings, vehicleFitmentQuery);
  const trustFor = sellerId => sellerTrustLabel(reviewSummaries[sellerId]);
  return <View>
    <Text style={styles.heading}>SELLER STOREFRONTS</Text>
    <Text style={styles.muted}>Discover public shops, browse available parts and follow sellers.</Text>
    <TextInput value={query} onChangeText={setQuery} placeholder="Search shop, specialty or description…" placeholderTextColor="#777" style={styles.input} />
    <View style={styles.filters}>
      {[{value:"all",label:"All shops"},{value:"shipping",label:"Ships"},{value:"pickup",label:"Pickup"}].map(option => <Pressable key={option.value} onPress={() => setFulfillment(option.value)} style={[styles.filter, fulfillment === option.value && styles.filterActive]}><Text style={styles.buttonText}>{option.label}</Text></Pressable>)}
    </View>
    <Pressable onPress={() => setFollowingOnly(value => !value)} style={[styles.secondary, followingOnly && styles.filterActive]} accessibilityRole="button" accessibilityState={{ selected: followingOnly }}>
      <Text style={styles.buttonText}>{followingOnly ? 'Showing followed sellers · Show all' : 'Show followed sellers only'}</Text>
    </Pressable>
    <Text style={styles.meta}>SORT SELLERS</Text>
    <View style={styles.filters}>
      {[{value:'name',label:'Shop name'},{value:'top_rated',label:'Top rated'}].map(option => <Pressable key={option.value} onPress={() => setSellerSort(option.value)} style={[styles.filter, sellerSort === option.value && styles.filterActive]}><Text style={styles.buttonText}>{option.label}</Text></Pressable>)}
    </View>
    <Text style={styles.meta}>REVIEW REQUIREMENT</Text>
    <View style={styles.filters}>
      {[{value:0,label:'Any feedback'},{value:5,label:'5+ reviews'},{value:20,label:'20+ reviews'}].map(option => <Pressable key={option.value} onPress={() => setMinimumReviews(option.value)} style={[styles.filter, minimumReviews === option.value && styles.filterActive]}><Text style={styles.buttonText}>{option.label}</Text></Pressable>)}
    </View>
    <Pressable onPress={refresh} disabled={loading} style={styles.button}><Text style={styles.buttonText}>{loading ? 'Refreshing sellers…' : 'Refresh seller directory'}</Text></Pressable>
    {!!error && <Text style={styles.error}>{error}</Text>}
    {visible.map(seller => <View key={seller.userId} style={styles.card}>
      {!!seller.avatarPath && <Image source={{ uri: supabase.storage.from('seller-avatars').getPublicUrl(seller.avatarPath).data.publicUrl }} accessibilityLabel={seller.displayName + ' shop photo'} style={{ width: 64, height: 64, borderRadius: 32, marginBottom: 10 }} />}
      <Text style={styles.title}>{seller.displayName}</Text>
      <Text style={styles.meta}>{sellerProfileCompleteness(seller).label} · {sellerProfileCompleteness(seller).percent}% complete</Text>
      {!sellerProfileCompleteness(seller).complete && <Text style={styles.meta}>Profile detail to add: {sellerProfileCompleteness(seller).nextStep.label}</Text>}
      {!!seller.specialty && <Text style={styles.accent}>{seller.specialty}</Text>}
      <Text style={styles.meta}>{sellerFollowerCount(followerCounts, seller.userId)} follower(s)</Text>
      {!!trustFor(seller.userId) && <Text style={styles.meta}>{trustFor(seller.userId).sentiment} · {trustFor(seller.userId).confidence} · {trustFor(seller.userId).averageRating.toFixed(2)} / 5 · {trustFor(seller.userId).reviewCount} demo review(s)</Text>}
      {!!ratingDistributions[seller.userId] && <View style={styles.ratingBreakdown} accessibilityLabel="Verified purchase rating distribution">{[5,4,3,2,1].map(stars => { const count = ratingDistributions[seller.userId][stars] || 0; const total = trustFor(seller.userId)?.reviewCount || 0; return <View key={stars} style={styles.ratingRow}><Text style={styles.ratingLabel}>{stars}★</Text><View style={styles.ratingTrack}><View style={[styles.ratingFill,{width:(total ? count / total * 100 : 0) + '%'}]} /></View><Text style={styles.ratingCount}>{count}</Text></View>; })}</View>}
      {!!seller.bio && <Text style={styles.muted}>{seller.bio}</Text>}
      <Text style={styles.meta}>{seller.fulfillmentMethod === 'both' ? 'Shipping & pickup' : seller.fulfillmentMethod === 'pickup' ? 'Local pickup' : 'Ships orders'} · {seller.handlingDays} handling day(s)</Text>
      {!!sellerDispatchEstimate(seller) && <Text style={styles.meta}>{sellerDispatchEstimate(seller).label} · UTC target {sellerDispatchEstimate(seller).dispatchBy}</Text>}
      <Pressable onPress={() => openStore(seller)} style={styles.button}><Text style={styles.buttonText}>View storefront</Text></Pressable>
      <Pressable onPress={() => follow(seller)} style={styles.secondary}><Text style={styles.buttonText}>{followed.includes(seller.userId) ? 'Unfollow seller' : 'Follow seller'}</Text></Pressable>
    </View>)}
    {!loading && !error && visible.length === 0 && <Text style={styles.muted}>No seller profiles match that search.</Text>}
    {!loading && !error && sellerHasMore && <Pressable onPress={loadMoreSellers} disabled={sellerLoadingMore} style={styles.button}><Text style={styles.buttonText}>{sellerLoadingMore ? 'Loading more sellers…' : 'Load more sellers'}</Text></Pressable>}
    {activeSeller && <View style={styles.card}>
      <Text style={styles.title}>{activeSeller.displayName} · STOREFRONT</Text>
      <Text style={styles.meta}>{sellerProfileCompleteness(activeSeller).label} · {sellerProfileCompleteness(activeSeller).percent}% complete</Text>
      <Text style={styles.meta}>{sellerFollowerCount(followerCounts, activeSeller.userId)} follower(s)</Text>
      {!!sellerDispatchEstimate(activeSeller) && <Text style={styles.meta}>{sellerDispatchEstimate(activeSeller).label} · UTC target {sellerDispatchEstimate(activeSeller).dispatchBy}</Text>}
      {!!trustFor(activeSeller.userId) && <Text style={styles.meta}>{trustFor(activeSeller.userId).sentiment} · {trustFor(activeSeller.userId).confidence} · {trustFor(activeSeller.userId).averageRating.toFixed(2)} / 5 ({trustFor(activeSeller.userId).reviewCount} demo reviews)</Text>}
      <Pressable onPress={() => { setActiveSeller(null); setListings([]); }} style={styles.secondary}><Text style={styles.buttonText}>Close storefront</Text></Pressable>
      {storeLoading && <ActivityIndicator color="#d7ff55" />}
      {!storeLoading && <Text style={styles.meta}>{storefrontSummary.activeCount} available part(s) · {storefrontSummary.categories.length ? storefrontSummary.categories.join(' · ') : 'No categories yet'}{storefrontSummary.lowestPrice !== null ? ' · 
      {!storeLoading && listings.length > 0 && <>
        <Text style={styles.meta}>FILTER BY PART CATEGORY</Text>
        <View style={styles.filters}>
          {[{value:'all',label:'All parts'}, ...availableStoreCategories.map(value => ({value,label:value}))].map(option => <Pressable key={option.value} onPress={() => setStoreCategory(option.value)} style={[styles.filter, storeCategory === option.value && styles.filterActive]}><Text style={styles.buttonText}>{option.label}</Text></Pressable>)}
        </View>
        <Text style={styles.meta}>SEARCH THIS STOREFRONT</Text>
        <TextInput
          value={storeQuery}
          onChangeText={setStoreQuery}
          placeholder="Search parts, brand or vehicle fitment…"
          placeholderTextColor="#777"
          accessibilityLabel="Search this seller's available inventory"
          returnKeyType="search"
          style={styles.input}
        />
        <Text style={styles.meta}>FILTER BY VEHICLE FITMENT</Text>
        <TextInput value={vehicleFitmentQuery} onChangeText={setVehicleFitmentQuery} placeholder="e.g. BMW G01 X3 or Honda Civic Si" placeholderTextColor="#777" accessibilityLabel="Filter by seller-declared vehicle fitment" returnKeyType="search" style={styles.input} />
        <Text style={styles.meta}>Matches seller-entered fitment text; verify compatibility before purchase.</Text>
        <Text style={styles.meta}>SORT INVENTORY</Text>
        <View style={styles.filters}>
          {[{value:'newest',label:'Newest'},{value:'price_low',label:'Price: low'},{value:'price_high',label:'Price: high'}].map(option => <Pressable key={option.value} onPress={() => setStoreSort(option.value)} style={[styles.filter, storeSort === option.value && styles.filterActive]}><Text style={styles.buttonText}>{option.label}</Text></Pressable>)}
        </View>
      </>}
      {visibleStoreListings.map(item => {
        const photoUrl = storefrontListingPhotoUrl(supabase, item.photo_path);
        return <View key={item.id} style={styles.listing}>
          {!!photoUrl && <Image source={{ uri: photoUrl }} accessibilityLabel={storefrontListingPhotoLabel(item.title)} resizeMode="cover" style={styles.listingPhoto} />}
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.accent}>{'
      {!storeLoading && listings.length === 0 && <Text style={styles.muted}>No available listings right now.</Text>}
      {!storeLoading && listings.length > 0 && visibleStoreListings.length === 0 && <Text style={styles.muted}>No available parts match these filters.</Text>}
      {!storeLoading && storeHasMore && <Pressable onPress={loadMoreStoreListings} disabled={storeLoadingMore} style={styles.button}><Text style={styles.buttonText}>{storeLoadingMore ? 'Loading more parts…' : 'Load more parts'}</Text></Pressable>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  heading:{color:'#d7ff55',fontSize:16,fontWeight:'900',marginTop:34,marginBottom:8},
  muted:{color:'#aaa',fontSize:13,lineHeight:20,marginTop:8,marginBottom:12},
  input:{borderWidth:1,borderColor:'#393939',backgroundColor:'#1c1c1c',padding:14,color:'#fff',fontSize:15,borderRadius:8,marginBottom:8},
  button:{backgroundColor:'#242424',borderWidth:1,borderColor:'#444',padding:13,borderRadius:8,alignItems:'center',marginTop:8},
  secondary:{backgroundColor:'#30391f',padding:13,borderRadius:8,alignItems:'center',marginTop:8},
  buttonText:{color:'#fff',fontWeight:'800'},
  card:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:12},
  title:{color:'#fff',fontSize:15,fontWeight:'800'},
  accent:{color:'#d7ff55',fontWeight:'800',marginTop:6},
  meta:{color:'#888',fontSize:11,marginTop:8},
  error:{color:'#ff8b8b',marginTop:10},
  listing:{borderTopWidth:1,borderTopColor:'#393939',paddingTop:10,marginTop:10},
  listingPhoto:{width:'100%',height:150,borderRadius:8,backgroundColor:'#242424',marginBottom:9},
  filters:{flexDirection:'row',gap:8,marginBottom:8},
  filter:{flex:1,backgroundColor:'#242424',borderWidth:1,borderColor:'#444',padding:10,borderRadius:8,alignItems:'center'},
  filterActive:{backgroundColor:'#30391f',borderColor:'#d7ff55'},
  ratingBreakdown:{marginTop:9,gap:4},ratingRow:{flexDirection:'row',alignItems:'center',gap:7},ratingLabel:{color:'#aaa',width:22,fontSize:11},ratingTrack:{height:6,flex:1,backgroundColor:'#303030',borderRadius:5,overflow:'hidden'},ratingFill:{height:6,backgroundColor:'#d7ff55',borderRadius:5},ratingCount:{color:'#aaa',width:20,textAlign:'right',fontSize:10}
});
 + Number(item.price || 0).toFixed(2)}</Text>
          {!!item.fitment && <Text style={styles.meta}>{item.fitment}</Text>}
        </View>;
      })}
      {!storeLoading && listings.length === 0 && <Text style={styles.muted}>No available listings right now.</Text>}
      {!storeLoading && listings.length > 0 && visibleStoreListings.length === 0 && <Text style={styles.muted}>No available parts in this category.</Text>}
      {!storeLoading && storeHasMore && <Pressable onPress={loadMoreStoreListings} disabled={storeLoadingMore} style={styles.button}><Text style={styles.buttonText}>{storeLoadingMore ? 'Loading more parts…' : 'Load more parts'}</Text></Pressable>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  heading:{color:'#d7ff55',fontSize:16,fontWeight:'900',marginTop:34,marginBottom:8},
  muted:{color:'#aaa',fontSize:13,lineHeight:20,marginTop:8,marginBottom:12},
  input:{borderWidth:1,borderColor:'#393939',backgroundColor:'#1c1c1c',padding:14,color:'#fff',fontSize:15,borderRadius:8,marginBottom:8},
  button:{backgroundColor:'#242424',borderWidth:1,borderColor:'#444',padding:13,borderRadius:8,alignItems:'center',marginTop:8},
  secondary:{backgroundColor:'#30391f',padding:13,borderRadius:8,alignItems:'center',marginTop:8},
  buttonText:{color:'#fff',fontWeight:'800'},
  card:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:12},
  title:{color:'#fff',fontSize:15,fontWeight:'800'},
  accent:{color:'#d7ff55',fontWeight:'800',marginTop:6},
  meta:{color:'#888',fontSize:11,marginTop:8},
  error:{color:'#ff8b8b',marginTop:10},
  listing:{borderTopWidth:1,borderTopColor:'#393939',paddingTop:10,marginTop:10},
  filters:{flexDirection:'row',gap:8,marginBottom:8},
  filter:{flex:1,backgroundColor:'#242424',borderWidth:1,borderColor:'#444',padding:10,borderRadius:8,alignItems:'center'},
  filterActive:{backgroundColor:'#30391f',borderColor:'#d7ff55'}
});
 + storefrontSummary.lowestPrice.toFixed(2) + '–
      {!storeLoading && listings.length > 0 && <>
        <Text style={styles.meta}>FILTER BY PART CATEGORY</Text>
        <View style={styles.filters}>
          {[{value:'all',label:'All parts'}, ...availableStoreCategories.map(value => ({value,label:value}))].map(option => <Pressable key={option.value} onPress={() => setStoreCategory(option.value)} style={[styles.filter, storeCategory === option.value && styles.filterActive]}><Text style={styles.buttonText}>{option.label}</Text></Pressable>)}
        </View>
        <Text style={styles.meta}>SEARCH THIS STOREFRONT</Text>
        <TextInput
          value={storeQuery}
          onChangeText={setStoreQuery}
          placeholder="Search parts, brand or vehicle fitment…"
          placeholderTextColor="#777"
          accessibilityLabel="Search this seller's available inventory"
          returnKeyType="search"
          style={styles.input}
        />
        <Text style={styles.meta}>SORT INVENTORY</Text>
        <View style={styles.filters}>
          {[{value:'newest',label:'Newest'},{value:'price_low',label:'Price: low'},{value:'price_high',label:'Price: high'}].map(option => <Pressable key={option.value} onPress={() => setStoreSort(option.value)} style={[styles.filter, storeSort === option.value && styles.filterActive]}><Text style={styles.buttonText}>{option.label}</Text></Pressable>)}
        </View>
      </>}
      {visibleStoreListings.map(item => {
        const photoUrl = storefrontListingPhotoUrl(supabase, item.photo_path);
        return <View key={item.id} style={styles.listing}>
          {!!photoUrl && <Image source={{ uri: photoUrl }} accessibilityLabel={storefrontListingPhotoLabel(item.title)} resizeMode="cover" style={styles.listingPhoto} />}
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.accent}>{'
      {!storeLoading && listings.length === 0 && <Text style={styles.muted}>No available listings right now.</Text>}
      {!storeLoading && listings.length > 0 && visibleStoreListings.length === 0 && <Text style={styles.muted}>No available parts in this category.</Text>}
      {!storeLoading && storeHasMore && <Pressable onPress={loadMoreStoreListings} disabled={storeLoadingMore} style={styles.button}><Text style={styles.buttonText}>{storeLoadingMore ? 'Loading more parts…' : 'Load more parts'}</Text></Pressable>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  heading:{color:'#d7ff55',fontSize:16,fontWeight:'900',marginTop:34,marginBottom:8},
  muted:{color:'#aaa',fontSize:13,lineHeight:20,marginTop:8,marginBottom:12},
  input:{borderWidth:1,borderColor:'#393939',backgroundColor:'#1c1c1c',padding:14,color:'#fff',fontSize:15,borderRadius:8,marginBottom:8},
  button:{backgroundColor:'#242424',borderWidth:1,borderColor:'#444',padding:13,borderRadius:8,alignItems:'center',marginTop:8},
  secondary:{backgroundColor:'#30391f',padding:13,borderRadius:8,alignItems:'center',marginTop:8},
  buttonText:{color:'#fff',fontWeight:'800'},
  card:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:12},
  title:{color:'#fff',fontSize:15,fontWeight:'800'},
  accent:{color:'#d7ff55',fontWeight:'800',marginTop:6},
  meta:{color:'#888',fontSize:11,marginTop:8},
  error:{color:'#ff8b8b',marginTop:10},
  listing:{borderTopWidth:1,borderTopColor:'#393939',paddingTop:10,marginTop:10},
  listingPhoto:{width:'100%',height:150,borderRadius:8,backgroundColor:'#242424',marginBottom:9},
  filters:{flexDirection:'row',gap:8,marginBottom:8},
  filter:{flex:1,backgroundColor:'#242424',borderWidth:1,borderColor:'#444',padding:10,borderRadius:8,alignItems:'center'},
  filterActive:{backgroundColor:'#30391f',borderColor:'#d7ff55'},
  ratingBreakdown:{marginTop:9,gap:4},ratingRow:{flexDirection:'row',alignItems:'center',gap:7},ratingLabel:{color:'#aaa',width:22,fontSize:11},ratingTrack:{height:6,flex:1,backgroundColor:'#303030',borderRadius:5,overflow:'hidden'},ratingFill:{height:6,backgroundColor:'#d7ff55',borderRadius:5},ratingCount:{color:'#aaa',width:20,textAlign:'right',fontSize:10}
});
 + Number(item.price || 0).toFixed(2)}</Text>
          {!!item.fitment && <Text style={styles.meta}>{item.fitment}</Text>}
        </View>;
      })}
      {!storeLoading && listings.length === 0 && <Text style={styles.muted}>No available listings right now.</Text>}
      {!storeLoading && listings.length > 0 && visibleStoreListings.length === 0 && <Text style={styles.muted}>No available parts in this category.</Text>}
      {!storeLoading && storeHasMore && <Pressable onPress={loadMoreStoreListings} disabled={storeLoadingMore} style={styles.button}><Text style={styles.buttonText}>{storeLoadingMore ? 'Loading more parts…' : 'Load more parts'}</Text></Pressable>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  heading:{color:'#d7ff55',fontSize:16,fontWeight:'900',marginTop:34,marginBottom:8},
  muted:{color:'#aaa',fontSize:13,lineHeight:20,marginTop:8,marginBottom:12},
  input:{borderWidth:1,borderColor:'#393939',backgroundColor:'#1c1c1c',padding:14,color:'#fff',fontSize:15,borderRadius:8,marginBottom:8},
  button:{backgroundColor:'#242424',borderWidth:1,borderColor:'#444',padding:13,borderRadius:8,alignItems:'center',marginTop:8},
  secondary:{backgroundColor:'#30391f',padding:13,borderRadius:8,alignItems:'center',marginTop:8},
  buttonText:{color:'#fff',fontWeight:'800'},
  card:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:12},
  title:{color:'#fff',fontSize:15,fontWeight:'800'},
  accent:{color:'#d7ff55',fontWeight:'800',marginTop:6},
  meta:{color:'#888',fontSize:11,marginTop:8},
  error:{color:'#ff8b8b',marginTop:10},
  listing:{borderTopWidth:1,borderTopColor:'#393939',paddingTop:10,marginTop:10},
  filters:{flexDirection:'row',gap:8,marginBottom:8},
  filter:{flex:1,backgroundColor:'#242424',borderWidth:1,borderColor:'#444',padding:10,borderRadius:8,alignItems:'center'},
  filterActive:{backgroundColor:'#30391f',borderColor:'#d7ff55'}
});
 + storefrontSummary.highestPrice.toFixed(2) : ''}</Text>}
      {!storeLoading && listings.length > 0 && <Text style={styles.meta}>THIS PAGE · Fitment on {storefrontSummary.fitmentCount}/{storefrontSummary.activeCount} part(s) ({storefrontSummary.fitmentPercent}%) · Photos on {storefrontSummary.photoCount}/{storefrontSummary.activeCount} part(s) ({storefrontSummary.photoPercent}%)</Text>}
      {!storeLoading && storefrontSummary.conditionBreakdown.length > 0 && <Text style={styles.meta}>CONDITION · {storefrontSummary.conditionBreakdown.map(item => item.condition + ' ' + item.count).join(' · ')}</Text>}
      {!storeLoading && listings.length > 0 && <>
        <Text style={styles.meta}>FILTER BY PART CATEGORY</Text>
        <View style={styles.filters}>
          {[{value:'all',label:'All parts'}, ...availableStoreCategories.map(value => ({value,label:value}))].map(option => <Pressable key={option.value} onPress={() => setStoreCategory(option.value)} style={[styles.filter, storeCategory === option.value && styles.filterActive]}><Text style={styles.buttonText}>{option.label}</Text></Pressable>)}
        </View>
        <Text style={styles.meta}>SEARCH THIS STOREFRONT</Text>
        <TextInput
          value={storeQuery}
          onChangeText={setStoreQuery}
          placeholder="Search parts, brand or vehicle fitment…"
          placeholderTextColor="#777"
          accessibilityLabel="Search this seller's available inventory"
          returnKeyType="search"
          style={styles.input}
        />
        <Text style={styles.meta}>SORT INVENTORY</Text>
        <View style={styles.filters}>
          {[{value:'newest',label:'Newest'},{value:'price_low',label:'Price: low'},{value:'price_high',label:'Price: high'}].map(option => <Pressable key={option.value} onPress={() => setStoreSort(option.value)} style={[styles.filter, storeSort === option.value && styles.filterActive]}><Text style={styles.buttonText}>{option.label}</Text></Pressable>)}
        </View>
      </>}
      {visibleStoreListings.map(item => {
        const photoUrl = storefrontListingPhotoUrl(supabase, item.photo_path);
        return <View key={item.id} style={styles.listing}>
          {!!photoUrl && <Image source={{ uri: photoUrl }} accessibilityLabel={storefrontListingPhotoLabel(item.title)} resizeMode="cover" style={styles.listingPhoto} />}
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.accent}>{'
      {!storeLoading && listings.length === 0 && <Text style={styles.muted}>No available listings right now.</Text>}
      {!storeLoading && listings.length > 0 && visibleStoreListings.length === 0 && <Text style={styles.muted}>No available parts in this category.</Text>}
      {!storeLoading && storeHasMore && <Pressable onPress={loadMoreStoreListings} disabled={storeLoadingMore} style={styles.button}><Text style={styles.buttonText}>{storeLoadingMore ? 'Loading more parts…' : 'Load more parts'}</Text></Pressable>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  heading:{color:'#d7ff55',fontSize:16,fontWeight:'900',marginTop:34,marginBottom:8},
  muted:{color:'#aaa',fontSize:13,lineHeight:20,marginTop:8,marginBottom:12},
  input:{borderWidth:1,borderColor:'#393939',backgroundColor:'#1c1c1c',padding:14,color:'#fff',fontSize:15,borderRadius:8,marginBottom:8},
  button:{backgroundColor:'#242424',borderWidth:1,borderColor:'#444',padding:13,borderRadius:8,alignItems:'center',marginTop:8},
  secondary:{backgroundColor:'#30391f',padding:13,borderRadius:8,alignItems:'center',marginTop:8},
  buttonText:{color:'#fff',fontWeight:'800'},
  card:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:12},
  title:{color:'#fff',fontSize:15,fontWeight:'800'},
  accent:{color:'#d7ff55',fontWeight:'800',marginTop:6},
  meta:{color:'#888',fontSize:11,marginTop:8},
  error:{color:'#ff8b8b',marginTop:10},
  listing:{borderTopWidth:1,borderTopColor:'#393939',paddingTop:10,marginTop:10},
  listingPhoto:{width:'100%',height:150,borderRadius:8,backgroundColor:'#242424',marginBottom:9},
  filters:{flexDirection:'row',gap:8,marginBottom:8},
  filter:{flex:1,backgroundColor:'#242424',borderWidth:1,borderColor:'#444',padding:10,borderRadius:8,alignItems:'center'},
  filterActive:{backgroundColor:'#30391f',borderColor:'#d7ff55'},
  ratingBreakdown:{marginTop:9,gap:4},ratingRow:{flexDirection:'row',alignItems:'center',gap:7},ratingLabel:{color:'#aaa',width:22,fontSize:11},ratingTrack:{height:6,flex:1,backgroundColor:'#303030',borderRadius:5,overflow:'hidden'},ratingFill:{height:6,backgroundColor:'#d7ff55',borderRadius:5},ratingCount:{color:'#aaa',width:20,textAlign:'right',fontSize:10}
});
 + Number(item.price || 0).toFixed(2)}</Text>
          {!!item.fitment && <Text style={styles.meta}>{item.fitment}</Text>}
        </View>;
      })}
      {!storeLoading && listings.length === 0 && <Text style={styles.muted}>No available listings right now.</Text>}
      {!storeLoading && listings.length > 0 && visibleStoreListings.length === 0 && <Text style={styles.muted}>No available parts in this category.</Text>}
      {!storeLoading && storeHasMore && <Pressable onPress={loadMoreStoreListings} disabled={storeLoadingMore} style={styles.button}><Text style={styles.buttonText}>{storeLoadingMore ? 'Loading more parts…' : 'Load more parts'}</Text></Pressable>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  heading:{color:'#d7ff55',fontSize:16,fontWeight:'900',marginTop:34,marginBottom:8},
  muted:{color:'#aaa',fontSize:13,lineHeight:20,marginTop:8,marginBottom:12},
  input:{borderWidth:1,borderColor:'#393939',backgroundColor:'#1c1c1c',padding:14,color:'#fff',fontSize:15,borderRadius:8,marginBottom:8},
  button:{backgroundColor:'#242424',borderWidth:1,borderColor:'#444',padding:13,borderRadius:8,alignItems:'center',marginTop:8},
  secondary:{backgroundColor:'#30391f',padding:13,borderRadius:8,alignItems:'center',marginTop:8},
  buttonText:{color:'#fff',fontWeight:'800'},
  card:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:12},
  title:{color:'#fff',fontSize:15,fontWeight:'800'},
  accent:{color:'#d7ff55',fontWeight:'800',marginTop:6},
  meta:{color:'#888',fontSize:11,marginTop:8},
  error:{color:'#ff8b8b',marginTop:10},
  listing:{borderTopWidth:1,borderTopColor:'#393939',paddingTop:10,marginTop:10},
  filters:{flexDirection:'row',gap:8,marginBottom:8},
  filter:{flex:1,backgroundColor:'#242424',borderWidth:1,borderColor:'#444',padding:10,borderRadius:8,alignItems:'center'},
  filterActive:{backgroundColor:'#30391f',borderColor:'#d7ff55'}
});
