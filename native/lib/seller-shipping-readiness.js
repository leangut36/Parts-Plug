'use strict';
const CARRIERS=['UPS','USPS','FedEx','DHL','Other'];
function sellerShippingReadiness(profile,preferences){
 const seller=profile&&typeof profile==='object'?profile:{}; const saved=preferences&&typeof preferences==='object'?preferences:null; const issues=[];
 if(!saved) issues.push({key:'preferences',label:'Save shipping preferences',action:'Choose a carrier, handling time and at least one fulfillment method.'});
 else {
  if(!CARRIERS.includes(saved.carrier)) issues.push({key:'carrier',label:'Choose a supported carrier',action:'Select UPS, USPS, FedEx, DHL or Other.'});
  const days=Number(saved.handling_days??saved.handlingDays); if(!Number.isInteger(days)||days<1||days>14) issues.push({key:'handling',label:'Set a valid handling time',action:'Choose between 1 and 14 handling days.'});
  const ship=saved.domestic_shipping===true||saved.domesticShipping===true; const pickup=saved.local_pickup===true||saved.localPickup===true; const freight=saved.freight===true;
  if(!ship&&!pickup&&!freight) issues.push({key:'method',label:'Enable a fulfillment method',action:'Enable domestic shipping, local pickup or freight.'});
  const mode=seller.fulfillment_method;
  if(mode==='shipping'&&!ship) issues.push({key:'profile-shipping',label:'Align your storefront shipping option',action:'Your profile says you ship orders, but domestic shipping is disabled in preferences.'});
  if(mode==='pickup'&&!pickup) issues.push({key:'profile-pickup',label:'Align your storefront pickup option',action:'Your profile says local pickup, but pickup is disabled in preferences.'});
  if(mode==='both'&&(!ship||!pickup)) issues.push({key:'profile-both',label:'Enable both storefront fulfillment options',action:'Your profile advertises shipping and pickup; enable both in preferences.'});
  const profileDays=Number(seller.handling_days); if(Number.isInteger(profileDays)&&profileDays>=1&&profileDays<=14&&Number.isInteger(days)&&days!==profileDays) issues.push({key:'handling-mismatch',label:'Match your handling-time estimates',action:`Your storefront advertises ${profileDays} days but shipping preferences use ${days} days.`});
 }
 return {ready:issues.length===0,state:issues.length===0?'ready':'needs_attention',completed:issues.length===0?4:Math.max(0,4-issues.length),total:4,issues,nextAction:issues[0]||null,headline:issues.length===0?'Your shipping profile is consistent and ready for buyers.':`${issues.length} shipping setup issue(s) to resolve`};
}
module.exports={sellerShippingReadiness};
