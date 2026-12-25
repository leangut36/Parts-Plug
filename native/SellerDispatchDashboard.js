import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View, StyleSheet } from 'react-native';
import { sellerDispatchDashboard } from './lib/seller-dispatch-dashboard';
import { summarizeSellerDisputePerformance } from './lib/seller-dispute-performance';
import { summarizeSellerTrackingReuse } from './lib/seller-tracking-reuse';
import { summarizeSellerTrackingCompleteness } from './lib/seller-tracking-completeness';
export default function SellerDispatchDashboard({ supabase, session }) {
 const [summary,setSummary]=useState(null); const [disputePerformance,setDisputePerformance]=useState(null); const [trackingReuse,setTrackingReuse]=useState({count:0,orderIds:[]}); const [trackingCompleteness,setTrackingCompleteness]=useState({count:0,orderIds:[]}); const [loading,setLoading]=useState(false); const [error,setError]=useState('');
 const refresh=useCallback(async()=>{
  const sellerId=session?.user?.id; if(!sellerId){setSummary(null);setDisputePerformance(null);setTrackingReuse({count:0,orderIds:[]});setTrackingCompleteness({count:0,orderIds:[]});return;}
  setLoading(true);setError('');
  try{
   const [ordersResult,prefsResult]=await Promise.all([
    supabase.from('marketplace_orders').select('id,seller_id,status,test_mode,created_at,carrier,tracking_number,promised_handling_days').eq('seller_id',sellerId).eq('test_mode',true).in('status',['paid','shipped','delivered']).order('created_at',{ascending:false}).limit(100),
    supabase.from('seller_shipping_preferences').select('handling_days').eq('user_id',sellerId).maybeSingle()
   ]);
   if(ordersResult.error)throw ordersResult.error;if(prefsResult.error)throw prefsResult.error;
   const orders=ordersResult.data||[];const ids=orders.map(o=>o.id).filter(Boolean);let events=[];let disputes=[];
   if(ids.length){const result=await supabase.from('marketplace_order_events').select('order_id,event_type,created_at,carrier,tracking_number').in('order_id',ids).in('event_type',['tracking_added','tracking_updated','status_changed']);if(result.error)throw result.error;events=result.data||[];const disputeResult=await supabase.from('test_order_disputes').select('order_id,status,created_at,seller_responded_at').in('order_id',ids);if(disputeResult.error)throw disputeResult.error;disputes=disputeResult.data||[];}
   setDisputePerformance(summarizeSellerDisputePerformance(disputes,ids,Date.now()));
   setTrackingReuse(summarizeSellerTrackingReuse(orders,events,sellerId,Date.now()));
   setTrackingCompleteness(summarizeSellerTrackingCompleteness(orders,events,sellerId,Date.now()));
   setSummary(sellerDispatchDashboard(orders,events,sellerId,Date.now(),prefsResult.data?.handling_days||3));
  }catch(e){setError(e.message||'Dispatch dashboard could not load.');}finally{setLoading(false);}
 },[supabase,session?.user?.id]);
 useEffect(()=>{refresh();},[refresh]);
 return <View style={styles.card}>
  <View style={styles.header}><Text style={styles.heading}>DISPATCH DASHBOARD</Text><Pressable onPress={refresh} disabled={loading}><Text style={styles.refresh}>{loading?'Refreshing…':'Refresh'}</Text></Pressable></View>
  {loading&&!summary?<ActivityIndicator color="#d7ff55"/>:summary?<>
   <Text style={styles.headline}>{summary.headline}</Text>
   <View style={styles.metrics}>
    <View style={styles.metric}><Text style={styles.number}>{summary.attentionCount}</Text><Text style={styles.caption}>Overdue</Text></View>
    <View style={styles.metric}><Text style={styles.number}>{summary.dueSoonOrderIds.length}</Text><Text style={styles.caption}>Due within 24h</Text></View>
    <View style={styles.metric}><Text style={styles.number}>{summary.onTrackCount}</Text><Text style={styles.caption}>On track</Text></View>
   </View>
   <Text style={styles.subheading}>DISPATCH PERFORMANCE · TEST ORDERS</Text>
   {summary.hasSample?<Text style={styles.copy}>{summary.performance.onTimeRate}% dispatched within target across {summary.performance.sampleSize} sample(s) · {summary.performance.averageDispatchHours}h average</Text>:<Text style={styles.copy}>Performance appears after a tracking event is recorded for a test order.</Text>}
   {summary.orderIds.slice(0,5).map(id=>{const item=summary.items.find(entry=>entry.id===id);return <View key={id} style={styles.orderRow}><View style={{flex:1}}><Text style={styles.orderId}>Order {id.slice(0,8)}</Text><Text style={styles.copy}>{item?.handlingDays} day promise · dispatch by {item?.dueAt?new Date(item.dueAt).toLocaleString():'unavailable'}</Text></View><Text style={styles.orderState}>{summary.overdueOrderIds.includes(id)?'OVERDUE':summary.dueSoonOrderIds.includes(id)?'DUE SOON':'ON TRACK'}</Text></View>;})}
   <Text style={styles.subheading}>BUYER PROTECTION · DISPUTE RESPONSES</Text>
   {disputePerformance?.hasSample?<><View style={styles.metrics}><View style={styles.metric}><Text style={styles.number}>{disputePerformance.responseRate}%</Text><Text style={styles.caption}>Response rate</Text></View><View style={styles.metric}><Text style={styles.number}>{disputePerformance.averageResponseHours ?? '—'}h</Text><Text style={styles.caption}>Average response</Text></View><View style={styles.metric}><Text style={styles.number}>{disputePerformance.awaitingCount}</Text><Text style={styles.caption}>Awaiting reply</Text></View></View><Text style={styles.copy}>{disputePerformance.respondedCount} responded · {disputePerformance.closedCount} closed cases. Based on recorded seller response timestamps.</Text></>:<Text style={styles.copy}>Dispute response insights appear when test orders have an open case or a recorded seller response.</Text>}
   <Text style={styles.subheading}>TRACKING INTEGRITY · ACTIVE TEST SHIPMENTS</Text>
   {trackingReuse.count>0?<><Text style={styles.copy}>{trackingReuse.count} active order(s) share a carrier tracking number. Review these records before relying on their shipment history.</Text>{trackingReuse.orderIds.slice(0,5).map(id=><View key={id} style={styles.orderRow}><Text style={styles.orderId}>Order {id.slice(0,8)}</Text><Text style={styles.orderState}>REUSED TRACKING</Text></View>)}</>:<Text style={styles.copy}>No reused tracking numbers detected across active test shipments.</Text>}
   <Text style={styles.subheading}>TRACKING COMPLETENESS · SHIPPED TEST ORDERS</Text>
   {trackingCompleteness.count>0?<><Text style={styles.copy}>{trackingCompleteness.count} shipped order(s) are missing a carrier or tracking number. Add or correct tracking so buyers can follow their parcel.</Text>{trackingCompleteness.orderIds.slice(0,5).map(id=><View key={id} style={styles.orderRow}><Text style={styles.orderId}>Order {id.slice(0,8)}</Text><Text style={styles.orderState}>TRACKING MISSING</Text></View>)}</>:<Text style={styles.copy}>All shipped test orders have a carrier and tracking number recorded.</Text>}
   <Text style={styles.note}>Dispatch and dispute metrics use test-mode orders only. Carrier scans are not independently verified.</Text>
  </>:<Text style={styles.copy}>No dispatch data available.</Text>}
  {!!error&&<Text style={styles.error}>{error}</Text>}
 </View>;
}
const styles=StyleSheet.create({card:{borderWidth:1,borderColor:'#393939',borderRadius:8,padding:11,marginTop:14},header:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},heading:{color:'#d7ff55',fontSize:12,fontWeight:'900'},refresh:{color:'#d7ff55',fontSize:11,fontWeight:'800'},headline:{color:'#eee',fontSize:12,fontWeight:'700',marginTop:10},metrics:{flexDirection:'row',gap:8,marginTop:10},metric:{flex:1,backgroundColor:'#252525',borderRadius:7,padding:9},number:{color:'#fff',fontSize:20,fontWeight:'900'},caption:{color:'#aaa',fontSize:10,marginTop:3},subheading:{color:'#aaa',fontSize:9,fontWeight:'900',marginTop:14},copy:{color:'#bbb',fontSize:11,lineHeight:17,marginTop:6},orderRow:{flexDirection:'row',justifyContent:'space-between',paddingVertical:7,borderTopWidth:1,borderTopColor:'#333'},orderId:{color:'#ddd',fontSize:11},orderState:{color:'#d7ff55',fontSize:9,fontWeight:'900'},note:{color:'#888',fontSize:9,lineHeight:14,marginTop:9},error:{color:'#f0a0a0',fontSize:11,marginTop:8}});
