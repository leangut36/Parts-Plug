const MAX_TITLE=80, MAX_DESCRIPTION=4000, MAX_PHOTOS=5, MAX_PRICE=1000000;
const hasUnsafeControls=(value)=>/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/u.test(value);
function clean(value,multiline=false){
  let text=String(value??'').normalize('NFC').replace(/\r\n?/g,'\n');
  if(hasUnsafeControls(text)) return null;
  text=text.replace(/[ \t]+/g,' ');
  if(multiline) text=text.split('\n').map(line=>line.trim()).join('\n').replace(/\n{3,}/g,'\n\n');
  else text=text.replace(/\s+/g,' ');
  return text.trim();
}
function validateListingDraft(draft){
  const title=clean(draft.title), priceText=clean(draft.price), brand=clean(draft.brand), category=clean(draft.category), fitment=clean(draft.fitment), condition=clean(draft.condition), description=clean(draft.description,true);
  if([title,priceText,brand,category,fitment,condition,description].some(value=>value===null))return {ok:false,error:'Remove unsupported invisible control characters from listing details.'};
  if(title.length<1||title.length>MAX_TITLE)return {ok:false,error:'Title must be 1–80 characters.'};
  if(!priceText||!/^(?:\\d+)(?:\\.\\d{1,2})?$/.test(priceText))return {ok:false,error:'Enter a valid price with up to two decimal places.'};
  const price=Number(priceText);
  if(!Number.isFinite(price)||price<=0||price>MAX_PRICE)return {ok:false,error:'Price must be greater than zero and no more than 1,000,000.'};
  if(!brand||brand.length>60)return {ok:false,error:'Brand is required (maximum 60 characters).'};
  if(!category||category.length>60)return {ok:false,error:'Category is required (maximum 60 characters).'};
  if(!condition||condition.length>40)return {ok:false,error:'Condition is required (maximum 40 characters).'};
  if(fitment.length>300)return {ok:false,error:'Fitment must be 300 characters or fewer.'};
  if(description.length>MAX_DESCRIPTION)return {ok:false,error:'Description must be 4,000 characters or fewer.'};
  const photos=Array.isArray(draft.photos)?draft.photos:[];
  if(photos.length>MAX_PHOTOS)return {ok:false,error:'Choose no more than five photos.'};
  return {ok:true,value:{title,price,brand,category,fitment,condition,description,photos}};
}
function listingPhotoPath(userId,listingId,index,extension='jpg'){
  const ext=String(extension).toLowerCase().replace(/[^a-z0-9]/g,'');
  if(!userId||!listingId||!Number.isInteger(index)||index<0||index>=MAX_PHOTOS||!['jpg','jpeg'].includes(ext))throw new Error('Invalid listing photo path.');
  return userId+'/'+listingId+'/'+index+'.jpg';
}
function listingPayload(draft,userId,photoPaths=[]){
  if(!userId)throw new Error('Sign in before creating a listing.');
  if(!Array.isArray(photoPaths)||photoPaths.length>MAX_PHOTOS)throw new Error('Invalid listing photo set.');
  return {user_id:userId,title:draft.title,price:draft.price,brand:draft.brand,category:draft.category,fitment:draft.fitment,condition:draft.condition,description:draft.description,photo_path:photoPaths[0]||null,extra_photos:photoPaths.slice(1)};
}
module.exports={MAX_PHOTOS,validateListingDraft,listingPhotoPath,listingPayload};
