(function(root){
 'use strict';
 function normalize(value){return String(value??'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ')}
 function tokensContain(haystack,needle){return !!needle&&(' '+haystack+' ').includes(' '+needle+' ')}
 function assess(fitment,car){
  const raw=String(fitment??'').trim(), text=normalize(raw);
  const make=normalize(car?.make),model=normalize(car?.model),year=Number(car?.year);
  if(!raw||!make||!model||!Number.isInteger(year)||year<1900||year>2100)return 'unknown';
  if(!tokensContain(text,make)||!tokensContain(text,model))return 'unknown';
  // Never infer compatibility from a different vehicle's year range.
  const vehicleClauses=raw.split(/[;|\n]/).filter(s=>s.trim());
  if(vehicleClauses.length>1){
   const relevant=vehicleClauses.filter(s=>tokensContain(normalize(s),make)&&tokensContain(normalize(s),model));
   if(relevant.length!==1)return 'unknown';
   if(vehicleClauses.some(s=>/\b(?:except|excluding|not for|does not fit|doesn't fit)\b/i.test(s)))return 'unknown';
   return assess(relevant[0],car);
  }
  // Explicit trim and drivetrain requirements must be confirmed.
  for(const [field,pattern] of [['trim',/\btrim\s*:\s*([^;|\n]+)/i],['drivetrain',/\bdrivetrain\s*:\s*([^;|\n]+)/i]]){
   const requirement=raw.match(pattern);
   if(requirement){
    const actual=normalize(car?.[field]);
    if(!actual)return 'unknown';
    const options=requirement[1].split(/[,/]/).map(normalize);
    if(!options.includes(actual))return 'unknown';
   }
  }
  const rangePattern=/\b((?:19|20)\d{2})\s*[-–—]\s*((?:19|20)\d{2})\b/g;
  const ranges=[...raw.matchAll(rangePattern)].map(m=>[Number(m[1]),Number(m[2])]);
  if(ranges.some(([a,b])=>a>b))return 'unknown';
  const withoutRanges=raw.replace(rangePattern,' ');
  const years=[...withoutRanges.matchAll(/\b(?:19|20)\d{2}\b/g)].map(m=>Number(m[0]));
  if(!ranges.length&&!years.length)return 'unknown';
  const excluded=[];
  const clauses=raw.split(/\b(?:except|excluding|not for|does not fit|doesn't fit)\b/i);
  for(const clause of clauses.slice(1)){
   const exRanges=[...clause.matchAll(/\b((?:19|20)\d{2})\s*[-–—]\s*((?:19|20)\d{2})\b/g)].map(m=>[Number(m[1]),Number(m[2])]);
   const exYears=[...clause.replace(/\b((?:19|20)\d{2})\s*[-–—]\s*((?:19|20)\d{2})\b/g,' ').matchAll(/\b(?:19|20)\d{2}\b/g)].map(m=>Number(m[0]));
   excluded.push(...exYears);
   if(exRanges.some(([a,b])=>a<=year&&year<=b))return 'year-mismatch';
  }
  if(excluded.includes(year))return 'year-mismatch';
  const positive=clauses[0];
  const positiveRanges=[...positive.matchAll(rangePattern)].map(m=>[Number(m[1]),Number(m[2])]);
  const positiveYears=[...positive.replace(rangePattern,' ').matchAll(/\b(?:19|20)\d{2}\b/g)].map(m=>Number(m[0]));
  if(!positiveRanges.length&&!positiveYears.length)return 'unknown';
  if(clauses.slice(1).some(c=>! /\b(?:19|20)\d{2}\b/.test(c)))return 'unknown';
  const included=positiveRanges.some(([a,b])=>year>=a&&year<=b)||positiveYears.includes(year);
  if(!included)return 'year-mismatch';
  const engine=normalize(car?.engine);
  const declared=raw.match(/\bengines?\s*:\s*([^;|\n]+)/i);
  if(declared&&!engine)return 'unknown';
  if(declared&&engine){
   const options=declared[1].split(/[,/]| \bor\b/i).map(normalize).filter(Boolean);
   if(options.length&&!options.some(option=>option===engine))return 'engine-mismatch';
  }
  return 'possible';
 }
 root.PartsPlugFitment=Object.freeze({normalize,assess});
})(typeof globalThis!=='undefined'?globalThis:this);
