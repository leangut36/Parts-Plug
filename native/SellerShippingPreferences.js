import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View, StyleSheet } from 'react-native';
import { CARRIERS, normalizeShippingPreferences, validateShippingPreferences } from './lib/shipping-preferences';
const initial = {carrier:'USPS',handlingDays:3,domesticShipping:true,localPickup:false,freight:false};
export default function SellerShippingPreferences({supabase,session}) {
  const [value,setValue]=useState(initial);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  useEffect(()=>{
    let alive=true;
    if(!session?.user?.id){setValue(initial);setLoading(false);return;}
    supabase.from('seller_shipping_preferences').select('carrier,handling_days,domestic_shipping,local_pickup,freight').eq('user_id',session.user.id).maybeSingle()
      .then(({data,error})=>{if(!alive)return;if(error)Alert.alert('Shipping preferences unavailable',error.message);if(data)setValue(normalizeShippingPreferences(data));setLoading(false);});
    return()=>{alive=false;};
  },[supabase,session?.user?.id]);
  const toggle=(key)=>setValue(current=>({...current,[key]:!current[key]}));
  async function save(){
    const checked=validateShippingPreferences(value);
    if(!checked.ok)return Alert.alert('Check shipping preferences',checked.error);
    setSaving(true);
    try{
      const {error}=await supabase.from('seller_shipping_preferences').upsert({user_id:session.user.id,...checked.value},{onConflict:'user_id'});
      if(error)throw error;
      Alert.alert('Shipping preferences saved','Your fulfillment options are saved to your seller account.');
    }catch(error){Alert.alert('Could not save preferences',error.message);}
    finally{setSaving(false);}
  }
  return <View style={styles.card}>
    <Text style={styles.heading}>SHIPPING PREFERENCES</Text>
    <Text style={styles.muted}>Set your default carrier, handling time and fulfillment methods.</Text>
    {loading?<ActivityIndicator color="#d7ff55"/>:<>
      <Text style={styles.label}>DEFAULT CARRIER</Text>
      <View style={styles.wrap}>{CARRIERS.map(carrier=><Pressable key={carrier} onPress={()=>setValue(v=>({...v,carrier}))} style={[styles.choice,value.carrier===carrier&&styles.selected]}><Text style={styles.text}>{carrier}</Text></Pressable>)}</View>
      <Text style={styles.label}>HANDLING TIME</Text>
      <View style={styles.wrap}>{[1,2,3,5,7,10,14].map(days=><Pressable key={days} onPress={()=>setValue(v=>({...v,handlingDays:days}))} style={[styles.choice,value.handlingDays===days&&styles.selected]}><Text style={styles.text}>{days}d</Text></Pressable>)}</View>
      <Text style={styles.label}>FULFILLMENT OPTIONS</Text>
      { [['domesticShipping','Domestic shipping'],['localPickup','Local pickup'],['freight','Freight / oversized']].map(([key,label])=><Pressable key={key} onPress={()=>toggle(key)} style={styles.option}><Text style={styles.text}>{value[key]?'☑':'☐'}  {label}</Text></Pressable>)}
      <Pressable disabled={saving} onPress={save} style={styles.save}><Text style={styles.text}>{saving?'Saving…':'Save shipping preferences'}</Text></Pressable>
    </>}
  </View>;
}
const styles=StyleSheet.create({card:{borderWidth:1,borderColor:'#393939',borderRadius:10,padding:14,marginTop:22},heading:{color:'#d7ff55',fontSize:15,fontWeight:'900'},muted:{color:'#aaa',fontSize:12,lineHeight:19,marginVertical:8},label:{color:'#999',fontSize:10,fontWeight:'900',marginTop:14,marginBottom:8},wrap:{flexDirection:'row',flexWrap:'wrap',gap:7},choice:{borderWidth:1,borderColor:'#444',borderRadius:7,padding:10},selected:{borderColor:'#d7ff55',backgroundColor:'#30391f'},text:{color:'#fff',fontWeight:'700'},option:{paddingVertical:9},save:{marginTop:14,padding:13,backgroundColor:'#30391f',borderRadius:8,alignItems:'center'}});
