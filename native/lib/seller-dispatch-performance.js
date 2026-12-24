'use strict';
const DAY_MS = 86400000;
function summarizeSellerDispatchPerformance(orders, events, sellerId, now = Date.now(), handlingDays = 3) {
 const empty={sampleSize:0,onTimeCount:0,lateCount:0,onTimeRate:null,averageDispatchHours:null,pendingCount:0,overduePendingCount:0,pendingOrderIds:[]};
 if(!Array.isArray(orders)||!Array.isArray(events)||typeof sellerId!=='string'||!sellerId.trim()||!Number.isFinite(now)) return empty;
 const days=Number.isInteger(Number(handlingDays))&&Number(handlingDays)>=1&&Number(handlingDays)<=14?Number(handlingDays):3;
 const unique=new Map();
 for(const order of orders){if(!order||order.seller_id!==sellerId||order.test_mode!==true||typeof order.id!=='string'||!order.id)continue;const created=Date.parse(order.created_at);if(!Number.isFinite(created)||created>now||['cancelled','refunded'].includes(String(order.status||'').toLowerCase()))continue;if(!unique.has(order.id)||created<unique.get(order.id).created)unique.set(order.id,{created,status:String(order.status||'').toLowerCase()});}
 const durations=[],pending=[];
 for(const [orderId,record] of unique){const dispatches=events.filter(e=>e&&e.order_id===orderId&&['tracking_added','shipped'].includes(String(e.event_type||'').toLowerCase())).map(e=>Date.parse(e.created_at)).filter(t=>Number.isFinite(t)&&t>=record.created&&t<=now).sort((a,b)=>a-b);if(dispatches.length)durations.push(dispatches[0]-record.created);else if(record.status==='paid')pending.push({id:orderId,overdue:now>record.created+days*DAY_MS});}
 const limit=days*DAY_MS,onTimeCount=durations.filter(ms=>ms<=limit).length;
 return {sampleSize:durations.length,onTimeCount,lateCount:durations.length-onTimeCount,onTimeRate:durations.length?Math.round(onTimeCount/durations.length*100):null,averageDispatchHours:durations.length?Math.round(durations.reduce((s,ms)=>s+ms,0)/durations.length/360000)/10:null,pendingCount:pending.length,overduePendingCount:pending.filter(x=>x.overdue).length,pendingOrderIds:pending.sort((a,b)=>Number(b.overdue)-Number(a.overdue)||a.id.localeCompare(b.id)).map(x=>x.id)};
}
module.exports={summarizeSellerDispatchPerformance};
