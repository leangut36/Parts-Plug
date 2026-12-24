import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Alert,Pressable,Text,View,StyleSheet} from 'react-native';
import {CARRIERS,normalizeShippingPreferences,validateShippingPreferences} from './lib/shipping-preferences';
import {getSellerOnboardingProgress,SELLER_ONBOARDING_LISTING_SELECT} from './lib/seller-onboarding';
import {sellerShippingReadiness} from './lib/seller-shipping-readiness';
import {sellerListingReadiness} from './lib/seller-listing-readiness';
import SellerDispatchDashboard from './SellerDispatchDashboard';
const initial={carrier:'USPS',handlingDays:3,domesticShipping:true,localPickup:false,freight:false};
export default function SellerShippingPreferences({supabase,session}){
 const [value,setValue]=useState(initial);const [loading,setLoading]=useState(true);const [saving,setSaving]=useState(false);
 const [onboarding,setOnboarding]=useState({items:[],completed:0,total:6,percent:0,ready:false});
 const [profileForShipping,setProfileForShipping]=useState({});const [savedShipping,setSavedShipping]=useState(null);
 const [listingReadiness,setListingReadiness]=useState(sellerListingReadiness([]));
 useEffect(()=>{
  let alive=true;
  if(!session?.user?.id){setValue(initial);setLoading(false);setOnboarding(getSellerOnboardingProgress({},[]));setListingReadiness(sellerListingReadiness([]));return;}
  Promise.all([
   supabase.from('seller_shipping_preferences').select('carrier,handling_days,domestic_shipping,local_pickup,freight').eq('user_id',session.user.id).maybeSingle(),
   supabase.from('seller_profiles').select('display_name,bio,specialty,fulfillment_method,handling_days').eq('user_id',session.user.id).maybeSingle(),
   supabase.from('listings').select('id,title,price,sold,photo_path,extra_photos,brand,fitment,condition,description').eq('user_id',session.user.id).eq('sold',false).order('created_at',{ascending:false}).limit(100)
  ]).then(([shipping,profile,listings])=>{
   if(!alive)return;
   if(shipping.error)Alert.alert('Shipping preferences unavailable',shipping.error.message);
   if(profile.error)Alert.alert('Seller setup unavailable',profile.error.message);
   if(listings.error)Alert.alert('Inventory status unavailable',listings.error.message);
   if(shipping.data){setValue(normalizeShippingPreferences(shipping.data));setSavedShipping(shipping.data);}
   setProfileForShipping(profile.data||{});setOnboarding(getSellerOnboardingProgress(profile.data||{},listings.data||[]));
   setListingReadiness(sellerListingReadiness(listings.data||[]));setLoading(false);
  }).catch(error=>{if(alive){Alert.alert('Seller setup unavailable',error.message);setLoading(false);}});
  return()=>{alive=false;};
 },[supabase,session?.user?.id]);
 const toggle=key=>setValue(current=>({...current,[key]:!current[key]}));
 const shippingReadiness=sellerShippingReadiness(profileForShipping,savedShipping);
 async function save(){
  const checked=validateShippingPreferences(value);if(!checked.ok)return Alert.alert('Check shipping preferences',checked.error);setSaving(true);
  try{const {error}=await supabase.from('seller_shipping_preferences').upsert({user_id:session.user.id,...checked.value},{onConflict:'user_id'});if(error)throw error;setSavedShipping(checked.value);Alert.alert('Shipping preferences saved','Your fulfillment options are saved to your seller account.');}
  catch(error){Alert.alert('Could not save preferences',error.message);}finally{setSaving(false);}
 }
 return <View style={styles.card}>
  <Text style={styles.heading}>SELLER SETUP</Text>
  {loading?<ActivityIndicator color="#d7ff55"/>:<>
   <Text style={styles.progress}>{onboarding.completed} of {onboarding.total} steps complete · {onboarding.percent}%</Text>
   <View style={styles.track}><View style={[styles.fill,{width:onboarding.percent+'%'}]}/></View>
   {onboarding.items.map(item=><View key={item.key} style={styles.checkRow}><Text style={[styles.check,item.complete&&styles.done]}>{item.complete?'✓':'○'}</Text><View style={styles.stepContent}><Text style={[styles.step,item.complete&&styles.done]}>{item.label}</Text>{!item.complete&&<Text style={styles.action}>{item.action}</Text>}</View></View>)}
   <Text style={styles.muted}>{onboarding.ready?'Your shop has the essentials in place. Keep your inventory and shipping details current.':'Complete these steps to make your shop easier for buyers to trust and discover.'}</Text>
   <View style={styles.shippingReadiness}><Text style={styles.heading}>BUYER-FACING SHIPPING CHECK</Text><Text style={[styles.readinessStatus,shippingReadiness.ready&&styles.done]}>{shippingReadiness.headline}</Text>{shippingReadiness.issues.map(issue=><View key={issue.key} style={styles.checkRow}><Text style={styles.check}>○</Text><View style={styles.stepContent}><Text style={styles.step}>{issue.label}</Text><Text style={styles.action}>{issue.action}</Text></View></View>)}{shippingReadiness.ready&&<Text style={styles.muted}>Your storefront fulfillment promise matches your saved shipping preferences.</Text>}</View>
   <View style={styles.shippingReadiness}>
    <Text style={styles.heading}>BUYER-READY LISTINGS · {listingReadiness.completenessPercent}%</Text>
    <Text style={styles.muted}>{listingReadiness.readyCount} of {listingReadiness.listingCount} active listings have a description, fitment, condition, brand and photo.</Text>
    <View style={styles.track}><View style={[styles.fill,{width:listingReadiness.completenessPercent+'%'}]}/></View>
    {listingReadiness.nextAction&&<Text style={styles.action}>NEXT: {listingReadiness.nextAction.label} · {listingReadiness.nextAction.affected} listing(s)</Text>}
    {!listingReadiness.listingCount&&<Text style={styles.action}>Publish an active listing to start your buyer-readiness checklist.</Text>}
   </View>
  </>}
  <SellerDispatchDashboard supabase={supabase} session={session}/><View style={styles.divider}/>
  <Text style={styles.heading}>SHIPPING PREFERENCES</Text><Text style={styles.muted}>Set your default carrier, handling time and fulfillment methods.</Text>
  {loading?<ActivityIndicator color="#d7ff55"/>:<>
   <Text style={styles.label}>DEFAULT CARRIER</Text><View style={styles.wrap}>{CARRIERS.map(carrier=><Pressable key={carrier} onPress={()=>setValue(v=>({...v,carrier}))} style={[styles.choice,value.carrier===carrier&&styles.selected]}><Text style={styles.text}>{carrier}</Text></Pressable>)}</View>
   <Text style={styles.label}>HANDLING TIME</Text><View style={styles.wrap}>{[1,2,3,5,7,10,14].map(days=><Pressable key={days} onPress={()=>setValue(v=>({...v,handlingDays:days}))} style={[styles.choice,value.handlingDays===days&&styles.selected]}><Text style={styles.text}>{days}d</Text></Pressable>)}</View>
   <Text style={styles.label}>FULFILLMENT OPTIONS</Text>{[['domesticShipping','Domestic shipping'],['localPickup','Local pickup'],['freight','Freight / oversized']].map(([key,label])=><Pressable key={key} onPress={()=>toggle(key)} style={styles.option}><Text style={styles.text}>{value[key]?'☑':'☐'}  {label}</Text></Pressable>)}
   <Pressable disabled={saving} onPress={save} style={styles.save}><Text style={styles.text}>{saving?'Saving…':'Save shipping preferences'}</Text></Pressable>
  </>}
 </View>;
}
const styles=StyleSheet.create({shippingReadiness:{borderWidth:1,borderColor:'#393939',borderRadius:8,padding:11,marginTop:14},readinessStatus:{color:'#f0b84a',fontSize:12,fontWeight:'800',marginTop:8},card:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:22},heading:{color:'#d7ff55',fontSize:15,fontWeight:'900'},muted:{color:'#aaa',fontSize:12,lineHeight:19,marginVertical:8},progress:{color:'#fff',fontSize:12,fontWeight:'800',marginTop:12},track:{height:7,backgroundColor:'#333',borderRadius:8,overflow:'hidden',marginTop:9},fill:{height:7,backgroundColor:'#d7ff55'},checkRow:{flexDirection:'row',alignItems:'center',paddingVertical:6},check:{color:'#aaa',width:24,fontSize:16},done:{color:'#d7ff55'},stepContent:{flex:1},step:{color:'#ddd',fontSize:12},action:{color:'#999',fontSize:11,lineHeight:16,marginTop:3},divider:{height:1,backgroundColor:'#393939',marginVertical:18},label:{color:'#999',fontSize:10,fontWeight:'900',marginTop:14,marginBottom:8},wrap:{flexDirection:'row',flexWrap:'wrap',gap:7},choice:{borderWidth:1,borderColor:'#444',borderRadius:7,padding:10},selected:{borderColor:'#d7ff55',backgroundColor:'#30391f'},text:{color:'#fff',fontWeight:'700'},option:{paddingVertical:9},save:{marginTop:14,padding:13,backgroundColor:'#30391f',borderRadius:8,alignItems:'center'}});
