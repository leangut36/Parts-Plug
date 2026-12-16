(function(root){
 'use strict';
 function normalize(value){return String(value??'').toLowerCase().normalize('NFKD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim().replace(/\\s+/g,' ')}
 function tokensContain(haystack,needle){return !!needle&&(' '+haystack+' ').includes(' '+needle+' ')}
 function assess(fitment,car){
  const raw=String(fitment??'').trim(), text=normalize(raw);
  const make=normalize(car?.make),model=normalize(car?.model),year=Number(car?.year);
  if(!raw||!make||!model||!Number.isInteger(year)||year<1900||year>2100)return 'unknown';
  if(!tokensContain(text,make)||!tokensContain(text,model))return 'unknown';
  const rangePattern=/\\b((?:19|20)\\d{2})\\s*[-–—]\\s*((?:19|20)\\d{2})\\b/g;
  const ranges=[...raw.matchAll(rangePattern)].map(m=>[Number(m[1]),Number(m[2])]);
  if(ranges.some(([a,b])=>a>b))return 'unknown';
  const withoutRanges=raw.replace(rangePattern,' ');
  const years=[...withoutRanges.matchAll(/\\b(?:19|20)\\d{2}\\b/g)].map(m=>Number(m[0]));
  if(!ranges.length&&!years.length)return 'unknown';
  const excluded=[];
  const clauses=raw.split(/\\b(?:except|excluding|not for|does not fit|doesn't fit)\\b/i);
  for(const clause of clauses.slice(1)){
   const exRanges=[...clause.matchAll(/\\b((?:19|20)\\d{2})\\s*[-–—]\\s*((?:19|20)\\d{2})\\b/g)].map(m=>[Number(m[1]),Number(m[2])]);
   const exYears=[...clause.replace(/\\b((?:19|20)\\d{2})\\s*[-–—]\\s*((?:19|20)\\d{2})\\b/g,' ').matchAll(/\\b(?:19|20)\\d{2}\\b/g)].map(m=>Number(m[0]));
   excluded.push(...exYears);
   if(exRanges.some(([a,b])=>a<=year&&year<=b))return 'year-mismatch';
  }
  if(excluded.includes(year))return 'year-mismatch';
  const included=ranges.some(([a,b])=>year>=a&&year<=b)||years.includes(year);
  if(!included)return 'year-mismatch';
  // Engine checks are applied only when the seller explicitly labels an engine.
  // Free-form engine mentions elsewhere are not treated as authoritative fitment.
  const engine=normalize(car?.engine);
  const declared=raw.match(/\\bengines?\\s*:\\s*([^;|\\n]+)/i);
  if(declared&&engine){
   const options=declared[1].split(/[,/]|\\bor\\b/i).map(normalize).filter(Boolean);
   if(options.length&&!options.some(option=>tokensContain(option,engine)||tokensContain(engine,option)))return 'engine-mismatch';
  }
  return 'possible';
 }
 root.PartsPlugFitment=Object.freeze({normalize,assess});
})(typeof globalThis!=='undefined'?globalThis:this);
