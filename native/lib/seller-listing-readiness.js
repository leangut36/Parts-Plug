'use strict';

function sellerListingReadiness(listings) {
  const active = (Array.isArray(listings) ? listings : []).filter(item =>
    item && typeof item === 'object' && !Array.isArray(item) && !item.sold &&
    item.deleted_at == null && item.archived_at == null
  );
  const checks = [
    { key:'description', label:'Add a clear part description', complete:item=>typeof item.description==='string' && item.description.trim().length>=30 },
    { key:'fitment', label:'Specify compatible vehicles or mark universal fit', complete:item=>typeof item.fitment==='string' && item.fitment.trim().length>=2 },
    { key:'condition', label:'Confirm the part condition', complete:item=>typeof item.condition==='string' && item.condition.trim().length>=2 },
    { key:'brand', label:'Add the part brand', complete:item=>typeof item.brand==='string' && item.brand.trim().length>=2 },
    { key:'photo', label:'Upload at least one product photo', complete:item=>(typeof item.photo_path==='string' && item.photo_path.trim().length>0) || (Array.isArray(item.extra_photos) && item.extra_photos.some(photo=>typeof photo==='string'?photo.trim().length>0:photo&&typeof photo.path==='string'&&photo.path.trim().length>0)) }
  ];
  let completed=0;
  const missing=Object.fromEntries(checks.map(check=>[check.key,0]));
  const readyListingIds=[];
  for(const item of active){
    let complete=true;
    for(const check of checks){
      if(check.complete(item)) completed++;
      else { missing[check.key]++; complete=false; }
    }
    if(complete && typeof item.id==='string') readyListingIds.push(item.id);
  }
  const total=active.length*checks.length;
  const recommendations=checks.map(check=>({key:check.key,label:check.label,affected:missing[check.key]}))
    .filter(item=>item.affected>0)
    .sort((a,b)=>b.affected-a.affected || checks.findIndex(c=>c.key===a.key)-checks.findIndex(c=>c.key===b.key));
  return {
    listingCount:active.length, readyCount:readyListingIds.length,
    needsWorkCount:active.length-readyListingIds.length,
    completenessPercent:total?Math.round(completed/total*100):0,
    missing, nextAction:recommendations[0]||null, readyListingIds
  };
}
module.exports={sellerListingReadiness};
