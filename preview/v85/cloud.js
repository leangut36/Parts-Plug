(()=>{if(!window.supabase){$('cloudStatus').textContent='Online service unavailable. Reconnect and reload.';return;}const db=window.supabase.createClient('https://wkuspxvqstwiyiibbaum.supabase.co','sb_publishable_bMehMV_qWs599167jMaO0A_vtQEPRIK');let user=null,ready=false,epoch=0;const status=$('cloudStatus');const fail=e=>{status.textContent=e.message||String(e)};const requireUser=()=>{if(!ready||!user){$('accountDialog').showModal();return false}return true};const unwrap=({data,error})=>{if(error)throw error;return data};async function upload(bucket,file,uid){if(!file?.size)return null;const data=await compress(file);const blob=await (await fetch(data)).blob();const path=uid+'/'+crypto.randomUUID()+'.jpg';unwrap(await db.storage.from(bucket).upload(path,blob,{contentType:'image/jpeg'}));return path}const inventoryDemo=new URLSearchParams(location.search).get('demo')==='1';const samples=inventoryDemo?Array.from({length:12},(_,i)=>{const types=[['B58 performance downpipe','BMW','Exhaust','340i / 440i / X3 M40i',220],['19-inch M Sport wheels','BMW','Wheels','BMW · verify bolt pattern',650],['Civic cold air intake','Honda','Engine','Civic 1.5T',150],['GR86 lowering springs','Toyota','Suspension','GR86 / BRZ',180]];const t=types[i%4];return {id:'demo-'+i,title:t[0],brand:t[1],category:t[2],fitment:t[3],price:t[4]+Math.floor(i/4)*15,condition:['Used - good','Like new','New'][Math.floor(i/4)],demo:true,description:'Demo listing — not available for real purchase.',photo:''}}):[];if(inventoryDemo){const banner=document.createElement('p');banner.textContent='DEMO MODE · Sample parts only · No real purchases';banner.style.cssText='padding:10px;text-align:center;background:#125dff;color:white;font-size:13px';document.querySelector('main').before(banner)}let demoOffset=0,realDone=false;let generation=0,busy=false,more=true,offset=0,timer,cache=new Map();const sentinel=document.createElement('button');sentinel.textContent='Load more';sentinel.style.cssText='display:block;margin:20px auto';$('grid').after(sentinel);const baseRender=render;render=()=>{const q=$('search').value;const car=activeCar;const cat=$('category').value;try{$('search').value='';$('category').value='';activeCar=null;baseRender()}finally{$('search').value=q;$('category').value=cat;activeCar=car}};function criteria(){return {q:$('search').value.trim().slice(0,100),brand:$('brand').value,model:$('modelFilter')?.value.trim()||'',category:$('category').value,mode,car:activeCar?.id||'',ids:mode==='saved'?saved:[]}}async function page(reset=false){if(reset){generation++;offset=0;demoOffset=0;realDone=false;more=true;busy=false;parts=[];render()}if(busy||!more||$('market').hidden)return;const g=generation,c=criteria(),key=JSON.stringify([c,offset]);busy=true;sentinel.disabled=true;sentinel.textContent='Loading…';try{let rows,hit=cache.get(key);if(inventoryDemo||realDone)rows=[];else if(hit&&Date.now()-hit.time<30000)rows=hit.rows;else{let q=db.from('listings').select('id,user_id,title,price,brand,category,fitment,condition,photo_path,created_at,sold,original_price').order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+19);if(c.q)q=q.textSearch('search_terms',c.q,{config:'simple',type:'plain'});if(c.brand)q=q.eq('brand',c.brand);if(c.model)q=q.ilike('fitment','%'+c.model.replace(/[%_]/g,'')+'%');if(c.category)q=c.category.includes(':')?q.eq('category',c.category):q.or('category.eq.'+c.category+',category.like.'+c.category+':*');if(activeCar)q=q.eq('brand',activeCar.make);if(c.mode==='saved'){if(!c.ids.length){rows=[]}else q=q.in('id',c.ids)}if(!rows)rows=unwrap(await q);if(cache.size>=40)cache.delete(cache.keys().next().value);cache.set(key,{rows,time:Date.now()})}if(g!==generation)return;offset+=rows.length;realDone=rows.length<20;const mapped=rows.filter(p=>!activeCar||matchesCar(p,activeCar)).map(p=>({...p,photo:p.photo_path?db.storage.from('listing-photos').getPublicUrl(p.photo_path).data.publicUrl:''}));const eligible=c.mode==="saved"?[]:samples.filter(p=>(!c.model||[p.title,p.fitment].join(' ').toLowerCase().includes(c.model.toLowerCase()))&&(!c.brand||p.brand===c.brand)&&(!c.category||p.category===c.category||p.category.startsWith(c.category+':'))&&(!activeCar||matchesCar(p,activeCar))&&c.q.toLowerCase().split(/\s+/).every(w=>[p.title,p.brand,p.category,p.fitment].join(" ").toLowerCase().includes(w)));const extra=realDone?eligible.slice(demoOffset,demoOffset+20-mapped.length):[];demoOffset+=extra.length;more=!realDone||demoOffset<eligible.length;parts=[...parts,...mapped.filter(p=>!parts.some(x=>x.id===p.id)),...extra];render()}catch(e){if(g===generation){fail(e);return false}}finally{if(g===generation){busy=false;sentinel.disabled=false;sentinel.hidden=!more;sentinel.textContent='Load more'}}return true}sentinel.onclick=()=>page().catch(()=>{});if('IntersectionObserver'in window)new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&!$('market').hidden)page()},{rootMargin:'300px'}).observe(sentinel);for(const id of ['search','brand','category'])$(id).addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>page(true),300)});for(const name of ['marketMode','shopCar','clearFit']){const old=window[name];window[name]=(...args)=>{old(...args);page(true)}};async function refresh(){const token=++epoch,uid=user?.id;generation++;busy=false;ready=false;cars=[];saved=[];activeCar=null;parts=[];render();renderCars();try{cache.clear();const gs=uid?unwrap(await db.from('garage').select('*').eq('user_id',uid)):[];const fs=uid?unwrap(await db.from('favorites').select('listing_id').eq('user_id',uid)):[];const vehicles=await Promise.all(gs.map(async c=>{let photo='';if(c.photo_path){const r=await db.storage.from('garage-photos').createSignedUrl(c.photo_path,3600);photo=r.data?.signedUrl||''}return {...c,photo}}));if(token!==epoch)return;cars=vehicles;saved=fs.map(f=>f.listing_id);ready=true;status.textContent=uid?'Signed in · Online marketplace':'Browse online · Sign in to sell or save';render();renderCars();await page(true)}catch(e){if(token===epoch)fail(e)}}function authState(session){user=session?.user||null;$('accountButton').querySelector('span').textContent=user?'Sign out':'Sign in / Register';refresh()}db.auth.onAuthStateChange((event,session)=>{setTimeout(()=>authState(session),0)});async function clearDevicePush(){if(!navigator.serviceWorker||!user)return;const reg=await navigator.serviceWorker.getRegistration();const sub=await reg?.pushManager?.getSubscription();if(!sub)return;try{unwrap(await db.from('push_subscriptions').delete().eq('user_id',user.id).eq('endpoint',sub.endpoint))}finally{await sub.unsubscribe()}}$('accountButton').onclick=async()=>{if(user){try{try{await clearDevicePush()}catch(e){console.warn('Push cleanup failed during sign-out',e)}unwrap(await db.auth.signOut())}catch(e){fail(e)}}else $('accountDialog').showModal()};let authBusy=false;const returnURL=location.origin+location.pathname;for(const provider of ['google','apple','facebook']){$(provider+'Login').onclick=async()=>{if(authBusy)return;authBusy=true;try{const r=await db.auth.signInWithOAuth({provider,options:{redirectTo:returnURL,skipBrowserRedirect:true}});if(r.error)throw r.error;if(!r.data?.url)throw Error('Provider unavailable');location.assign(r.data.url)}catch(e){$('accountMessage').textContent='Unable to start '+provider+' sign-in. Try email or contact support.';authBusy=false}}}$('resetPassword').onclick=async()=>{if(authBusy)return;const email=$('accountForm').elements.email.value.trim();if(!email||!$('accountForm').elements.email.checkValidity()){$('accountMessage').textContent='Enter your email first.';return}authBusy=true;try{await db.auth.resetPasswordForEmail(email,{redirectTo:returnURL});$('accountMessage').textContent='If an account exists, check your email for recovery instructions.'}finally{authBusy=false}};db.auth.onAuthStateChange((event)=>{if(event==='PASSWORD_RECOVERY')setTimeout(()=>{$('recoveryDialog').showModal()},0)});$('recoveryForm').onsubmit=async e=>{e.preventDefault();const pw=e.target.elements.password.value;try{unwrap(await db.auth.updateUser({password:pw}));e.target.reset();$('recoveryDialog').close();await db.auth.signOut();alert('Password updated. Sign in again.')}catch(err){$('recoveryMessage').textContent=err.message}};$('accountForm').onsubmit=async e=>{e.preventDefault();const form=e.target;const f=new FormData(form);const credentials={email:String(f.get('email')||'').trim(),password:String(f.get('password')||'')};const button=e.submitter||form.querySelector('[value="login"]');const message=$('accountMessage');const register=button.value==='register';if(authBusy)return;if(register&&credentials.password.length<12){message.textContent='Use at least 12 characters for a new password.';return}authBusy=true;button.disabled=true;message.textContent=register?'Creating account…':'Signing in…';try{const r=register?unwrap(await db.auth.signUp({...credentials,options:{emailRedirectTo:location.origin+location.pathname}})):unwrap(await db.auth.signInWithPassword(credentials));if(r.session){authState(r.session);form.reset();$('accountDialog').close()}else message.textContent='Check your inbox and spam folder for a confirmation email, then return and sign in.'}catch(err){message.textContent=err.message||'Unable to connect. Please try again.'}finally{button.disabled=false;authBusy=false}};
const oldPhoto=photo;photo=p=>p.demo?oldPhoto({...p,id:String(Number(p.id.split('-')[1])%4+1)}):p.photo&&p.photo.startsWith('https://wkuspxvqstwiyiibbaum.supabase.co/storage/v1/object/public/listing-photos/')?'<img loading="lazy" decoding="async" src="'+esc(p.photo)+'" alt="'+esc(p.title)+'">':oldPhoto(p);
renderCars=()=>{$('cars').innerHTML=cars.map(c=>'<article class="garage-card">'+(c.photo?'<img src="'+esc(c.photo)+'" alt="'+esc(carName(c))+'">':'')+'<h3>'+esc(carName(c))+'</h3><p>'+esc(c.engine||'Engine not specified')+'</p><div class="garage-actions"><button class="primary" onclick="shopCar(\''+c.id+'\')">Shop parts</button><button onclick="editCar(\''+c.id+'\')">Edit</button><button onclick="deleteCar(\''+c.id+'\')">Remove</button></div></article>').join('')||'<p>Your garage is empty.</p>'};
const oldEdit=editCar;editCar=id=>{if(requireUser())oldEdit(id)};const oldOpen=openGarage;openGarage=()=>{if(requireUser())oldOpen()};const oldView=view;view=async id=>{const item=parts.find(x=>x.id===id);if(!item)return;try{if(item.description===undefined){const row=unwrap(await db.from('listings').select('description').eq('id',id).single());item.description=row.description||''}}catch(e){fail(e);return}oldView(id);const p=parts.find(x=>x.id===id);const body=$('detailBody');const note=body.querySelector('.muted');if(note)note.textContent=p.demo?'Demo listing — not for sale':'Public marketplace listing';const del=body.querySelector('button');if(del&&p.user_id!==user?.id)del.remove()};
favorite=async id=>{if(id.startsWith('demo-')){alert('Sample listing — not available to save or purchase.');return}if(!requireUser())return;try{if(saved.includes(id))unwrap(await db.from('favorites').delete().eq('user_id',user.id).eq('listing_id',id));else unwrap(await db.from('favorites').insert({user_id:user.id,listing_id:id}));await refresh()}catch(e){fail(e)}};
removePart=async id=>{if(!requireUser()||!confirm('Delete this listing?'))return;try{const p=parts.find(x=>x.id===id);unwrap(await db.from('listings').delete().eq('id',id).eq('user_id',user.id));if(p?.photo_path)await db.storage.from('listing-photos').remove([p.photo_path]);detail.close();await refresh()}catch(e){fail(e)}};
deleteCar=async id=>{if(!requireUser()||!confirm('Remove this vehicle?'))return;try{const c=cars.find(x=>x.id===id);unwrap(await db.from('garage').delete().eq('id',id).eq('user_id',user.id));if(c?.photo_path)await db.storage.from('garage-photos').remove([c.photo_path]);await refresh()}catch(e){fail(e)}};
async function save(e,bucket,table,fields,old){e.preventDefault();if(!requireUser())return;const uid=user.id,f=new FormData(e.target),button=e.target.querySelector('button.primary:last-of-type')||e.submitter;const submit=e.target.querySelector('button:not([type])');if(submit)submit.disabled=true;if(e.target.dataset.saving)return;e.target.dataset.saving='1';let path=null,committed=false,extra=[];try{path=await upload(bucket,f.get('photo'),uid);if(table==='listings'){const files=f.getAll('extraPhotos').filter(x=>x.size);if(files.length>5)throw Error('Choose up to five additional photos');for(const file of files)extra.push(await upload(bucket,file,uid));}const row=Object.fromEntries(fields.map(k=>[k,String(f.get(k)||'').trim()]));row.user_id=uid;if(path||old?.photo_path)row.photo_path=path||old.photo_path;if(table==='garage')row.year=Number(row.year);else {row.price=Number(row.price);row.extra_photos=extra;}if(old)unwrap(await db.from(table).update(row).eq('id',old.id).eq('user_id',uid).select('id').single());else unwrap(await db.from(table).insert(row));committed=true;if(path&&old?.photo_path)await db.storage.from(bucket).remove([old.photo_path]);e.target.reset();e.target.closest('dialog').close();await refresh()}catch(err){if(!committed&&(path||extra.length))await db.storage.from(bucket).remove([path,...extra].filter(Boolean));alert(err.message)}finally{delete e.target.dataset.saving;if(submit)submit.disabled=false}}
const listingForm = $('listing');
const listingFields = ['title', 'price', 'brand', 'category', 'fitment', 'condition', 'description'];
const listingSubmit = listingForm.querySelector('button.primary');
const listingHeading = listingForm.querySelector('h2');
const listingPhotos = listingForm.querySelector('[name=photo]').closest('label');
let listingEdit = null;

function openListingForm(listing = null) {
  listingEdit = listing;
  listingForm.reset();
  listingHeading.textContent = listing ? 'Edit listing' : 'Sell a part';
  listingSubmit.textContent = listing ? 'Save changes' : 'Publish listing';
  listingPhotos.hidden = Boolean(listing);
  const price = listingForm.elements.namedItem('price');
  price.disabled = Boolean(listing?.original_price);
  price.title = price.disabled ? 'Use the sale controls to change the active sale price.' : '';
  if (listing) {
    for (const field of listingFields) {
      const input = listingForm.elements.namedItem(field);
      const value = String(listing[field] ?? '');
      if (input.tagName === 'SELECT' && !Array.from(input.options).some(option => option.value === value)) {
        const option = new Option(value, value);
        option.dataset.legacy = 'true';
        input.add(option);
      }
      input.value = value;
    }
  }
  sell.showModal();
}

sell.addEventListener('close', () => {
  listingEdit = null;
  listingForm.querySelectorAll('option[data-legacy]').forEach(option => option.remove());
});

listingForm.onsubmit = async event => {
  const listing = listingEdit;
  if (!listing) return save(event, 'listing-photos', 'listings', listingFields);
  event.preventDefault();
  if (listingSubmit.disabled || user?.id !== listing.user_id) return;
  const values = new FormData(listingForm);
  const changes = Object.fromEntries(listingFields.filter(field => values.has(field))
    .map(field => [field, String(values.get(field)).trim()]));
  if ('price' in changes) changes.price = Number(changes.price);
  listingSubmit.disabled = true;
  try {
    let update = db.from('listings').update(changes).eq('id', listing.id)
      .eq('user_id', listing.user_id).eq('sold', false);
    if ('price' in changes) update = update.is('original_price', null).eq('price', listing.price);
    const updated = unwrap(await update.select('id').maybeSingle());
    if (!updated) throw Error('This listing changed. Reopen it before editing.');
    Object.assign(listing, changes);
    if (listingEdit === listing) sell.close();
    await refresh();
    if (!product.hidden && user?.id === listing.user_id &&
        product.querySelector('[data-edit-listing]')?.dataset.editListing === listing.id) {
      await view(listing.id);
    }
  } catch (error) {
    alert(error.message);
  } finally {
    listingSubmit.disabled = false;
  }
};
$('carForm').onsubmit=e=>save(e,'garage-photos','garage',['year','make','model','trim','engine'],cars.find(c=>c.id===editing));
document.querySelectorAll('button[onclick="sell.showModal()"]').forEach(button => {
  button.onclick = () => { if (requireUser()) openListingForm(); };
});
const get=k=>{try{const rows=JSON.parse(localStorage.getItem(inventoryDemo?k+'-demo':k)||'[]');return Array.isArray(rows)?rows.filter(p=>inventoryDemo?true:!p.demo&&!/^demo-|^[1-4]$/.test(String(p.id))):[]}catch{return []}};
const put=(k,v)=>localStorage.setItem(inventoryDemo?k+'-demo':k,JSON.stringify(v));
const panel=document.createElement('section'),heading=document.createElement('h2'),content=document.createElement('div');
function btn(parent,label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=async()=>{try{await fn()}catch(e){alert(e.message)}};parent.append(b);return b}
function line(parent,t){const p=document.createElement('p');p.textContent=t;parent.append(p)}
panel.id='marketPage';panel.hidden=true;panel.close=()=>{panel.hidden=true;$('market').hidden=false};btn(panel,'← Back to marketplace',()=>panel.close());panel.append(heading,content);document.querySelector('main').append(panel);
function show(t){document.getElementById('productPage')?.setAttribute('hidden','');heading.textContent=t;content.replaceChildren();$('market').hidden=true;$('garagePanel').hidden=true;panel.hidden=false;window.scrollTo(0,0)}
function snap(p){return {id:p.id,title:p.title,price:p.price,demo:!!p.demo,category:p.category,brand:p.brand,fitment:p.fitment}}
function list(k,t,rows=get(k)){show(t);const cart=k==='pp-cart';if(cart&&user)warmStripe(rows);if(!rows.length){line(content,cart?'Your cart is empty.':'Nothing here yet.');btn(content,'Browse parts',()=>panel.close());return}const layout=document.createElement('div');layout.className='cart-layout';const items=document.createElement('div');items.className='cart-items';layout.append(items);content.append(layout);for(const p of rows){const item=document.createElement('article');item.className='cart-item';const im=document.createElement('div');im.className='photo cart-photo';const details=document.createElement('div');details.className='cart-details';const title=document.createElement('strong');title.textContent=p.title;details.append(title);line(details,'$'+Number(p.price).toFixed(2)+(p.demo?' · Demo':''));const state=document.createElement('small');details.append(state);item.append(im,details);items.append(item);let current=parts.find(x=>x.id===p.id)||(p.demo?samples.find(x=>x.id===p.id):null);function update(row){if(!row)return;current=row;im.innerHTML=photo(row);state.textContent=row.sold?'Sold · no longer available':row.condition||''}if(current)update(current);else im.textContent='Loading photo…';if(!p.demo)db.from('listings').select('*').eq('id',p.id).maybeSingle().then(({data,error})=>{if(!item.isConnected)return;if(error||!data){state.textContent='Listing unavailable';im.textContent='No photo';return}update({...data,photo:data.photo_path?db.storage.from('listing-photos').getPublicUrl(data.photo_path).data.publicUrl:''})}).catch(()=>{im.textContent='Photo unavailable'});const actions=document.createElement('div');actions.className='cart-actions';details.append(actions);btn(actions,'View item',()=>{if(!current){state.textContent='Listing unavailable';return}parts=[...parts.filter(x=>x.id!==p.id),current];view(p.id)});btn(actions,'Remove',()=>{put(k,get(k).filter(x=>x.id!==p.id));list(k,t)})}if(cart){const summary=document.createElement('aside');summary.className='cart-summary';const h=document.createElement('h3');h.textContent='Order summary';summary.append(h);line(summary,rows.length+' item'+(rows.length===1?'':'s'));line(summary,'Subtotal: $'+rows.reduce((a,p)=>a+Number(p.price),0).toFixed(2));line(summary,'Shipping and tax calculated separately');btn(summary,'Checkout',()=>openCheckout(rows)).classList.add('primary');layout.append(summary)}}
const bookmarkWrites = new Set();
function hasBookmark(id) {
  return !inventoryDemo && user ? saved.includes(id) : get('pp-item-saves').some(part => part.id === id);
}
async function toggleBookmark(part) {
  const id = part.id;
  const uid = user?.id;
  if (inventoryDemo || !uid) {
    const items = get('pp-item-saves');
    put('pp-item-saves', hasBookmark(id) ? items.filter(item => item.id !== id) : [snap(part), ...items]);
    return hasBookmark(id);
  }
  if (!ready || bookmarkWrites.has(id)) return hasBookmark(id);
  const exists = hasBookmark(id);
  bookmarkWrites.add(id);
  try {
    if (exists) {
      unwrap(await db.from('favorites').delete().eq('user_id', uid).eq('listing_id', id));
    } else {
      unwrap(await db.from('favorites').upsert({user_id: uid, listing_id: id}, {
        onConflict: 'user_id,listing_id', ignoreDuplicates: true
      }));
    }
    if (user?.id === uid) {
      saved = exists ? saved.filter(item => item !== id) : [...new Set([...saved, id])];
      cache.clear();
    }
    return hasBookmark(id);
  } finally {
    bookmarkWrites.delete(id);
  }
}
function openSavedItems() {
  if (inventoryDemo || !user) return list('pp-item-saves', 'Saved items');
  panel.close();
  document.getElementById('productPage')?.setAttribute('hidden', '');
  marketMode('saved');
}
const bar=document.createElement('div');bar.className='market-shortcuts';bar.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin:12px 0';$('heading').before(bar);
btn(bar,'Saved items',openSavedItems);btn(bar,'Recently viewed',()=>list('pp-recent','Recently viewed'));btn(bar,'Cart',()=>list('pp-cart','Shopping cart'));async function recommendations(){show('For you');const target=document.createElement('div');target.className='grid seller-grid';content.append(target);const weights=new Map();for(const p of [...(!inventoryDemo && user ? parts.filter(part => saved.includes(part.id)) : get('pp-item-saves')),...get('pp-recent')])if(p.brand)weights.set(p.brand,(weights.get(p.brand)||0)+1);let rows=inventoryDemo?[...samples]:unwrap(await db.from('listings').select('*').eq('sold',false).order('created_at',{ascending:false}).limit(100));if(!target.isConnected)return;rows.sort((a,b)=>(weights.get(b.brand)||0)-(weights.get(a.brand)||0));for(const row of rows.slice(0,24)){const p={...row,photo:row.photo_path?db.storage.from('listing-photos').getPublicUrl(row.photo_path).data.publicUrl:''};const card=document.createElement('article');card.className='card';const im=document.createElement('div');im.className='photo';im.innerHTML=photo(p);card.append(im);line(card,p.title);line(card,'$'+Number(p.price).toFixed(2));btn(card,'View part',()=>{parts=[...parts.filter(x=>x.id!==p.id),p];view(p.id)});target.append(card)}if(!rows.length)line(target,'No listings yet.')}btn(bar,'For you',recommendations);function trending(){show('Trending');const scores=new Map(get('pp-views').map(p=>[p.id,p.count]));const live=document.createElement('section');content.append(live);function cards(parent,items,label){line(parent,label);const grid=document.createElement('div');grid.className='grid seller-grid';parent.append(grid);for(const p of items){const a=document.createElement('article');a.className='card';const im=document.createElement('div');im.className='photo';im.innerHTML=photo(p);a.append(im);line(a,p.title);line(a,'$'+Number(p.price).toFixed(2));line(a,p.condition||'');btn(a,'View item',()=>{parts=[...parts.filter(x=>x.id!==p.id),p];view(p.id)});grid.append(a)}}db.from('listings').select('*').eq('sold',false).order('created_at',{ascending:false}).limit(100).then(result=>{if(!live.isConnected||panel.hidden||result.error)return;const rows=result.data.map(p=>({...p,photo:p.photo_path?db.storage.from('listing-photos').getPublicUrl(p.photo_path).data.publicUrl:''})).sort((a,b)=>(scores.get(b.id)||0)-(scores.get(a.id)||0));if(rows.length)cards(live,rows.slice(0,12),'Available parts · ranked by your views, then newest')}).catch(()=>{})}btn(bar,'Trending',trending);
async function allOffers() {
  if (!requireUser()) return;
  const uid = user.id;
  show('Offers');
  const results = document.createElement('div');
  content.append(results);
  const pageSize = 25;
  async function load(offset) {
    const response = await db.from('offers').select('id,listing_id,buyer,amount,listings(title)')
      .order('created_at', {ascending: false}).order('id', {ascending: false})
      .range(offset, offset + pageSize);
    if (!results.isConnected || panel.hidden || user?.id !== uid) return;
    const rows = unwrap(response);
    if (!offset && !rows.length) line(results, 'No offers yet.');
    for (const offer of rows.slice(0, pageSize)) {
      const direction = offer.buyer === uid ? 'Sent' : 'Received';
      const amount = Number(offer.amount).toFixed(2);
      btn(results, direction + ' · ' + (offer.listings?.title || 'Part') + ' · $' + amount,
        () => inbox(offer.listing_id, offer.id));
    }
    if (rows.length > pageSize) {
      const more = btn(results, 'Load more offers', async () => {
        more.disabled = true;
        try {
          await load(offset + pageSize);
          more.remove();
        } finally {
          more.disabled = false;
        }
      });
    }
  }
  await load(0);
}
btn(bar, 'Offers', allOffers);

async function inbox(listingId, offerId) {
  if (!requireUser()) return;
  const uid = user.id;
  show('Negotiation');
  btn(content, 'All offers', allOffers);
  const results = document.createElement('div');
  content.append(results);
  const active = () => results.isConnected && !panel.hidden && user?.id === uid;
  let query = db.from('offers').select('*,listings(title),offer_replies(*)').eq('listing_id', listingId);
  if (offerId) query = query.eq('id', offerId);
  const response = await query.order('created_at', {ascending: false}).limit(50);
  if (!active()) return;
  const rows = unwrap(response);
  if (!rows.length) line(results, 'No offers yet.');
  for (const offer of rows) {
    const entry = document.createElement('section');
    results.append(entry);
    line(entry, (offer.listings?.title || 'Part') + ' · Offer $' + offer.amount);
    const replies = (offer.offer_replies || []).sort((a, b) => a.created_at.localeCompare(b.created_at));
    for (const reply of replies) {
      line(entry, (reply.author === uid ? 'You: ' : 'Other party: ') +
        reply.action + (reply.amount ? ' $' + reply.amount : ''));
    }
    const last = replies.at(-1);
    if ((last?.author || offer.buyer) === uid || ['accept', 'decline'].includes(last?.action)) continue;
    const controls = document.createElement('div');
    entry.append(controls);
    controls.className = 'offer-controls';
    let sending = false;
    let counterForm;
    async function respond(action, amount = null) {
      if (!active() || sending) return;
      sending = true;
      const buttons = [...controls.querySelectorAll('button')];
      const previous = buttons.map(button => button.disabled);
      buttons.forEach(button => { button.disabled = true; });
      try {
        unwrap(await db.from('offer_replies').insert({offer_id: offer.id, action, amount}));
        if (active()) await inbox(listingId, offerId);
      } finally {
        sending = false;
        buttons.forEach((button, index) => { button.disabled = previous[index]; });
      }
    }
    btn(controls, 'Accept', () => respond('accept'));
    btn(controls, 'Decline', () => respond('decline'));
    const counter = btn(controls, 'Counteroffer', () => {
      counterForm.hidden = !counterForm.hidden;
      counter.setAttribute('aria-expanded', String(!counterForm.hidden));
      if (!counterForm.hidden) counterForm.querySelector('input').focus();
    });
    counter.setAttribute('aria-expanded', 'false');
    counterForm = offerField(controls, 'Send counteroffer',
      amount => respond('counter', amount), 'Counteroffer amount ($)');
    counterForm.hidden = true;
  }
}
function bookmarkIcon(button,active,label=false){button.replaceChildren();const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','20');svg.setAttribute('height','20');svg.setAttribute('fill',active?'currentColor':'none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M6 4h12v17l-6-4-6 4z');path.setAttribute('stroke-linejoin','round');svg.append(path);button.append(svg);if(label)button.append(document.createTextNode(active?' Bookmarked':' Bookmark item'));button.setAttribute('aria-label',active?'Remove bookmark':'Bookmark item');button.setAttribute('aria-pressed',String(active));button.title=active?'Remove bookmark':'Bookmark item';} const gridRender=render;render=()=>{gridRender();for(const card of $('grid').querySelectorAll('.item')){const raw=card.querySelector('.photo')?.getAttribute('onclick')||'';const id=raw.split("'")[1];const p=parts.find(x=>x.id===id);if(!p)continue;const heart=card.querySelector('.heart');if(heart){
  bookmarkIcon(heart,hasBookmark(id));
  heart.onclick=async()=>{
    heart.disabled=true;
    try{
      await toggleBookmark(p);
      if(mode==='saved'&&!inventoryDemo&&user)await page(true);
      else render();
    }catch(error){fail(error)}
    finally{heart.disabled=false}
  };
}if(p.sold||(!p.demo&&p.user_id===user?.id))continue;const add=btn(card,get('pp-cart').some(x=>x.id===id)?'View cart':'Add to cart',()=>{if(!get('pp-cart').some(x=>x.id===id))put('pp-cart',[...get('pp-cart'),snap(p)]);list('pp-cart','Shopping cart')});add.className='home-cart-button'}};const header=document.querySelector('header');btn(header,'Trending',trending).classList.add('mobile-secondary');btn(header,'Saved items',openSavedItems).classList.add('mobile-saved');const cartNav=btn(header,'Cart',()=>list('pp-cart','Shopping cart'));cartNav.classList.add('mobile-cart');cartNav.setAttribute('aria-label','Shopping cart');cartNav.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></svg><span>Cart</span>';
function offerField(parent,label,submit,amountLabel='Your offer ($)'){const form=document.createElement('form'),input=document.createElement('input'),button=document.createElement('button'),message=document.createElement('p');input.type='number';input.min='0.01';input.step='0.01';input.required=true;input.placeholder=amountLabel;input.setAttribute('aria-label',amountLabel);button.textContent=label;button.className='primary';form.append(input,button,message);form.onsubmit=async e=>{e.preventDefault();button.disabled=true;try{await submit(Number(input.value));message.textContent='Offer submitted';}catch(err){message.textContent=err.message}finally{button.disabled=false}};parent.append(form);return form}const product=document.createElement('section');product.id='productPage';product.hidden=true;document.querySelector('main').append(product);function leaveProduct(){product.hidden=true;panel.hidden=true;$('market').hidden=false;$('garagePanel').hidden=true}const previousView=view;view=async id=>{const p=parts.find(x=>x.id===id);if(!p)return;if(!p.demo&&p.description===undefined){try{p.description=unwrap(await db.from('listings').select('description').eq('id',id).single()).description}catch(e){fail(e);return}}if(!p.demo){Object.assign(p,unwrap(await db.from('listings').select('sold,price,original_price').eq('id',id).single()))}product.replaceChildren();btn(product,'← Browse parts',leaveProduct);const layout=document.createElement('div');layout.className='product-layout';const image=document.createElement('div');image.className='photo product-photo';image.innerHTML=photo(p);const body=document.createElement('div');body.className='product-info';layout.append(image,body);product.append(layout);const title=document.createElement('h2');title.textContent=p.title;body.append(title);const price=document.createElement('h3');price.className='product-price';price.textContent=(p.sold?'SOLD · ':'')+'$'+Number(p.price).toFixed(2);body.append(price);if(p.original_price&&!p.sold){const old=document.createElement('s');old.textContent='$'+Number(p.original_price).toFixed(2);price.append(' ',old);line(body,Math.round(100*(1-p.price/p.original_price))+'% off')}line(body,p.brand+' · '+p.condition);line(body,'Seller-reported fitment: '+(p.fitment||'Not specified'));line(body,'Compatibility is not verified. Confirm model year, engine, trim and OEM part number with the seller before buying.');btn(body,'Prepare fitment question',()=>fitmentRequest(p));line(body,p.description||'No additional description.');if(p.demo)line(body,'Sample listing · not for sale');const saveButton=btn(body,'Bookmark item',async()=>{
  saveButton.disabled=true;
  try{bookmarkIcon(saveButton,await toggleBookmark(p),true)}
  finally{saveButton.disabled=false}
});saveButton.className='save-item-button';bookmarkIcon(saveButton,hasBookmark(id),true);$('market').hidden=true;$('garagePanel').hidden=true;panel.hidden=true;product.hidden=false;window.scrollTo(0,0);const s=snap(p);put('pp-recent',[s,...get('pp-recent').filter(x=>x.id!==id)].slice(0,30));const counts=get('pp-views'),old=counts.find(x=>x.id===id);put('pp-views',[{...s,count:(old?.count||0)+1},...counts.filter(x=>x.id!==id)].slice(0,100));if(!p.sold&&(p.demo||p.user_id!==user?.id)){const already=get('pp-cart').some(x=>x.id===id);const add=btn(body,already?'View cart':'Add to cart',()=>{if(!get('pp-cart').some(x=>x.id===id)){put('pp-cart',[...get('pp-cart'),s]);if(!get('pp-cart').some(x=>x.id===id))throw Error('Cart storage unavailable. Enable browser storage and try again.')}list('pp-cart','Shopping cart')});add.className='primary cart-add'}else if(!p.sold)line(body,'Your listing · use a demo item or another seller’s listing to test checkout.');if(!p.demo){const seller=btn(body,'View seller profile',()=>sellerProfile(p.user_id));seller.className='seller-link';db.from('seller_profiles').select('display_name').eq('user_id',p.user_id).maybeSingle().then(({data})=>{if(data)seller.textContent=data.display_name+' · View shop'});if(p.user_id===user?.id&&!p.sold)saleEditor(body,p);if(p.user_id===user?.id&&!p.sold)btn(body,'Mark as sold',async()=>{if(!confirm('Mark this item as sold?'))return;unwrap(await db.from('listings').update({sold:true}).eq('id',id).eq('user_id',user.id).select('id').single());p.sold=true;cache.clear();await view(id)});if(p.sold){line(body,'This item is no longer available.');return}}else btn(body,'View demo seller',()=>sellerProfile(null,p));const negotiation=document.createElement('section');negotiation.className='negotiation-bar';body.append(negotiation);line(negotiation,'Make an offer');if(!p.demo)btn(negotiation,'View offers for this item',()=>inbox(id));line(negotiation,'Minimum $'+(Math.ceil(Number(p.price)*70)/100).toFixed(2)+' · Unlimited offers');if(p.demo){btn(negotiation,'Negotiate with demo seller',()=>demoChat(p));line(body,'Demo only — no seller contacted.');return;}if(p.user_id!==user?.id)offerField(negotiation,'Send offer',async amount=>{if(!requireUser())throw Error('Sign in to send an offer');unwrap(await db.from('offers').insert({listing_id:id,amount}))});const reviews=document.createElement('section');body.append(reviews);line(reviews,'Seller feedback · unverified, for this listing');try{const rows=unwrap(await db.from('seller_reviews').select('rating,body').eq('listing_id',id).limit(50));for(const r of rows)line(reviews,'★'.repeat(r.rating)+' · '+r.body);if(!rows.length)line(reviews,'No feedback yet.')}catch(e){line(reviews,'Feedback unavailable')}if(p.user_id!==user?.id)btn(reviews,'Write feedback',()=>{if(!requireUser())return;const uid=user.id;const form=document.createElement('form'),rating=document.createElement('select'),body=document.createElement('textarea'),submit=document.createElement('button'),status=document.createElement('p');rating.setAttribute('aria-label','Rating');for(let n=5;n>=1;n--)rating.add(new Option('★'.repeat(n)+' ('+n+'/5)',String(n)));body.placeholder='Describe your experience';body.required=true;body.maxLength=1000;submit.textContent='Post unverified feedback';line(form,'Feedback is public and does not establish a verified purchase.');form.append(rating,body,submit,status);reviews.append(form);form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid||!form.isConnected)return;const value=validateFeedback(rating.value,body.value);if(!value){status.textContent='Choose a rating and enter 1–1000 characters.';return}submit.disabled=true;try{unwrap(await db.from('seller_reviews').insert({listing_id:id,...value}));if(form.isConnected)await view(id)}catch(e){status.textContent=e.message;submit.disabled=false}}})};
document.querySelectorAll('header button, nav button').forEach(b=>{if(/^(Browse|Explore|Saved|My garage|Garage)$/.test(b.textContent.trim()))b.addEventListener('click',()=>{product.hidden=true;panel.hidden=true})});
let chatSeq=0;
function inboxThreads(rows){const map=new Map();for(const m of rows){const key=m.listing_id+':'+m.buyer;if(!map.has(key))map.set(key,{...m,searchText:''});const thread=map.get(key);thread.searchText+=' '+(m.listings?.title||'')+' '+(m.body||'')}return [...map.values()]}
function filterInbox(rows,query){const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);return rows.filter(m=>terms.every(t=>m.searchText.toLowerCase().includes(t)))}
async function messages(){if(!requireUser())return;show('Messages');const seq=++chatSeq,uid=user.id;const target=document.createElement('section');content.append(target);const search=document.createElement('input');search.type='search';search.placeholder='Search conversations';search.setAttribute('aria-label','Search conversations');target.append(search);const results=document.createElement('div');target.append(results);try{const rows=unwrap(await db.from('listing_messages').select('listing_id,buyer,body,created_at,listings(title)').order('created_at',{ascending:false}).limit(200));if(seq!==chatSeq||panel.hidden||user?.id!==uid||!target.isConnected)return;const threads=inboxThreads(rows);function draw(){results.replaceChildren();const matches=filterInbox(threads,search.value);for(const m of matches){const card=document.createElement('article');line(card,new Date(m.created_at).toLocaleString());btn(card,(m.listings?.title||'Listing')+' · '+m.body.slice(0,60),()=>thread(m.listing_id,m.buyer,m.listings?.title||'Listing'));results.append(card)}if(!matches.length)line(results,threads.length?'No matching conversations.':'No messages yet. Open a listing to contact its seller.')}search.addEventListener('input',draw);draw()}catch(e){if(target.isConnected&&user?.id===uid)line(results,'Unable to load messages: '+e.message)}}
let activeThreadTimer,activeThreadSync=null;async function thread(id,buyer,title,draft=''){if(!requireUser())return;clearInterval(activeThreadTimer);show(title);const seq=++chatSeq,uid=user.id;btn(content,'All messages',messages);const history=document.createElement('div');history.className='chat-history';history.setAttribute('role','log');content.append(history);const form=document.createElement('form'),input=document.createElement('input'),send=document.createElement('button'),status=document.createElement('small');form.className='chat-compose';input.placeholder='Write a message…';input.maxLength=2000;input.value=draft;input.required=true;send.textContent='Send';send.className='primary';form.append(input,send,status);content.append(form);let loading=false,last='';const alive=()=>seq===chatSeq&&user?.id===uid&&!panel.hidden&&history.isConnected;async function sync(){if(!alive()||loading)return;loading=true;try{const rows=unwrap(await db.from('listing_messages').select('id,sender,body,created_at').eq('listing_id',id).eq('buyer',buyer).order('created_at',{ascending:false}).limit(100));if(!alive())return;const signature=rows.map(m=>m.id).join(',');if(signature===last)return;const bottom=history.scrollHeight-history.scrollTop-history.clientHeight<80;const first=!last;last=signature;history.replaceChildren();for(const m of rows.reverse()){const bubble=document.createElement('div');bubble.className='chat-bubble'+(m.sender===uid?' mine':'');bubble.textContent=m.body;history.append(bubble)}if(bottom||first)history.scrollTop=history.scrollHeight;status.textContent=''}catch(e){if(alive())status.textContent='Connection interrupted. Retrying…'}finally{loading=false}}form.onsubmit=async e=>{e.preventDefault();if(!alive()||!input.value.trim())return;send.disabled=true;try{unwrap(await db.from('listing_messages').insert({listing_id:id,buyer,body:input.value.trim()}));input.value='';await sync()}catch(e){status.textContent=e.message}finally{send.disabled=false}};activeThreadSync=()=>{if(alive())sync()};activeThreadTimer=setInterval(()=>{if(!alive()){clearInterval(activeThreadTimer);return}if(!document.hidden)sync()},3000);await sync();}
const chatButton=btn(header,'',async()=>{await messages();await checkChat(true)});chatButton.className='header-chat';chatButton.setAttribute('aria-label','Messages');chatButton.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l2-4a8.5 8.5 0 1 1 15-4.5Z"/></svg><span class="chat-unread" hidden></span>';const chatBadge=chatButton.querySelector('span');const chatToast=document.createElement('div');chatToast.className='chat-toast';chatToast.hidden=true;chatToast.setAttribute('role','status');document.body.append(chatToast);let chatOwner=null,chatKnown=new Set(),chatUnread=new Set(),chatBusy=false,chatTimer;async function checkChat(mark=false){if(chatBusy)return;if(!user){chatOwner=null;chatKnown.clear();chatUnread.clear();chatBadge.hidden=true;chatToast.hidden=true;return}chatBusy=true;const uid=user.id;try{const result=await db.from('listing_messages').select('id,sender,listing_id,buyer,body,created_at,listings(title)').neq('sender',uid).order('created_at',{ascending:false}).limit(100);if(result.error||user?.id!==uid)return;const rows=result.data;const initial=chatOwner!==uid;if(initial){chatOwner=uid;chatKnown=new Set();chatUnread=new Set();try{chatKnown=new Set(JSON.parse(localStorage.getItem('pp-chat-seen-'+uid)||'[]'))}catch{}}const fresh=rows.filter(m=>!chatKnown.has(m.id));for(const m of fresh){chatKnown.add(m.id);chatUnread.add(m.id)}if(mark){chatUnread.clear();chatToast.hidden=true;try{localStorage.setItem('pp-chat-seen-'+uid,JSON.stringify(rows.map(m=>m.id)))}catch{}}else if(fresh.length&&!initial){const m=fresh[0];if(document.hidden&&'Notification' in window&&Notification.permission==='granted'&&navigator.serviceWorker){navigator.serviceWorker.getRegistration().then(reg=>reg?.showNotification('PartsPlug · New message',{body:'Open PartsPlug to read your message.',icon:'./icon-192.png',tag:'partsplug-message'})).catch(()=>{})}chatToast.replaceChildren();line(chatToast,'New message · '+(m.listings?.title||'PartsPlug'));line(chatToast,m.body.slice(0,120));btn(chatToast,'Open chat',async()=>{chatToast.hidden=true;await thread(m.listing_id,m.buyer,m.listings?.title||'Listing');await checkChat(true)});btn(chatToast,'Dismiss',()=>chatToast.hidden=true);chatToast.hidden=false;clearTimeout(chatTimer);chatTimer=setTimeout(()=>chatToast.hidden=true,10000)}chatBadge.textContent=chatUnread.size>99?'99+':String(chatUnread.size);chatBadge.hidden=!chatUnread.size}catch(e){console.warn('Chat notification check failed',e)}finally{chatBusy=false}}let realtimeChannel=null,realtimeUid=null;function syncRealtime(){const uid=user?.id||null;if(uid===realtimeUid)return;if(realtimeChannel)db.removeChannel(realtimeChannel);realtimeChannel=null;realtimeUid=uid;if(uid)realtimeChannel=db.channel('partsplug-messages-'+uid).on('postgres_changes',{event:'INSERT',schema:'public',table:'listing_messages'},()=>{if(user?.id!==uid)return;activeThreadSync?.();checkChat()}).subscribe()}setInterval(()=>{syncRealtime();checkChat()},8000);window.addEventListener('focus',()=>checkChat());checkChat();
const listingView=view;view=async id=>{await listingView(id);const p=parts.find(x=>x.id===id);if(!p||product.hidden)return;const info=product.querySelector('.product-info');if(!info)return;if(p.demo){btn(info,'Message seller (demo)',()=>{demoChat(p)});return}if(!p.sold&&p.user_id!==user?.id)btn(info,'Message seller',()=>{if(requireUser())return thread(id,user.id,p.title)})};

function demoChat(p){show('Demo seller · '+p.title);const history=document.createElement('div');history.className='chat-history';content.append(history);function bubble(t,mine=false){const b=document.createElement('div');b.className='chat-bubble'+(mine?' mine':'');b.textContent=t;history.append(b);history.scrollTop=history.scrollHeight}const original=Number(p.price),sale=Math.round(original*.85*100)/100,floor=Math.round(original*.72*100)/100;let asking=sale,closed=false;bubble('Hi! This is a simulated seller. I have this part listed at $'+original.toFixed(2)+', but today I can do $'+sale.toFixed(2)+'.');const form=document.createElement('form'),input=document.createElement('input'),send=document.createElement('button');form.className='chat-compose';input.placeholder='Ask a question or offer $…';input.required=true;send.textContent='Send';form.append(input,send);content.append(form);const deal=document.createElement('div');deal.className='negotiation-bar';content.append(deal);function quote(){deal.replaceChildren();deal.classList.add('offer-card');const label=document.createElement('small');label.textContent='SELLER OFFER';const amount=document.createElement('h2');amount.textContent='$'+asking.toFixed(2);const old=document.createElement('s');old.textContent='$'+original.toFixed(2);const saving=document.createElement('span');saving.className='offer-saving';saving.textContent='Save $'+(original-asking).toFixed(2);deal.append(label,amount,old,saving);btn(deal,'Accept offer',()=>{if(closed)return;closed=true;put('pp-cart',[...get('pp-cart').filter(x=>x.id!==p.id),{...snap(p),price:asking}]);bubble('Deal! Added to your demo cart. No payment was taken.');deal.replaceChildren();line(deal,'Demo deal agreed');btn(deal,'View cart',()=>list('pp-cart','Shopping cart'))}).classList.add('primary','offer-accept');btn(deal,'Counteroffer',()=>{input.placeholder='Enter your counteroffer ($)';input.focus()}).classList.add('offer-counter')}quote();form.onsubmit=e=>{e.preventDefault();const t=input.value.trim();if(!t)return;input.value='';bubble(t,true);if(closed){bubble('We already agreed on a demo deal.');return}const match=t.match(/(?:\$|offer\s+|take\s+)(\d+(?:\.\d{1,2})?)/i)||t.match(/^(\d+(?:\.\d{1,2})?)$/);if(match){const n=Number(match[1]);if(n<original*.70){bubble('Offer not sent. Minimum offer is $'+(Math.ceil(original*70)/100).toFixed(2)+'.');return}if(n>=floor){asking=Math.min(n,asking);bubble('I can agree to $'+asking.toFixed(2)+'. Accept the demo deal below.')}else{asking=Math.max(floor,Math.round((asking+n)/2*100)/100);bubble('That is a little low. How about $'+asking.toFixed(2)+'?')}quote()}else if(/fit|compatib/i.test(t))bubble('Listed fitment: '+p.fitment+'. Always verify compatibility.');else if(/condition/i.test(t))bubble('Listed condition: '+p.condition+'.');else if(/ship|pickup/i.test(t))bubble('Shipping and pickup are simulated in this demo.');else bubble('Yes, this is a sample listing. Send a dollar offer to negotiate.')}}
async function deals(){show('Deals');const grid=document.createElement('div');grid.className='grid deals-grid';content.append(grid);const result=await db.from('listings').select('*').eq('sold',false).not('original_price','is',null).order('created_at',{ascending:false}).limit(100);if(!grid.isConnected)return;if(result.error){line(grid,'Unable to load deals. Please try again.');return}if(!result.data.length){line(grid,'No deals yet. Check back when sellers put parts on sale.');return}for(const row of result.data){const p={...row,photo:row.photo_path?db.storage.from('listing-photos').getPublicUrl(row.photo_path).data.publicUrl:''};const item=document.createElement('article');item.className='deal-card';const im=document.createElement('div');im.className='photo deal-photo';im.innerHTML=photo(p);item.append(im);line(item,p.title);const prices=document.createElement('div');prices.className='deal-prices';const now=document.createElement('strong');now.textContent='$'+Number(p.price).toFixed(2);const was=document.createElement('s');was.textContent='$'+Number(p.original_price).toFixed(2);prices.append(now,was);item.append(prices);btn(item,'View part',()=>{parts=[...parts.filter(x=>x.id!==p.id),p];view(p.id)});grid.append(item)}}
btn(header,'Deals',deals).classList.add('mobile-secondary');btn(bar,'Deals',deals);

let stripeWarm = null;
let stripeScriptPromise = null;
let embeddedCheckout = null;

function warmStripe(rows, endpoint = user ? 'demo-stripe-checkout' : 'guest-demo-checkout') {
  if (!inventoryDemo || !rows.length || !rows.every(part => part.demo)) return null;
  const ids = rows.map(part => part.id).sort();
  const key = (user?.id ?? 'guest') + ':' + ids.join(',');
  if (stripeWarm?.key === key && Date.now() - stripeWarm.time < 300000) return stripeWarm.promise;
  const promise = (async () => {
    if (!window.Stripe) {
      stripeScriptPromise ??= new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://js.stripe.com/v3/';
        script.onload = resolve;
        script.onerror = () => {
          stripeScriptPromise = null;
          script.remove();
          reject(Error('Stripe.js could not load.'));
        };
        document.head.append(script);
      });
      await stripeScriptPromise;
    }
    const {data, error} = await db.functions.invoke(endpoint, {body: {ids, embedded: true}});
    if (error || !data?.publishableKey?.startsWith('pk_test_') || !data.clientSecret?.startsWith('cs_test_')) {
      throw Error('Stripe test checkout could not start.');
    }
    return data;
  })();
  stripeWarm = {key, time: Date.now(), promise};
  promise.catch(() => { if (stripeWarm?.promise === promise) stripeWarm = null; });
  return promise;
}

async function openCheckout(rows) {
  const demoCheckout = inventoryDemo && rows.length && rows.every(part => part.demo);
  show('Checkout');
  btn(content, 'Back to cart', () => list('pp-cart', 'Shopping cart'));
  if (!demoCheckout) {
    line(content, 'Live payments for marketplace listings are not available yet.');
    return;
  }

  const uid = user?.id;
  const endpoint = uid ? 'demo-stripe-checkout' : 'guest-demo-checkout';
  line(content, 'Stripe test checkout · use test card details only');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.textContent = 'Loading secure payment form…';
  const mount = document.createElement('div');
  content.append(status, mount);
  const active = () => mount.isConnected && !panel.hidden && (!uid || user?.id === uid);
  const session = warmStripe(rows, endpoint);
  if (stripeWarm?.promise === session) stripeWarm = null;

  try {
    const {publishableKey, clientSecret} = await session;
    if (!active()) return;
    embeddedCheckout?.destroy();
    const checkout = await window.Stripe(publishableKey).initEmbeddedCheckout({clientSecret});
    if (!active()) {
      checkout.destroy();
      return;
    }
    checkout.mount(mount);
    status.remove();
    const observer = new MutationObserver(() => {
      if (!active()) embeddedCheckout?.destroy();
    });
    embeddedCheckout = {
      destroy() {
        observer.disconnect();
        checkout.destroy();
        embeddedCheckout = null;
      }
    };
    observer.observe(content, {childList: true});
    observer.observe(panel, {attributes: true, attributeFilter: ['hidden']});
  } catch {
    if (!active()) return;
    status.textContent = 'Stripe test mode is unavailable. You can simulate checkout here.';
    const total = rows.reduce((sum, part) => sum + Number(part.price), 0);
    const simulate = btn(content, 'Simulate payment · $' + total.toFixed(2), () => {
      if (!active()) return;
      const purchased = new Set(rows.map(part => part.id));
      put('pp-cart', get('pp-cart').filter(part => !purchased.has(part.id)));
      show('Demo checkout complete');
      line(content, 'Simulated total: $' + total.toFixed(2) + '. No payment was made.');
      btn(content, 'Continue shopping', () => panel.close());
    });
    simulate.className = 'primary';
    const hosted = btn(content, 'Open Stripe test checkout', async () => {
      hosted.disabled = true;
      try {
        const {data, error} = await db.functions.invoke(endpoint, {
          body: {ids: rows.map(part => part.id)}
        });
        if (!active()) return;
        const destination = new URL(data?.url);
        if (error || destination.origin !== 'https://checkout.stripe.com') throw Error('Invalid checkout link');
        location.assign(destination.href);
      } catch {
        if (active()) status.textContent = 'Stripe test checkout could not start. Try again.';
      } finally {
        hosted.disabled = false;
      }
    });
  }
}

async function sellerProfile(uid,demo){show('Seller profile');const anchor=document.createElement('span');content.append(anchor);let rows,name,profile;if(demo){name='Demo seller';rows=samples.filter(x=>x.brand===demo.brand).slice(0,12)}else{profile=unwrap(await db.from('seller_profiles').select('display_name,bio,specialty,avatar_path,fulfillment_method,handling_days').eq('user_id',uid).maybeSingle());name=profile?.display_name||'Seller '+uid.slice(0,8);rows=unwrap(await db.from('listings').select('*').eq('user_id',uid).order('sold').order('created_at',{ascending:false}).limit(100)).map(p=>({...p,photo:p.photo_path?db.storage.from('listing-photos').getPublicUrl(p.photo_path).data.publicUrl:''}))}if(!anchor.isConnected)return;anchor.remove();const head=document.createElement('div');head.className='seller-head';const avatar=document.createElement('span');avatar.className='seller-avatar';avatar.textContent=name.slice(0,1).toUpperCase();if(profile?.avatar_path){const img=document.createElement('img');img.alt=name+' profile picture';img.style.cssText='width:100%;height:100%;object-fit:cover;border-radius:50%';img.src=db.storage.from('listing-photos').getPublicUrl(profile.avatar_path).data.publicUrl;img.onload=()=>avatar.replaceChildren(img);img.onerror=()=>avatar.textContent=name.slice(0,1).toUpperCase()}const h=document.createElement('h2');h.textContent=name;head.append(avatar,h);content.append(head);if(profile?.specialty)line(content,profile.specialty);if(profile?.bio)line(content,profile.bio);if(!demo&&uid){const fulfillment=window.PartsPlugSellerTrust?.fulfillmentLabel(profile);if(fulfillment)line(content,fulfillment);try{const aggregate=unwrap(await db.rpc('demo_seller_rating_summary',{p_seller:uid}));const label=window.PartsPlugSellerTrust?.ratingLabel(aggregate?.[0]);if(label)line(content,label)}catch(e){console.warn('Seller demo rating unavailable',e)}}if(uid&&uid!==user?.id&&!demo){const following=btn(head,'Follow seller',async()=>{if(!requireUser())return;following.disabled=true;try{const found=unwrap(await db.from('seller_follows').select('seller').eq('follower',user.id).eq('seller',uid).maybeSingle());if(found)unwrap(await db.from('seller_follows').delete().eq('follower',user.id).eq('seller',uid));else unwrap(await db.from('seller_follows').insert({seller:uid}));following.textContent=found?'Follow seller':'Following'}finally{following.disabled=false}});if(user){const found=unwrap(await db.from('seller_follows').select('seller').eq('follower',user.id).eq('seller',uid).maybeSingle());following.textContent=found?'Following':'Follow seller'}}if(uid&&uid===user?.id)btn(content,'Edit profile',()=>{const form=document.createElement('form');const nameInput=document.createElement('input'),specialty=document.createElement('input'),bio=document.createElement('textarea'),save=document.createElement('button'),status=document.createElement('p');nameInput.value=name;nameInput.required=true;nameInput.maxLength=40;nameInput.setAttribute('aria-label','Public display name');specialty.value=profile?.specialty||'';specialty.placeholder='Specialty (e.g. BMW performance)';specialty.maxLength=80;bio.value=profile?.bio||'';bio.placeholder='About your shop';bio.maxLength=500;save.textContent='Save profile';const picture=document.createElement('input');picture.type='file';picture.accept='image/*';picture.setAttribute('aria-label','Profile picture');const pictureLabel=document.createElement('label');pictureLabel.textContent='Profile picture (public)';pictureLabel.append(picture);form.append(nameInput,specialty,bio,pictureLabel,save,status);head.after(form);form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{const fields={user_id:uid,display_name:nameInput.value.trim(),specialty:specialty.value.trim(),bio:bio.value.trim()};if(picture.files[0])fields.avatar_path=await upload('listing-photos',picture.files[0],uid);unwrap(await db.from('seller_profiles').upsert(fields));await sellerProfile(uid)}catch(e){status.textContent=e.message;save.disabled=false}}});line(content,demo?'Sample inventory':rows.filter(p=>!p.sold).length+' available · '+rows.filter(p=>p.sold).length+' sold (up to 100 listings)');const tabs=document.createElement('div');tabs.className='seller-tabs';content.append(tabs);const grid=document.createElement('div');grid.className='grid seller-grid';content.append(grid);function draw(sold){grid.replaceChildren();for(const p of rows.filter(p=>!!p.sold===sold&&search.value.trim().toLowerCase().split(/\s+/).filter(Boolean).every(term=>[p.title,p.brand,p.category,p.fitment,p.condition].join(' ').toLowerCase().includes(term)))){const a=document.createElement('article');a.className='card';const im=document.createElement('div');im.className='photo';im.innerHTML=photo(p);a.append(im);line(a,p.title);line(a,(p.sold?'SOLD · ':'')+'$'+Number(p.price).toFixed(2));btn(a,'View item',()=>{parts=[...parts.filter(x=>x.id!==p.id),p];view(p.id)});if(p.original_price&&!p.sold){const old=document.createElement('s');old.textContent='$'+Number(p.original_price).toFixed(2);a.append(old)}grid.append(a)}if(!grid.children.length)line(grid,'No listings here yet.')}btn(tabs,'Available',()=>{soldTab=false;draw(false)});btn(tabs,'Sold',()=>{soldTab=true;draw(true)});let soldTab=false;const search=document.createElement('input');search.type='search';search.placeholder='Search this seller’s parts';search.setAttribute('aria-label','Search seller inventory');tabs.after(search);search.addEventListener('input',()=>draw(soldTab));draw(false)}
function validateFeedback(rating,body){const n=Number(rating),b=body.trim();return Number.isInteger(n)&&n>=1&&n<=5&&b.length>=1&&b.length<=1000?{rating:n,body:b}:null}
function reportReference(id){return String(id||'').slice(0,8).toUpperCase()}
async function myReports(){if(!requireUser())return;const uid=user.id;show('My reports');const target=document.createElement('section');content.append(target);line(target,'Your submitted listing reports. Submission does not mean a refund or investigation has been completed.');try{const rows=unwrap(await db.from('listing_reports').select('id,listing_id,reason,details,created_at').eq('reporter',uid).order('created_at',{ascending:false}).limit(100));if(!target.isConnected||user?.id!==uid)return;if(!rows.length)line(target,'No reports submitted yet.');for(const r of rows){const card=document.createElement('article');card.className='community-build';line(card,'Report #'+reportReference(r.id)+' · Submitted');line(card,r.reason);line(card,new Date(r.created_at).toLocaleString());if(r.details)line(card,r.details);btn(card,'Copy report reference',async()=>{try{await navigator.clipboard.writeText(r.id);line(card,'Reference copied.')}catch{line(card,r.id)}});target.append(card)}}catch(e){if(target.isConnected&&user?.id===uid)line(target,'Unable to load reports: '+e.message)}}
function fitmentQuestion(p,car){const clean=v=>String(v??'').trim().replace(/\s+/g,' ');const vehicle=[car?.year,car?.make,car?.model,car?.trim,car?.engine].map(clean).filter(Boolean).join(' ');return 'Hi! Can you confirm whether '+clean(p.title)+' fits '+(vehicle||'my vehicle')+'? Please confirm the OEM part number, applicable model years, engine and trim, and any required modifications.'}
const assessListedFitment=(fit,car)=>window.PartsPlugFitment?.assess(fit,car)||'unknown';
function fitmentRequest(p){show('Confirm vehicle fitment');line(content,'Seller confirmation is not a guarantee. Verify the part number independently before buying.');const form=document.createElement('form'),select=document.createElement('select'),manual=document.createElement('input'),message=document.createElement('textarea'),copy=document.createElement('button'),notice=document.createElement('p');select.setAttribute('aria-label','Garage vehicle');select.add(new Option('Enter vehicle manually',''));for(const c of cars)select.add(new Option([c.year,c.make,c.model].filter(Boolean).join(' '),String(c.id)));manual.placeholder='Year, make, model, engine and trim';manual.setAttribute('aria-label','Vehicle details');message.setAttribute('aria-label','Fitment question');message.rows=5;copy.textContent='Copy question';function update(){const car=cars.find(c=>String(c.id)===select.value);manual.hidden=!!car;message.value=fitmentQuestion(p,car||{model:manual.value});const result=assessListedFitment(p.fitment,car);notice.textContent=result==='possible'?'Possible year/make/model match in seller listing. Engine, trim and part number remain unverified.':result==='year-mismatch'?'Your year is outside the listed years. Ask the seller before purchasing.':'Insufficient structured listing information to assess fitment.'}select.onchange=update;manual.oninput=update;update();form.append(select,manual,message,copy,notice);content.append(form);if(!p.demo&&!p.sold&&p.user_id!==user?.id)btn(content,'Open seller chat with question',async()=>{if(!requireUser()||p.user_id===user.id)return;const draft=message.value.trim();if(!draft||draft.length>2000){notice.textContent='Enter a question of 1–2000 characters.';return}await thread(p.id,user.id,p.title,draft)});form.onsubmit=async e=>{e.preventDefault();try{await navigator.clipboard.writeText(message.value);notice.textContent='Copied. Paste into your seller conversation.'}catch{message.focus();message.select();notice.textContent='Select and copy the question manually.'}}}
function buyerSafetyChecks(){return ['Confirm year, make, model, engine and OEM part number.','Request current photos showing condition and damage.','Keep conversations and agreements in PartsPlug messages.','Do not send gift cards, wire transfers or cryptocurrency to strangers.','Ask for tracked shipping and retain packaging and receipts.']}
function buyerSafety(){show('Buyer safety');line(content,'PartsPlug does not currently offer guaranteed refunds, escrow or purchase protection.');for(const item of buyerSafetyChecks())line(content,'• '+item);btn(content,'Open messages',messages);btn(content,'Track a package',trackPackage);line(content,'To report a suspicious listing, open the listing and select Report listing. For an existing payment dispute, contact your payment provider.')}
function shippingEstimate(weight,length,width,height,divisor=139){const v=[weight,length,width,height].map(Number);if(v.some(x=>!Number.isFinite(x)||x<=0)||![139,166].includes(divisor))return null;const [w,l,b,h]=v;const d=[l,b,h].sort((a,b)=>b-a);const girth=d[0]+2*(d[1]+d[2]);return {actual:Math.ceil(w),dimensional:Math.ceil(l*b*h/divisor),billable:Math.max(Math.ceil(w),Math.ceil(l*b*h/divisor)),lengthPlusGirth:girth,oversize:girth>165||d[0]>108||w>150,largePackage:girth>130||d[0]>96};}
function shippingPlanner(){show('Shipping planner');line(content,'Estimate packed parcel weight and screen for oversized parts. These are planning thresholds, not carrier quotes or acceptance guarantees.');const form=document.createElement('form'),inputs=[];for(const label of ['Packed weight (lb)','Length (in)','Width (in)','Height (in)']){const wrap=document.createElement('label'),input=document.createElement('input');wrap.textContent=label;input.type='number';input.min='0.01';input.step='any';input.required=true;wrap.append(input);inputs.push(input);form.append(wrap)}const wrap=document.createElement('label'),divisor=document.createElement('select');wrap.textContent='Dimensional divisor (confirm with carrier)';for(const n of [139,166])divisor.add(new Option(String(n),String(n)));wrap.append(divisor);form.append(wrap);const submit=document.createElement('button'),result=document.createElement('p');result.setAttribute('role','status');submit.textContent='Estimate billable weight';form.append(submit,result);content.append(form);form.onsubmit=e=>{e.preventDefault();const x=shippingEstimate(...inputs.map(i=>i.value),Number(divisor.value));result.textContent=!x?'Enter positive finite measurements.':'Actual: '+x.actual+' lb · Dimensional: '+x.dimensional+' lb · Estimated billable: '+x.billable+' lb · Length + girth: '+x.lengthPlusGirth.toFixed(1)+' in'+(x.oversize?' · Outside common parcel limits: investigate freight or local pickup.':x.largePackage?' · Large-package surcharge may apply.':' · Confirm carrier-specific limits and rates.')};}
function trackingLink(carrier,number){const n=number.trim();if(!/^[A-Za-z0-9]{8,40}$/.test(n))return null;const urls={UPS:'https://www.ups.com/track?tracknum=',USPS:'https://tools.usps.com/go/TrackConfirmAction?tLabels=',FedEx:'https://www.fedex.com/fedextrack/?trknbr=',DHL:'https://www.dhl.com/us-en/home/tracking.html?tracking-id='};return Object.hasOwn(urls,carrier)?urls[carrier]+encodeURIComponent(n):null}
function trackPackage(){show('Track a package');line(content,'Enter a tracking number supplied by your seller. Carrier tracking is external; PartsPlug does not yet verify shipment or delivery.');const form=document.createElement('form'),carrier=document.createElement('select'),number=document.createElement('input'),submit=document.createElement('button'),status=document.createElement('p');carrier.setAttribute('aria-label','Shipping carrier');for(const name of ['UPS','USPS','FedEx','DHL'])carrier.add(new Option(name,name));number.placeholder='Tracking number';number.required=true;number.maxLength=40;number.setAttribute('aria-label','Tracking number');submit.textContent='Track on carrier website';form.append(carrier,number,submit,status);content.append(form);form.onsubmit=e=>{e.preventDefault();const url=trackingLink(carrier.value,number.value);if(!url){status.textContent='Enter a valid tracking number without spaces or punctuation.';return}status.replaceChildren();const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open '+carrier.value+' tracking';status.append(link)}}
function sellerSetupSteps(profile,rows){return [{label:'Choose a public shop name',done:!!profile?.display_name?.trim()},{label:'Describe your shop and specialty',done:!!profile?.bio?.trim()&&!!profile?.specialty?.trim()},{label:'Add a profile picture',done:!!profile?.avatar_path},{label:'Publish your first part',done:rows.length>0}]}
async function sellerSetup(){
 if(!requireUser())return;
 const uid=user.id;show('Seller setup');const target=document.createElement('section');content.append(target);
 const active=()=>target.isConnected&&user?.id===uid;
 line(target,'Create your public shop. No payment or payout setup is required for this preview.');
 try{
 const profile=unwrap(await db.from('seller_profiles').select('display_name,bio,specialty,avatar_path').eq('user_id',uid).maybeSingle());
 const rows=unwrap(await db.from('listings').select('id').eq('user_id',uid).limit(1));
 if(!active())return;
 const steps=sellerSetupSteps(profile,rows),count=steps.filter(x=>x.done).length;
 const progress=document.createElement('progress');progress.max=steps.length;progress.value=count;progress.setAttribute('aria-label','Shop setup progress');target.append(progress);
 line(target,count+' of '+steps.length+' shop setup steps complete');
 for(const step of steps)line(target,(step.done?'✓ ':'○ ')+step.label);
 const form=document.createElement('form'),status=document.createElement('p');status.setAttribute('role','status');
 function field(label,key,max,multi=false){const wrap=document.createElement('label'),input=document.createElement(multi?'textarea':'input');wrap.textContent=label;input.value=profile?.[key]||'';input.required=true;input.maxLength=max;wrap.append(input);form.append(wrap);return input}
 const name=field('Public shop name','display_name',40),specialty=field('Parts specialty','specialty',80),bio=field('About your shop','bio',500,true);
 const save=document.createElement('button');save.textContent='Save shop details';form.append(save,status);target.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(!active()||!form.reportValidity())return;
 const fields={user_id:uid,display_name:name.value.trim(),specialty:specialty.value.trim(),bio:bio.value.trim()};
 if(!fields.display_name||!fields.specialty||!fields.bio){status.textContent='Please complete all three fields.';return}
 save.disabled=true;try{unwrap(await db.from('seller_profiles').upsert(fields));if(active())await sellerSetup()}catch(e){if(active()){status.textContent='Unable to save shop details. Try again.';save.disabled=false}}};
 btn(target,'Add profile picture / preview shop',()=>{if(active())return sellerProfile(uid)});
 btn(target,'Publish your first part',()=>{if(active())openListingForm()});
 btn(target,'Manage inventory',()=>{if(active())sellerInventory()});btn(target,'Shipping preferences',()=>{if(active())sellerShippingPreferences()});btn(target,'Plan shipping',()=>{if(active())shippingPlanner()});
 btn(target,'Refresh setup progress',()=>{if(active())return sellerSetup()});
 line(target,'Setup completion does not indicate identity verification or payment approval.');
 }catch(e){if(active())line(target,'Unable to load setup. Please try again.')}
}
function filterInventory(rows,mode,query){const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);return rows.filter(p=>(mode==='all'||(mode==='sold'?!!p.sold:!p.sold))&&terms.every(t=>[p.title,p.brand,p.category,p.fitment,p.condition].join(' ').toLowerCase().includes(t)))}
async function sellerInventory(){
 if(!requireUser())return;
 const uid=user.id;show('My inventory');
 const target=document.createElement('section');content.append(target);
 const active=()=>target.isConnected&&user?.id===uid;
 const status=document.createElement('p');status.setAttribute('role','status');target.append(status);
 const search=document.createElement('input');search.type='search';search.placeholder='Search your parts';search.setAttribute('aria-label','Search inventory');
 const mode=document.createElement('select');mode.setAttribute('aria-label','Inventory status');
 for(const [v,l] of [['all','All listings'],['active','Available'],['sold','Sold']])mode.add(new Option(l,v));
 target.append(search,mode);
 btn(target,'Add a listing',()=>{if(active())openListingForm()});
 const summary=document.createElement('p'),list=document.createElement('div');target.append(summary,list);
 let rows=[],sequence=0;
 function draw(){
  if(!active())return;
  list.replaceChildren();
  const filtered=filterInventory(rows,mode.value,search.value);
  const available=rows.filter(p=>!p.sold);
  const value=available.reduce((n,p)=>n+(Number.isFinite(Number(p.price))?Number(p.price):0),0);
  summary.textContent=available.length+' available · '+(rows.length-available.length)+' sold · $'+value.toFixed(2)+' active listing value';
  if(!filtered.length){line(list,rows.length?'No listings match this filter.':'You have not published any parts yet.');return;}
  for(const p of filtered){
   const card=document.createElement('article');card.className='inventory-card';
   const title=document.createElement('h3');title.textContent=p.title||'Untitled listing';card.append(title);
   line(card,[p.brand,p.category,p.condition].filter(Boolean).join(' · ')||'Part listing');
   line(card,'$'+Number(p.price||0).toFixed(2)+(p.sold?' · SOLD':' · AVAILABLE'));
   if(p.fitment)line(card,'Fitment: '+p.fitment);
   btn(card,'View listing',()=>{if(active())view(p.id)});
   btn(card,p.sold?'Mark available':'Mark sold',async()=>{
    if(!active())return;
    if(!confirm(p.sold?'Reopen this listing?':'Mark this listing as sold?'))return;
    const result=unwrap(await db.from('listings').update({sold:!p.sold}).eq('id',p.id).eq('user_id',uid).select('id').maybeSingle());
    if(!result)throw Error('Listing was not updated. Refresh and try again.');
    cache.clear();await load();
   });
   list.append(card);
  }
 }
 async function load(){
  const seq=++sequence;if(!active())return;
  status.textContent='Loading inventory…';
  try{
   const result=unwrap(await db.from('listings').select('id,user_id,title,price,brand,category,fitment,condition,sold,created_at').eq('user_id',uid).order('created_at',{ascending:false}).limit(100));
   if(!active()||seq!==sequence)return;
   rows=result||[];status.textContent=rows.length?'Inventory updated.':'';
   draw();
  }catch(e){if(active()&&seq===sequence)status.textContent=e.message||'Unable to load inventory.'}
 }
 search.addEventListener('input',draw);mode.addEventListener('change',draw);
 await load();
}
btn(header,'My profile',()=>{if(requireUser())return sellerProfile(user.id)}).classList.add('mobile-profile');window.openMobileProfile=()=>{show('Profile');const menu=document.createElement('div');menu.className='mobile-profile-menu';content.append(menu);btn(menu,user?'My seller profile':'Sign in / Register',()=>{if(requireUser())return sellerProfile(user.id)});btn(menu,'Seller setup',sellerSetup);btn(menu,'Shipping preferences',sellerShippingPreferences);btn(menu,'My inventory',sellerInventory);btn(menu,'Seller analytics',sellerAnalytics);btn(menu,'Track a package',trackPackage);btn(menu,'My orders',myOrders);btn(menu,'Shipping planner',shippingPlanner);btn(menu,'Buyer safety',buyerSafety);btn(menu,'My reports',myReports);btn(menu,'My garage',()=>{panel.hidden=true;product.hidden=true;openGarage()});btn(menu,'Offers',allOffers);btn(menu,'Recently viewed',()=>list('pp-recent','Recently viewed'));btn(menu,'Following',async()=>{if(!requireUser())return;show('Following');const target=document.createElement('div');content.append(target);const rows=unwrap(await db.from('seller_follows').select('seller').eq('follower',user.id).limit(100));if(!target.isConnected)return;if(!rows.length)line(target,'Follow sellers to find their shops here.');for(const s of rows){const profile=unwrap(await db.from('seller_profiles').select('display_name').eq('user_id',s.seller).maybeSingle());if(target.isConnected)btn(target,profile?.display_name||'Seller '+s.seller.slice(0,8),()=>sellerProfile(s.seller))}});btn(menu,'For you',recommendations);btn(menu,'Community builds',communityBuilds);btn(menu,'Notifications',()=>{show('Notifications');btn(content,'Open messages',messages);line(content,'Enable alerts on this device. On iPhone, install PartsPlug to your Home Screen first.');btn(content,'Enable background push',async()=>{if(!requireUser())return;try{if(!navigator.serviceWorker||!window.PushManager)throw Error('Install PartsPlug or use a browser supporting Web Push.');const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Notification permission was not granted.');const config=unwrap(await db.functions.invoke('marketplace-push',{body:{action:'config'}}));const reg=await navigator.serviceWorker.ready;const key=Uint8Array.from(atob(config.publicKey.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(config.publicKey.length/4)*4,'=')),c=>c.charCodeAt(0));const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});unwrap(await db.from('push_subscriptions').upsert({user_id:user.id,endpoint:sub.endpoint,subscription:sub.toJSON()}));line(content,'Background subscription saved.')}catch(e){line(content,e.message||'Unable to enable background push.')}});btn(content,'Disable background push',async()=>{if(!requireUser())return;try{const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();if(sub){unwrap(await db.from('push_subscriptions').delete().eq('user_id',user.id).eq('endpoint',sub.endpoint));await sub.unsubscribe()}line(content,'Background push disabled on this device.')}catch(e){line(content,e.message)}});btn(content,'Enable device notifications',async()=>{if(!('Notification' in window)){line(content,'This browser does not support device notifications.');return}const permission=await Notification.requestPermission();line(content,permission==='granted'?'Device notifications enabled while the site is running.':'Device notifications not enabled.')})});btn(menu,'Account',()=>$('accountButton').click());btn(menu,'Settings',()=>$('openSettings').click());btn(menu,'Install app',()=>$('appDownload').click())};window.openMobileHome=(search=false)=>{panel.hidden=true;product.hidden=true;marketMode('all');if(search){$('search').scrollIntoView({block:'center'});$('search').focus()}};
const soldPhoto1=photo;photo=p=>soldPhoto1(p)+(p.sold?'<span style="position:absolute;top:8px;left:8px;background:#111;color:white;padding:5px 9px;font-weight:bold">SOLD</span>':'');

function saleEditor(parent,p){const form=document.createElement('form');form.className='sale-editor';const label=document.createElement('label');label.textContent='Sale price ($)';const input=document.createElement('input');input.type='number';input.min='0.01';input.step='0.01';input.required=true;input.max=(Number(p.original_price||p.price)-.01).toFixed(2);input.value=p.original_price?p.price:'';label.append(input);const submit=document.createElement('button');submit.textContent=p.original_price?'Update sale':'Put on sale';const note=document.createElement('small');form.append(label,submit,note);parent.append(form);async function change(price,original_price){unwrap(await db.from('listings').update({price,original_price}).eq('id',p.id).eq('user_id',user.id).eq('sold',false).select('id').single());cache.clear();await view(p.id)}form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await change(Number(input.value),Number(p.original_price||p.price))}catch(e){note.textContent=e.message}finally{submit.disabled=false}};if(p.original_price)btn(form,'End sale',()=>change(Number(p.original_price),null))}
const salePhoto1=photo;photo=p=>salePhoto1(p)+(p.original_price&&!p.sold?'<span class="sale-tag">'+Math.round(100*(1-p.price/p.original_price))+'% OFF</span>':'');

function sponsoredPreview(){show('Sponsored listings');line(content,'Featured demo listings · no paid placements');const grid=document.createElement('div');grid.className='grid seller-grid';content.append(grid);for(const p of samples.filter((p,i)=>i%3===0).slice(0,8)){const a=document.createElement('article');const im=document.createElement('div');im.className='photo';im.innerHTML=photo(p);a.append(im);const tag=document.createElement('small');tag.className='sponsor-label';tag.textContent='Sponsored · Demo';a.append(tag);line(a,p.title);line(a,'$'+Number(p.price).toFixed(2));btn(a,'View item',()=>{if(!parts.some(x=>x.id===p.id))parts.push(p);view(p.id)});grid.append(a)}}
{const featured=document.createElement('section');featured.className='featured-strip';const ft=document.createElement('strong');ft.textContent='Sponsored listings';featured.append(ft);const sub=document.createElement('small');sub.textContent='Demo placements';featured.append(sub);btn(featured,'View featured parts',sponsoredPreview);}
const priorViewSponsored=view;view=async id=>{await priorViewSponsored(id);const p=parts.find(x=>x.id===id);if(!p||p.demo||p.sold||p.user_id!==user?.id)return;const area=document.createElement('section');area.className='sale-editor';line(area,'Promote your listing');line(area,'Preview sponsored placement. Paid promotion is not active.');btn(area,'Preview promotion',()=>{show('Promotion preview');line(content,p.title);line(content,'Sponsored placement preview · no charge');btn(content,'Back to listing',()=>view(id))});document.getElementById('productPage').append(area)};
const galleryView=view;let gallerySeq=0;view=async id=>{const seq=++gallerySeq;await galleryView(id);if(seq!==gallerySeq||product.hidden)return;const p=parts.find(x=>x.id===id);if(!p||p.demo)return;const result=await db.from('listings').select('photo_path,extra_photos').eq('id',id).maybeSingle();if(result.error||!result.data||seq!==gallerySeq||product.hidden)return;const paths=[result.data.photo_path,...result.data.extra_photos].filter(Boolean);if(paths.length<2)return;const target=product.querySelector('.product-photo');if(!target)return;const strip=document.createElement('div');strip.className='photo-strip';strip.setAttribute('aria-label','Listing photos');for(const [i,path] of paths.entries()){const img=document.createElement('img');img.src=db.storage.from('listing-photos').getPublicUrl(path).data.publicUrl;img.alt='Part photo '+(i+1);img.loading=i?'lazy':'eager';strip.append(img)}const controls=document.createElement('div');controls.className='photo-controls';paths.forEach((_,i)=>btn(controls,String(i+1),()=>strip.scrollTo({left:i*strip.clientWidth,behavior:'smooth'})));target.replaceChildren(strip,controls)};async function communityBuilds(){
 show('Community builds');
 const target=document.createElement('div');content.append(target);
 btn(target,'Publish a build',()=>{
  if(!requireUser())return;
  const owner=user.id,form=document.createElement('form');
  const title=document.createElement('input'),vehicle=document.createElement('input'),description=document.createElement('textarea');
  const photos=document.createElement('input'),submit=document.createElement('button'),status=document.createElement('p');
  title.placeholder='Build name';title.maxLength=60;title.required=true;title.setAttribute('aria-label','Build name');
  vehicle.placeholder='Year, make and model';vehicle.maxLength=120;vehicle.required=true;vehicle.setAttribute('aria-label','Vehicle');
  description.placeholder='Describe your modifications';description.maxLength=1500;description.setAttribute('aria-label','Modifications');
  photos.type='file';photos.accept='image/jpeg,image/png,image/webp,image/avif';photos.multiple=true;photos.setAttribute('aria-label','Build photos');
  submit.textContent='Publish build';line(form,'Add up to 5 photos (JPEG, PNG, WebP or AVIF). Photos are compressed before upload. Never include your VIN, address or plate number.');
  form.append(title,vehicle,description,photos,submit,status);target.prepend(form);
  form.onsubmit=async e=>{
   e.preventDefault();if(user?.id!==owner)return;
   const selected=Array.from(photos.files||[]);
   if(!title.value.trim()||!vehicle.value.trim()){status.textContent='Enter a build name and vehicle.';return}
   if(selected.length>5){status.textContent='Choose no more than five photos.';return}
   if(selected.some(f=>!/^image\/(jpeg|png|webp|avif)$/.test(f.type)||f.size>12*1024*1024)){status.textContent='Use JPEG, PNG, WebP or AVIF images under 12 MB each.';return}
   submit.disabled=true;const paths=[];
   try{
    for(const photo of selected){if(user?.id!==owner)throw Error('Account changed. Sign in again.');paths.push(await upload('community-build-photos',photo,owner))}
    if(user?.id!==owner)throw Error('Account changed. Sign in again.');
    unwrap(await db.from('community_builds').insert({title:title.value.trim(),vehicle:vehicle.value.trim(),description:description.value.trim(),photo_paths:paths}));
    await communityBuilds();
   }catch(e){
    if(paths.length)try{unwrap(await db.storage.from('community-build-photos').remove(paths))}catch{}
    status.textContent=e.message||'Could not publish build.';submit.disabled=false;
   }
  };
 });
 const search=document.createElement('input');search.type='search';search.placeholder='Search builds by car or modification';search.setAttribute('aria-label','Search community builds');target.append(search);
 const results=document.createElement('section');target.append(results);
 let rows;
 try{rows=unwrap(await db.from('community_builds').select('id,owner,title,vehicle,description,photo_paths,created_at').order('created_at',{ascending:false}).limit(50))}
 catch(e){line(results,e.message||'Unable to load community builds.');return}
 if(!target.isConnected)return;
 const empty=document.createElement('p');results.append(empty);const cards=[];
 function filterBuilds(){
  const terms=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);let count=0;
  for(const {card,haystack} of cards){card.hidden=!terms.every(term=>haystack.includes(term));if(!card.hidden)count++}
  empty.textContent=count?'':rows.length?'No matching builds.':'Be the first to share your build.';empty.hidden=!!count;
 }
 search.addEventListener('input',filterBuilds);
 for(const b of rows){
  const card=document.createElement('article');card.className='community-build';
  const title=document.createElement('h3');title.textContent=b.title;card.append(title);
  line(card,b.vehicle);if(b.description)line(card,b.description);
  const gallery=document.createElement('div');gallery.className='community-build-gallery';
  gallery.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:10px 0';
  for(const path of (Array.isArray(b.photo_paths)?b.photo_paths:[]).slice(0,5)){
   const url=db.storage.from('community-build-photos').getPublicUrl(path).data?.publicUrl;
   if(!url)continue;
   const img=document.createElement('img');img.src=url;img.alt='Photo from '+b.title;img.loading='lazy';img.decoding='async';
   img.style.cssText='width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px';gallery.append(img);
  }
  if(gallery.childElementCount)card.append(gallery);
  btn(card,'View creator',()=>sellerProfile(b.owner));
  if(user?.id===b.owner)btn(card,'Edit build',()=>{
   const uid=user.id,form=document.createElement('form'),name=document.createElement('input'),v=document.createElement('input'),d=document.createElement('textarea'),save=document.createElement('button'),status=document.createElement('p');
   name.value=b.title;name.required=true;name.maxLength=60;name.setAttribute('aria-label','Build name');
   v.value=b.vehicle;v.required=true;v.maxLength=120;v.setAttribute('aria-label','Vehicle');
   d.value=b.description||'';d.maxLength=1500;d.setAttribute('aria-label','Modifications');save.textContent='Save changes';
   form.append(name,v,d,save,status);btn(form,'Cancel',()=>communityBuilds()).type='button';card.replaceChildren(form);
   form.onsubmit=async e=>{
    e.preventDefault();if(user?.id!==uid)return;
    const values={title:name.value.trim(),vehicle:v.value.trim(),description:d.value.trim()};
    if(!values.title||!values.vehicle){status.textContent='Enter a build name and vehicle.';return}
    save.disabled=true;
    try{const updated=unwrap(await db.from('community_builds').update(values).eq('id',b.id).eq('owner',uid).select('id').maybeSingle());if(!updated)throw Error('Build could not be updated.');await communityBuilds()}
    catch(e){status.textContent=e.message;save.disabled=false}
   };
  });
  if(user?.id===b.owner)btn(card,'Remove build',async()=>{
   if(!confirm('Remove this public build and its photos?'))return;
   const paths=Array.isArray(b.photo_paths)?b.photo_paths:[];
   unwrap(await db.from('community_builds').delete().eq('id',b.id).eq('owner',user.id));
   if(paths.length)try{unwrap(await db.storage.from('community-build-photos').remove(paths))}catch{}
   await communityBuilds();
  });
  results.append(card);cards.push({card,haystack:[b.title,b.vehicle,b.description].join(' ').toLowerCase()});
 }
 filterBuilds();
}
btn(bar,'Community',communityBuilds);const reportView=view;view=async id=>{await reportView(id);const p=parts.find(x=>x.id===id);if(!p||p.demo||p.user_id===user?.id||product.hidden)return;const area=document.createElement('section');btn(area,'Buyer safety tips',buyerSafety);btn(area,'Report listing',()=>{if(!requireUser())return;const form=document.createElement('form');const reason=document.createElement('select');reason.setAttribute('aria-label','Report reason');for(const r of ['suspected scam','prohibited item','misleading listing','other'])reason.add(new Option(r,r));const details=document.createElement('textarea');details.maxLength=1000;details.placeholder='Optional details';const submit=document.createElement('button');submit.textContent='Submit report';const status=document.createElement('p');form.append(reason,details,submit,status);area.replaceChildren(form);form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{unwrap(await db.from('listing_reports').insert({listing_id:id,reason:reason.value,details:details.value.trim()}));area.textContent='Report submitted. It is not an automatic removal.';btn(area,'View my reports',myReports)}catch(e){status.textContent=e.message;submit.disabled=false}}});product.append(area)};$('modelFilter')?.addEventListener('change',()=>page(true));$('brand').addEventListener('change',()=>page(true));$('category').addEventListener('change',()=>page(true));window.refreshMarketplace=async()=>{cache.clear();clearTimeout(timer);return await page(true)};window.loadNextMarketplace=()=>page();
const editListingView = view;
let editListingViewSequence = 0;
view = async id => {
  const sequence = ++editListingViewSequence;
  await editListingView(id);
  if (sequence !== editListingViewSequence || product.hidden) return;
  const item = parts.find(part => part.id === id);
  if (!item || item.demo || item.sold || item.user_id !== user?.id) return;
  const info = product.querySelector('.product-info');
  if (!info) return;
  const edit = btn(info, 'Edit listing', () => {
    if (user?.id === item.user_id) openListingForm(item);
  });
  edit.dataset.editListing = id;
};


async function myOrders(){
 if(!requireUser())return;
 const uid=user.id;
 show('My orders');
 const target=document.createElement('section');content.append(target);
 line(target,'Test orders only. No real payments or shipping labels are purchased.');
 const status=document.createElement('p');status.setAttribute('role','status');target.append(status);
 const list=document.createElement('div');target.append(list);
 let filter='all', sequence=0;
 function orderMatches(o,query,state){const q=query.trim().toLowerCase();return (state==='all'||o.status===state)&&[o.id,o.carrier,o.tracking_number,o.status].some(v=>String(v||'').toLowerCase().includes(q))}
 const search=document.createElement('input'),state=document.createElement('select');
 search.type='search';search.placeholder='Order ID, carrier or tracking';search.setAttribute('aria-label','Search recent orders');
 state.setAttribute('aria-label','Order status');for(const v of ['all','paid','shipped','delivered','refunded','cancelled'])state.add(new Option(v==='all'?'All statuses':v,v));
 target.insertBefore(search,list);target.insertBefore(state,list);
 const cards=new Map();
 const exportOrders=()=>{
 if(user?.id!==uid||!target.isConnected)return;
 const rows=[...cards.values()].filter(o=>orderMatches(o,search.value,state.value));
 const cell=v=>{let t=String(v??'');if(/^[\s]*[=+@-]/.test(t)||/^[\t\r\n]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"'};
 const columns=['order_id','role','status','amount_cents','currency','carrier','tracking_number','created_at'];
 const csv=[columns,...rows.map(o=>[o.id,o.buyer_id===uid?'purchase':'sale',o.status,o.amount_cents,o.currency||'USD',o.carrier,o.tracking_number,o.created_at])].map(row=>row.map(cell).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='partsplug-test-orders.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 const exportButton=btn(target,'Export matching test orders (CSV)',exportOrders);
 target.insertBefore(exportButton,list);

 const applyFilters=()=>{let count=0;for(const [card,order] of cards){const visible=orderMatches(order,search.value,state.value);card.hidden=!visible;card.style.display=visible?'':'none';if(visible)count++}status.textContent=count+' matching orders (up to 50 recent orders).'};
 search.addEventListener('input',applyFilters);state.addEventListener('change',applyFilters);
 const links={UPS:'https://www.ups.com/track?tracknum=',USPS:'https://tools.usps.com/go/TrackConfirmAction?tLabels=',FedEx:'https://www.fedex.com/fedextrack/?trknbr=',DHL:'https://www.dhl.com/us-en/home/tracking.html?tracking-id='};
 function tracking(o){return Object.prototype.hasOwnProperty.call(links,o.carrier)&&/^[A-Za-z0-9]{8,40}$/.test(o.tracking_number||'')?links[o.carrier]+encodeURIComponent(o.tracking_number):null}
 async function load(){
 const seq=++sequence;cards.clear();list.replaceChildren();status.textContent='Loading orders…';
 try{
 let q=db.from('marketplace_orders').select('id,listing_id,buyer_id,seller_id,amount_cents,currency,status,carrier,tracking_number,created_at').order('created_at',{ascending:false}).limit(50);
 if(filter==='buy')q=q.eq('buyer_id',uid);if(filter==='sell')q=q.eq('seller_id',uid);
 const rows=unwrap(await q);
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 status.textContent=rows.length?'Showing up to 50 recent orders.':'No orders yet.';
 for(const o of rows){
 if(o.buyer_id!==uid&&o.seller_id!==uid)continue;
 const card=document.createElement('article');card.className='offer-card';list.append(card);cards.set(card,o);applyFilters();
 line(card,(o.buyer_id===uid?'Purchase':'Sale')+' · '+o.id.slice(0,8));
 line(card,new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(o.amount_cents/100)+' · '+o.status);
 line(card,new Date(o.created_at).toLocaleDateString());
 const summary='PartsPlug test order\nOrder: '+o.id+'\nStatus: '+o.status+'\nAmount: '+new Intl.NumberFormat('en-US',{style:'currency',currency:o.currency||'USD'}).format(o.amount_cents/100)+'\nCarrier: '+(o.carrier||'Not assigned')+'\nTracking: '+(o.tracking_number||'Not assigned');
 btn(card,'Save order receipt',()=>{
 if(user?.id!==uid)return;
 const blob=new Blob([summary],{type:'text/plain;charset=utf-8'});
 const receiptURL=URL.createObjectURL(blob);
 const link=document.createElement('a');link.href=receiptURL;link.download='partsplug-test-order-'+o.id+'.txt';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(receiptURL),30000);
 });


 btn(card,'Share test order receipt',async()=>{
 if(user?.id!==uid)return;
 const notice=document.createElement('p');notice.setAttribute('role','status');card.append(notice);
 try{
 if(typeof navigator.share==='function'){await navigator.share({title:'PartsPlug test order',text:summary});notice.textContent='Receipt shared.';return}
 if(navigator.clipboard&&typeof navigator.clipboard.writeText==='function'){await navigator.clipboard.writeText(summary);notice.textContent='Receipt copied.';return}
 notice.textContent='Sharing unavailable. Use Save order receipt instead.';
 }catch(e){notice.textContent=e?.name==='AbortError'?'Sharing cancelled.':'Unable to share. Use Save order receipt instead.'}
 });
 const url=tracking(o);
 if(url){line(card,o.carrier+' · '+o.tracking_number);const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Track on carrier website';card.append(a)}
 else line(card,'Tracking not available yet.');

 // Seller fulfillment uses the participant-checked Supabase RPC.
 if(o.seller_id===uid&&o.status==='paid'){
  const ship=document.createElement('form');ship.className='shipping-fulfillment';
  const carrier=document.createElement('select');carrier.setAttribute('aria-label','Shipping carrier');
  for(const name of ['UPS','USPS','FedEx','DHL'])carrier.add(new Option(name,name));
  const trackingNumber=document.createElement('input');trackingNumber.type='text';trackingNumber.required=true;trackingNumber.minLength=8;trackingNumber.maxLength=40;trackingNumber.pattern='[A-Za-z0-9]{8,40}';trackingNumber.placeholder='Tracking number';trackingNumber.setAttribute('aria-label','Tracking number');
  const submit=document.createElement('button');submit.type='submit';submit.textContent='Mark shipped (test order)';
  const notice=document.createElement('p');notice.setAttribute('role','status');ship.append(carrier,trackingNumber,submit,notice);card.append(ship);
  ship.onsubmit=async event=>{
   event.preventDefault();
   if(user?.id!==uid||seq!==sequence||!target.isConnected)return;
   const value=trackingNumber.value.trim();
   if(!/^[A-Za-z0-9]{8,40}$/.test(value)){notice.textContent='Enter 8–40 letters or numbers.';return}
   submit.disabled=true;notice.textContent='Saving shipment…';
   try{
    unwrap(await db.rpc('ship_test_order',{p_order:o.id,p_carrier:carrier.value,p_tracking:value}));
    if(user?.id===uid&&target.isConnected&&seq===sequence){notice.textContent='Shipment saved. The buyer can now open carrier tracking.';await load()}
   }catch(error){if(target.isConnected&&user?.id===uid&&seq===sequence){notice.textContent=error.message||'Unable to mark shipped. Refresh and retry.';submit.disabled=false}}
  };
 }
 if(['paid','shipped','delivered','refunded','cancelled'].includes(o.status)){
 const area=document.createElement('section');card.append(area);
 try{
 const dispute=unwrap(await db.from('test_order_disputes').select('reason,details,status,created_at,resolution_note,resolved_at').eq('order_id',o.id).maybeSingle());
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 if(dispute){
 line(area,'Test dispute: '+dispute.status);line(area,dispute.reason.replace(/_/g,' '));line(area,dispute.details);
 if(['resolved','declined'].includes(dispute.status)&&dispute.resolution_note){line(area,'Decision: '+dispute.resolution_note);if(dispute.resolved_at)line(area,'Decided '+new Date(dispute.resolved_at).toLocaleString());line(area,'Test decision only; no funds moved.');}

 const notes=document.createElement('section');area.append(notes);line(notes,'Evidence and responses');
 try{
 const entries=unwrap(await db.from('test_dispute_notes').select('author_id,body,created_at').eq('order_id',o.id).order('created_at',{ascending:false}).limit(50));
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 for(const entry of entries){line(notes,(entry.author_id===o.buyer_id?'Buyer':'Seller')+' · '+new Date(entry.created_at).toLocaleString());line(notes,entry.body)}
 if(!entries.length)line(notes,'No additional evidence yet.');
 // Export the participant-visible dispute record without uploading private evidence.
 const exportRecord=()=>{
 if(user?.id!==uid||seq!==sequence||!target.isConnected)return;
 const record={type:'PartsPlug test dispute',order_id:o.id,status:dispute.status,reason:dispute.reason,details:dispute.details,opened_at:dispute.created_at,resolution:dispute.resolution_note||null,resolved_at:dispute.resolved_at||null,notes:entries.map(entry=>({role:entry.author_id===o.buyer_id?'Buyer':'Seller',body:entry.body,created_at:entry.created_at})),note_limit:50};
 const blob=new Blob([JSON.stringify(record,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');a.href=url;a.download='partsplug-test-dispute-'+o.id+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 line(notes,'Save a private copy of this test dispute and up to 50 recent responses. Keep the file secure.');
 btn(notes,'Export dispute record',exportRecord);

 if(['open','reviewing'].includes(dispute.status)){
 const form=document.createElement('form'),body=document.createElement('textarea'),save=document.createElement('button'),notice=document.createElement('p');
 body.required=true;body.minLength=10;body.maxLength=2000;body.placeholder='Add written evidence or a response';body.setAttribute('aria-label','Dispute evidence');save.textContent='Add response';notice.setAttribute('role','status');form.append(body,save,notice);notes.append(form);
 form.onsubmit=async e=>{e.preventDefault();const value=body.value.trim();if(user?.id!==uid||seq!==sequence||!target.isConnected)return;if(value.length<10||value.length>2000){notice.textContent='Enter 10–2000 characters.';return}save.disabled=true;try{unwrap(await db.from('test_dispute_notes').insert({order_id:o.id,body:value}));if(target.isConnected&&user?.id===uid&&seq===sequence)await load()}catch(e){notice.textContent='Unable to save response. Refresh before retrying.';save.disabled=false}};
 }
 }catch(e){line(notes,'Evidence unavailable. Refresh to retry.')}
 }
 else if(o.buyer_id===uid&&['paid','shipped','delivered'].includes(o.status)){
 btn(area,'Request help / test refund',()=>{
 const form=document.createElement('form'),reason=document.createElement('select'),details=document.createElement('textarea'),save=document.createElement('button'),notice=document.createElement('p');
 reason.setAttribute('aria-label','Dispute reason');for(const [v,l] of [['not_received','Item not received'],['not_as_described','Not as described'],['damaged','Damaged item'],['other','Other']])reason.add(new Option(l,v));
 details.required=true;details.minLength=10;details.maxLength=2000;details.placeholder='Describe the issue (10–2000 characters)';details.setAttribute('aria-label','Dispute details');
 save.textContent='Submit test dispute';notice.setAttribute('role','status');area.replaceChildren();line(area,'Test request only. No money will be refunded.');form.append(reason,details,save,notice);area.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid||!form.reportValidity())return;save.disabled=true;try{unwrap(await db.from('test_order_disputes').insert({order_id:o.id,reason:reason.value,details:details.value.trim()}));if(target.isConnected&&user?.id===uid)await load()}catch(e){notice.textContent='Unable to submit dispute. Refresh to check its status.';save.disabled=false}};
 });
 }
 }catch(e){line(area,'Dispute status unavailable.')}
 }

 if(o.status==='delivered'){
 const reviewArea=document.createElement('section');card.append(reviewArea);
 try{
 const review=unwrap(await db.from('test_order_reviews').select('rating,body').eq('order_id',o.id).maybeSingle());
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 if(review){line(reviewArea,'Test review: '+review.rating+'/5');line(reviewArea,review.body)}
 else if(o.buyer_id===uid){
 const form=document.createElement('form'),rating=document.createElement('select'),body=document.createElement('textarea'),save=document.createElement('button'),notice=document.createElement('p');
 rating.setAttribute('aria-label','Rating');for(let n=5;n>=1;n--)rating.add(new Option(n+' stars',String(n)));
 body.maxLength=1000;body.placeholder='Describe your test purchase';body.setAttribute('aria-label','Review');save.textContent='Submit test review';notice.setAttribute('role','status');form.append(rating,body,save,notice);reviewArea.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid)return;save.disabled=true;try{unwrap(await db.from('test_order_reviews').insert({order_id:o.id,rating:Number(rating.value),body:body.value.trim()}));if(target.isConnected&&user?.id===uid)await load()}catch(e){notice.textContent='Unable to save review. Refresh to check if it already exists.';save.disabled=false}};
 }else line(reviewArea,'No test review yet.');
 }catch(e){line(reviewArea,'Review unavailable.')}
 }

 if(o.buyer_id===uid&&o.status==='shipped'){
 const notice=document.createElement('p');notice.setAttribute('role','status');
 const receive=btn(card,'Confirm test delivery',async()=>{
 if(user?.id!==uid||!confirm('Confirm that you received this test order?'))return;
 receive.disabled=true;
 try{unwrap(await db.rpc('confirm_test_delivery',{p_order:o.id}));if(target.isConnected&&user?.id===uid)await load()}
 catch(e){notice.textContent='Unable to confirm delivery. Try again.';receive.disabled=false}
 });card.append(notice);
 }

 if(o.seller_id===uid&&o.status==='paid'){
 const form=document.createElement('form'),carrier=document.createElement('select'),number=document.createElement('input'),submit=document.createElement('button'),notice=document.createElement('p');
 carrier.setAttribute('aria-label','Shipping carrier');for(const name of Object.keys(links))carrier.add(new Option(name,name));
 number.required=true;number.minLength=8;number.maxLength=40;number.pattern='[A-Za-z0-9]{8,40}';number.placeholder='Tracking number';number.setAttribute('aria-label','Tracking number');
 submit.textContent='Mark test order shipped';notice.setAttribute('role','status');form.append(carrier,number,submit,notice);card.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid||!form.reportValidity())return;submit.disabled=true;
 try{unwrap(await db.rpc('ship_test_order',{p_order:o.id,p_carrier:carrier.value,p_tracking:number.value.trim()}));if(target.isConnected&&user?.id===uid)await load()}
 catch(e){notice.textContent='Unable to save tracking. Please try again.';submit.disabled=false}};
 }

 }
 }catch(e){if(seq===sequence&&target.isConnected&&user?.id===uid)status.textContent='Unable to load orders. Try refreshing.'}
 }
 for(const [label,value] of [['All','all'],['Purchases','buy'],['Sales','sell']])btn(target,label,()=>{filter=value;return load()});
 btn(target,'Refresh orders',load);await load();
}
btn(header,'Orders',myOrders);
btn(header,'My profile',()=>{if(requireUser())return sellerProfile(user.id)}).classList.add('mobile-profile');window.openMobileProfile=()=>{show('Profile');const menu=document.createElement('div');menu.className='mobile-profile-menu';content.append(menu);btn(menu,user?'My seller profile':'Sign in / Register',()=>{if(requireUser())return sellerProfile(user.id)});btn(menu,'Seller setup',sellerSetup);btn(menu,'Track a package',trackPackage);btn(menu,'My orders',myOrders);btn(menu,'Shipping planner',shippingPlanner);btn(menu,'Buyer safety',buyerSafety);btn(menu,'My reports',myReports);btn(menu,'My garage',()=>{panel.hidden=true;product.hidden=true;openGarage()});btn(menu,'Offers',allOffers);btn(menu,'Recently viewed',()=>list('pp-recent','Recently viewed'));btn(menu,'Following',async()=>{if(!requireUser())return;show('Following');const target=document.createElement('div');content.append(target);const rows=unwrap(await db.from('seller_follows').select('seller').eq('follower',user.id).limit(100));if(!target.isConnected)return;if(!rows.length)line(target,'Follow sellers to find their shops here.');for(const s of rows){const profile=unwrap(await db.from('seller_profiles').select('display_name').eq('user_id',s.seller).maybeSingle());if(target.isConnected)btn(target,profile?.display_name||'Seller '+s.seller.slice(0,8),()=>sellerProfile(s.seller))}});btn(menu,'For you',recommendations);btn(menu,'Community builds',communityBuilds);btn(menu,'Notifications',()=>{show('Notifications');btn(content,'Open messages',messages);line(content,'Enable alerts on this device. On iPhone, install PartsPlug to your Home Screen first.');btn(content,'Enable background push',async()=>{if(!requireUser())return;try{if(!navigator.serviceWorker||!window.PushManager)throw Error('Install PartsPlug or use a browser supporting Web Push.');const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Notification permission was not granted.');const config=unwrap(await db.functions.invoke('marketplace-push',{body:{action:'config'}}));const reg=await navigator.serviceWorker.ready;const key=Uint8Array.from(atob(config.publicKey.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(config.publicKey.length/4)*4,'=')),c=>c.charCodeAt(0));const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});unwrap(await db.from('push_subscriptions').upsert({user_id:user.id,endpoint:sub.endpoint,subscription:sub.toJSON()}));line(content,'Background subscription saved.')}catch(e){line(content,e.message||'Unable to enable background push.')}});btn(content,'Disable background push',async()=>{if(!requireUser())return;try{const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();if(sub){unwrap(await db.from('push_subscriptions').delete().eq('user_id',user.id).eq('endpoint',sub.endpoint));await sub.unsubscribe()}line(content,'Background push disabled on this device.')}catch(e){line(content,e.message)}});btn(content,'Enable device notifications',async()=>{if(!('Notification' in window)){line(content,'This browser does not support device notifications.');return}const permission=await Notification.requestPermission();line(content,permission==='granted'?'Device notifications enabled while the site is running.':'Device notifications not enabled.')})});btn(menu,'Account',()=>$('accountButton').click());btn(menu,'Settings',()=>$('openSettings').click());btn(menu,'Install app',()=>$('appDownload').click())};window.openMobileHome=(search=false)=>{panel.hidden=true;product.hidden=true;marketMode('all');if(search){$('search').scrollIntoView({block:'center'});$('search').focus()}};
const soldPhoto2=photo;photo=p=>soldPhoto2(p)+(p.sold?'<span style="position:absolute;top:8px;left:8px;background:#111;color:white;padding:5px 9px;font-weight:bold">SOLD</span>':'');

function saleEditor(parent,p){const form=document.createElement('form');form.className='sale-editor';const label=document.createElement('label');label.textContent='Sale price ($)';const input=document.createElement('input');input.type='number';input.min='0.01';input.step='0.01';input.required=true;input.max=(Number(p.original_price||p.price)-.01).toFixed(2);input.value=p.original_price?p.price:'';label.append(input);const submit=document.createElement('button');submit.textContent=p.original_price?'Update sale':'Put on sale';const note=document.createElement('small');form.append(label,submit,note);parent.append(form);async function change(price,original_price){unwrap(await db.from('listings').update({price,original_price}).eq('id',p.id).eq('user_id',user.id).eq('sold',false).select('id').single());cache.clear();await view(p.id)}form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await change(Number(input.value),Number(p.original_price||p.price))}catch(e){note.textContent=e.message}finally{submit.disabled=false}};if(p.original_price)btn(form,'End sale',()=>change(Number(p.original_price),null))}
const salePhoto2=photo;photo=p=>salePhoto2(p)+(p.original_price&&!p.sold?'<span class="sale-tag">'+Math.round(100*(1-p.price/p.original_price))+'% OFF</span>':'');

function sponsoredPreview(){show('Sponsored listings');line(content,'Featured demo listings · no paid placements');const grid=document.createElement('div');grid.className='grid seller-grid';content.append(grid);for(const p of samples.filter((p,i)=>i%3===0).slice(0,8)){const a=document.createElement('article');const im=document.createElement('div');im.className='photo';im.innerHTML=photo(p);a.append(im);const tag=document.createElement('small');tag.className='sponsor-label';tag.textContent='Sponsored · Demo';a.append(tag);line(a,p.title);line(a,'$'+Number(p.price).toFixed(2));btn(a,'View item',()=>{if(!parts.some(x=>x.id===p.id))parts.push(p);view(p.id)});grid.append(a)}}
{const featured=document.createElement('section');featured.className='featured-strip';const ft=document.createElement('strong');ft.textContent='Sponsored listings';featured.append(ft);const sub=document.createElement('small');sub.textContent='Demo placements';featured.append(sub);btn(featured,'View featured parts',sponsoredPreview);}
const priorViewSponsored=view;view=async id=>{await priorViewSponsored(id);const p=parts.find(x=>x.id===id);if(!p||p.demo||p.sold||p.user_id!==user?.id)return;const area=document.createElement('section');area.className='sale-editor';line(area,'Promote your listing');line(area,'Preview sponsored placement. Paid promotion is not active.');btn(area,'Preview promotion',()=>{show('Promotion preview');line(content,p.title);line(content,'Sponsored placement preview · no charge');btn(content,'Back to listing',()=>view(id))});document.getElementById('productPage').append(area)};
const galleryView=view;let gallerySeq=0;view=async id=>{const seq=++gallerySeq;await galleryView(id);if(seq!==gallerySeq||product.hidden)return;const p=parts.find(x=>x.id===id);if(!p||p.demo)return;const result=await db.from('listings').select('photo_path,extra_photos').eq('id',id).maybeSingle();if(result.error||!result.data||seq!==gallerySeq||product.hidden)return;const paths=[result.data.photo_path,...result.data.extra_photos].filter(Boolean);if(paths.length<2)return;const target=product.querySelector('.product-photo');if(!target)return;const strip=document.createElement('div');strip.className='photo-strip';strip.setAttribute('aria-label','Listing photos');for(const [i,path] of paths.entries()){const img=document.createElement('img');img.src=db.storage.from('listing-photos').getPublicUrl(path).data.publicUrl;img.alt='Part photo '+(i+1);img.loading=i?'lazy':'eager';strip.append(img)}const controls=document.createElement('div');controls.className='photo-controls';paths.forEach((_,i)=>btn(controls,String(i+1),()=>strip.scrollTo({left:i*strip.clientWidth,behavior:'smooth'})));target.replaceChildren(strip,controls)};async function communityBuilds(){show('Community builds');const target=document.createElement('div');content.append(target);btn(target,'Publish a build',()=>{if(!requireUser())return;const form=document.createElement('form');const title=document.createElement('input'),vehicle=document.createElement('input'),description=document.createElement('textarea'),submit=document.createElement('button'),status=document.createElement('p');title.placeholder='Build name';title.maxLength=60;title.required=true;vehicle.placeholder='Year, make and model';vehicle.maxLength=120;vehicle.required=true;description.placeholder='Describe your modifications';description.maxLength=1500;submit.textContent='Publish publicly';line(form,'Only the text entered here will be public. Do not include your VIN, address or plate number.');form.append(title,vehicle,description,submit,status);target.prepend(form);form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{unwrap(await db.from('community_builds').insert({title:title.value.trim(),vehicle:vehicle.value.trim(),description:description.value.trim()}));await communityBuilds()}catch(e){status.textContent=e.message;submit.disabled=false}}});const search=document.createElement('input');search.type='search';search.placeholder='Search builds by car or modification';search.setAttribute('aria-label','Search community builds');target.append(search);const results=document.createElement('section');target.append(results);const rows=unwrap(await db.from('community_builds').select('*').order('created_at',{ascending:false}).limit(50));if(!target.isConnected)return;const empty=document.createElement('p');results.append(empty);const cards=[];function filterBuilds(){const terms=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);let count=0;for(const {card,haystack} of cards){card.hidden=!terms.every(term=>haystack.includes(term));if(!card.hidden)count++}empty.textContent=count?'':rows.length?'No matching builds.':'Be the first to share your build.';empty.hidden=!!count}search.addEventListener('input',filterBuilds);for(const b of rows){const card=document.createElement('article');card.className='community-build';const title=document.createElement('h3');title.textContent=b.title;card.append(title);line(card,b.vehicle);line(card,b.description);btn(card,'View creator',()=>sellerProfile(b.owner));if(user?.id===b.owner)btn(card,'Edit build',()=>{const uid=user.id;const form=document.createElement('form');const name=document.createElement('input'),vehicle=document.createElement('input'),description=document.createElement('textarea'),save=document.createElement('button'),status=document.createElement('p');name.value=b.title;name.required=true;name.maxLength=60;name.setAttribute('aria-label','Build name');vehicle.value=b.vehicle;vehicle.required=true;vehicle.maxLength=120;vehicle.setAttribute('aria-label','Vehicle');description.value=b.description||'';description.maxLength=1500;description.setAttribute('aria-label','Modifications');save.textContent='Save changes';form.append(name,vehicle,description,save,status);btn(form,'Cancel',()=>communityBuilds()).type='button';card.replaceChildren(form);form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid)return;const values={title:name.value.trim(),vehicle:vehicle.value.trim(),description:description.value.trim()};if(!values.title||!values.vehicle){status.textContent='Enter a build name and vehicle.';return}save.disabled=true;try{const updated=unwrap(await db.from('community_builds').update(values).eq('id',b.id).eq('owner',uid).select('id').maybeSingle());if(!updated)throw Error('Build could not be updated.');await communityBuilds()}catch(e){status.textContent=e.message;save.disabled=false}}});if(user?.id===b.owner)btn(card,'Remove build',async()=>{if(!confirm('Remove this public build?'))return;unwrap(await db.from('community_builds').delete().eq('id',b.id).eq('owner',user.id));await communityBuilds()});results.append(card);cards.push({card,haystack:[b.title,b.vehicle,b.description].join(' ').toLowerCase()})}filterBuilds()}btn(bar,'Community',communityBuilds);const reportView=view;view=async id=>{await reportView(id);const p=parts.find(x=>x.id===id);if(!p||p.demo||p.user_id===user?.id||product.hidden)return;const area=document.createElement('section');btn(area,'Buyer safety tips',buyerSafety);btn(area,'Report listing',()=>{if(!requireUser())return;const form=document.createElement('form');const reason=document.createElement('select');reason.setAttribute('aria-label','Report reason');for(const r of ['suspected scam','prohibited item','misleading listing','other'])reason.add(new Option(r,r));const details=document.createElement('textarea');details.maxLength=1000;details.placeholder='Optional details';const submit=document.createElement('button');submit.textContent='Submit report';const status=document.createElement('p');form.append(reason,details,submit,status);area.replaceChildren(form);form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{unwrap(await db.from('listing_reports').insert({listing_id:id,reason:reason.value,details:details.value.trim()}));area.textContent='Report submitted. It is not an automatic removal.';btn(area,'View my reports',myReports)}catch(e){status.textContent=e.message;submit.disabled=false}}});product.append(area)};$('modelFilter')?.addEventListener('change',()=>page(true));$('brand').addEventListener('change',()=>page(true));$('category').addEventListener('change',()=>page(true));window.refreshMarketplace=async()=>{cache.clear();clearTimeout(timer);return await page(true)};window.loadNextMarketplace=()=>page();
const editListingView = view;
let editListingViewSequence = 0;
view = async id => {
  const sequence = ++editListingViewSequence;
  await editListingView(id);
  if (sequence !== editListingViewSequence || product.hidden) return;
  const item = parts.find(part => part.id === id);
  if (!item || item.demo || item.sold || item.user_id !== user?.id) return;
  const info = product.querySelector('.product-info');
  if (!info) return;
  const edit = btn(info, 'Edit listing', () => {
    if (user?.id === item.user_id) openListingForm(item);
  });
  edit.dataset.editListing = id;
};


async function myOrders(){
 if(!requireUser())return;
 const uid=user.id;
 show('My orders');
 const target=document.createElement('section');content.append(target);
 line(target,'Test orders only. No real payments or shipping labels are purchased.');
 const status=document.createElement('p');status.setAttribute('role','status');target.append(status);
 const list=document.createElement('div');target.append(list);
 let filter='all', sequence=0;
 function orderMatches(o,query,state){const q=query.trim().toLowerCase();return (state==='all'||o.status===state)&&[o.id,o.carrier,o.tracking_number,o.status].some(v=>String(v||'').toLowerCase().includes(q))}
 const search=document.createElement('input'),state=document.createElement('select');
 search.type='search';search.placeholder='Order ID, carrier or tracking';search.setAttribute('aria-label','Search recent orders');
 state.setAttribute('aria-label','Order status');for(const v of ['all','paid','shipped','delivered','refunded','cancelled'])state.add(new Option(v==='all'?'All statuses':v,v));
 target.insertBefore(search,list);target.insertBefore(state,list);
 const cards=new Map();
 const exportOrders=()=>{
 if(user?.id!==uid||!target.isConnected)return;
 const rows=[...cards.values()].filter(o=>orderMatches(o,search.value,state.value));
 const cell=v=>{let t=String(v??'');if(/^[\s]*[=+@-]/.test(t)||/^[\t\r\n]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"'};
 const columns=['order_id','role','status','amount_cents','currency','carrier','tracking_number','created_at'];
 const csv=[columns,...rows.map(o=>[o.id,o.buyer_id===uid?'purchase':'sale',o.status,o.amount_cents,o.currency||'USD',o.carrier,o.tracking_number,o.created_at])].map(row=>row.map(cell).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='partsplug-test-orders.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 const exportButton=btn(target,'Export matching test orders (CSV)',exportOrders);
 target.insertBefore(exportButton,list);

 const applyFilters=()=>{let count=0;for(const [card,order] of cards){const visible=orderMatches(order,search.value,state.value);card.hidden=!visible;card.style.display=visible?'':'none';if(visible)count++}status.textContent=count+' matching orders (up to 50 recent orders).'};
 search.addEventListener('input',applyFilters);state.addEventListener('change',applyFilters);
 const links={UPS:'https://www.ups.com/track?tracknum=',USPS:'https://tools.usps.com/go/TrackConfirmAction?tLabels=',FedEx:'https://www.fedex.com/fedextrack/?trknbr=',DHL:'https://www.dhl.com/us-en/home/tracking.html?tracking-id='};
 function tracking(o){return Object.prototype.hasOwnProperty.call(links,o.carrier)&&/^[A-Za-z0-9]{8,40}$/.test(o.tracking_number||'')?links[o.carrier]+encodeURIComponent(o.tracking_number):null}
 async function load(){
 const seq=++sequence;cards.clear();list.replaceChildren();status.textContent='Loading orders…';
 try{
 let q=db.from('marketplace_orders').select('id,listing_id,buyer_id,seller_id,amount_cents,currency,status,carrier,tracking_number,created_at').order('created_at',{ascending:false}).limit(50);
 if(filter==='buy')q=q.eq('buyer_id',uid);if(filter==='sell')q=q.eq('seller_id',uid);
 const rows=unwrap(await q);
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 status.textContent=rows.length?'Showing up to 50 recent orders.':'No orders yet.';
 for(const o of rows){
 if(o.buyer_id!==uid&&o.seller_id!==uid)continue;
 const card=document.createElement('article');card.className='offer-card';list.append(card);cards.set(card,o);applyFilters();
 line(card,(o.buyer_id===uid?'Purchase':'Sale')+' · '+o.id.slice(0,8));
 line(card,new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(o.amount_cents/100)+' · '+o.status);
 line(card,new Date(o.created_at).toLocaleDateString());
 const summary='PartsPlug test order\nOrder: '+o.id+'\nStatus: '+o.status+'\nAmount: '+new Intl.NumberFormat('en-US',{style:'currency',currency:o.currency||'USD'}).format(o.amount_cents/100)+'\nCarrier: '+(o.carrier||'Not assigned')+'\nTracking: '+(o.tracking_number||'Not assigned');
 btn(card,'Save order receipt',()=>{
 if(user?.id!==uid)return;
 const blob=new Blob([summary],{type:'text/plain;charset=utf-8'});
 const receiptURL=URL.createObjectURL(blob);
 const link=document.createElement('a');link.href=receiptURL;link.download='partsplug-test-order-'+o.id+'.txt';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(receiptURL),30000);
 });


 btn(card,'Share test order receipt',async()=>{
 if(user?.id!==uid)return;
 const notice=document.createElement('p');notice.setAttribute('role','status');card.append(notice);
 try{
 if(typeof navigator.share==='function'){await navigator.share({title:'PartsPlug test order',text:summary});notice.textContent='Receipt shared.';return}
 if(navigator.clipboard&&typeof navigator.clipboard.writeText==='function'){await navigator.clipboard.writeText(summary);notice.textContent='Receipt copied.';return}
 notice.textContent='Sharing unavailable. Use Save order receipt instead.';
 }catch(e){notice.textContent=e?.name==='AbortError'?'Sharing cancelled.':'Unable to share. Use Save order receipt instead.'}
 });
 const url=tracking(o);
 if(url){line(card,o.carrier+' · '+o.tracking_number);const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Track on carrier website';card.append(a)}
 else line(card,'Tracking not available yet.');
 if(['paid','shipped','delivered','refunded','cancelled'].includes(o.status)){
 const area=document.createElement('section');card.append(area);
 try{
 const dispute=unwrap(await db.from('test_order_disputes').select('reason,details,status,created_at,resolution_note,resolved_at').eq('order_id',o.id).maybeSingle());
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 if(dispute){
 line(area,'Test dispute: '+dispute.status);line(area,dispute.reason.replace(/_/g,' '));line(area,dispute.details);
 if(['resolved','declined'].includes(dispute.status)&&dispute.resolution_note){line(area,'Decision: '+dispute.resolution_note);if(dispute.resolved_at)line(area,'Decided '+new Date(dispute.resolved_at).toLocaleString());line(area,'Test decision only; no funds moved.');}

 const notes=document.createElement('section');area.append(notes);line(notes,'Evidence and responses');
 try{
 const entries=unwrap(await db.from('test_dispute_notes').select('author_id,body,created_at').eq('order_id',o.id).order('created_at',{ascending:false}).limit(50));
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 for(const entry of entries){line(notes,(entry.author_id===o.buyer_id?'Buyer':'Seller')+' · '+new Date(entry.created_at).toLocaleString());line(notes,entry.body)}
 if(!entries.length)line(notes,'No additional evidence yet.');
 // Export the participant-visible dispute record without uploading private evidence.
 const exportRecord=()=>{
 if(user?.id!==uid||seq!==sequence||!target.isConnected)return;
 const record={type:'PartsPlug test dispute',order_id:o.id,status:dispute.status,reason:dispute.reason,details:dispute.details,opened_at:dispute.created_at,resolution:dispute.resolution_note||null,resolved_at:dispute.resolved_at||null,notes:entries.map(entry=>({role:entry.author_id===o.buyer_id?'Buyer':'Seller',body:entry.body,created_at:entry.created_at})),note_limit:50};
 const blob=new Blob([JSON.stringify(record,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');a.href=url;a.download='partsplug-test-dispute-'+o.id+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 line(notes,'Save a private copy of this test dispute and up to 50 recent responses. Keep the file secure.');
 btn(notes,'Export dispute record',exportRecord);

 if(['open','reviewing'].includes(dispute.status)){
 const form=document.createElement('form'),body=document.createElement('textarea'),save=document.createElement('button'),notice=document.createElement('p');
 body.required=true;body.minLength=10;body.maxLength=2000;body.placeholder='Add written evidence or a response';body.setAttribute('aria-label','Dispute evidence');save.textContent='Add response';notice.setAttribute('role','status');form.append(body,save,notice);notes.append(form);
 form.onsubmit=async e=>{e.preventDefault();const value=body.value.trim();if(user?.id!==uid||seq!==sequence||!target.isConnected)return;if(value.length<10||value.length>2000){notice.textContent='Enter 10–2000 characters.';return}save.disabled=true;try{unwrap(await db.from('test_dispute_notes').insert({order_id:o.id,body:value}));if(target.isConnected&&user?.id===uid&&seq===sequence)await load()}catch(e){notice.textContent='Unable to save response. Refresh before retrying.';save.disabled=false}};
 }
 }catch(e){line(notes,'Evidence unavailable. Refresh to retry.')}
 }
 else if(o.buyer_id===uid&&['paid','shipped','delivered'].includes(o.status)){
 btn(area,'Request help / test refund',()=>{
 const form=document.createElement('form'),reason=document.createElement('select'),details=document.createElement('textarea'),save=document.createElement('button'),notice=document.createElement('p');
 reason.setAttribute('aria-label','Dispute reason');for(const [v,l] of [['not_received','Item not received'],['not_as_described','Not as described'],['damaged','Damaged item'],['other','Other']])reason.add(new Option(l,v));
 details.required=true;details.minLength=10;details.maxLength=2000;details.placeholder='Describe the issue (10–2000 characters)';details.setAttribute('aria-label','Dispute details');
 save.textContent='Submit test dispute';notice.setAttribute('role','status');area.replaceChildren();line(area,'Test request only. No money will be refunded.');form.append(reason,details,save,notice);area.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid||!form.reportValidity())return;save.disabled=true;try{unwrap(await db.from('test_order_disputes').insert({order_id:o.id,reason:reason.value,details:details.value.trim()}));if(target.isConnected&&user?.id===uid)await load()}catch(e){notice.textContent='Unable to submit dispute. Refresh to check its status.';save.disabled=false}};
 });
 }
 }catch(e){line(area,'Dispute status unavailable.')}
 }

 if(o.status==='delivered'){
 const reviewArea=document.createElement('section');card.append(reviewArea);
 try{
 const review=unwrap(await db.from('test_order_reviews').select('rating,body').eq('order_id',o.id).maybeSingle());
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 if(review){line(reviewArea,'Test review: '+review.rating+'/5');line(reviewArea,review.body)}
 else if(o.buyer_id===uid){
 const form=document.createElement('form'),rating=document.createElement('select'),body=document.createElement('textarea'),save=document.createElement('button'),notice=document.createElement('p');
 rating.setAttribute('aria-label','Rating');for(let n=5;n>=1;n--)rating.add(new Option(n+' stars',String(n)));
 body.maxLength=1000;body.placeholder='Describe your test purchase';body.setAttribute('aria-label','Review');save.textContent='Submit test review';notice.setAttribute('role','status');form.append(rating,body,save,notice);reviewArea.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid)return;save.disabled=true;try{unwrap(await db.from('test_order_reviews').insert({order_id:o.id,rating:Number(rating.value),body:body.value.trim()}));if(target.isConnected&&user?.id===uid)await load()}catch(e){notice.textContent='Unable to save review. Refresh to check if it already exists.';save.disabled=false}};
 }else line(reviewArea,'No test review yet.');
 }catch(e){line(reviewArea,'Review unavailable.')}
 }

 if(o.buyer_id===uid&&o.status==='shipped'){
 const notice=document.createElement('p');notice.setAttribute('role','status');
 const receive=btn(card,'Confirm test delivery',async()=>{
 if(user?.id!==uid||!confirm('Confirm that you received this test order?'))return;
 receive.disabled=true;
 try{unwrap(await db.rpc('confirm_test_delivery',{p_order:o.id}));if(target.isConnected&&user?.id===uid)await load()}
 catch(e){notice.textContent='Unable to confirm delivery. Try again.';receive.disabled=false}
 });card.append(notice);
 }

 if(o.seller_id===uid&&o.status==='paid'){
 const form=document.createElement('form'),carrier=document.createElement('select'),number=document.createElement('input'),submit=document.createElement('button'),notice=document.createElement('p');
 carrier.setAttribute('aria-label','Shipping carrier');for(const name of Object.keys(links))carrier.add(new Option(name,name));
 number.required=true;number.minLength=8;number.maxLength=40;number.pattern='[A-Za-z0-9]{8,40}';number.placeholder='Tracking number';number.setAttribute('aria-label','Tracking number');
 submit.textContent='Mark test order shipped';notice.setAttribute('role','status');form.append(carrier,number,submit,notice);card.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid||!form.reportValidity())return;submit.disabled=true;
 try{unwrap(await db.rpc('ship_test_order',{p_order:o.id,p_carrier:carrier.value,p_tracking:number.value.trim()}));if(target.isConnected&&user?.id===uid)await load()}
 catch(e){notice.textContent='Unable to save tracking. Please try again.';submit.disabled=false}};
 }

 }
 }catch(e){if(seq===sequence&&target.isConnected&&user?.id===uid)status.textContent='Unable to load orders. Try refreshing.'}
 }
 for(const [label,value] of [['All','all'],['Purchases','buy'],['Sales','sell']])btn(target,label,()=>{filter=value;return load()});
 btn(target,'Refresh orders',load);await load();
}
btn(header,'Orders',myOrders);
})();+Number(p.price).toFixed(2));if(!p.sold)btn(card,'Edit listing',()=>{if(active())openListingForm(p)});btn(card,'View listing',()=>{if(!active())return;parts=[...parts.filter(x=>x.id!==p.id),{...p,photo:p.photo_path?db.storage.from('listing-photos').getPublicUrl(p.photo_path).data.publicUrl:''}];view(p.id)});list.append(card)}
 if(!filtered.length)line(list,'No matching listings.');
 }
 async function load(){const seq=++sequence;status.textContent='Loading inventory…';try{const result=unwrap(await db.from('listings').select('*').eq('user_id',uid).order('created_at',{ascending:false}).limit(100));if(!active()||seq!==sequence)return;rows=result;status.textContent=rows.length===100?'Showing latest 100 listings.':'Inventory loaded.';draw()}catch(e){if(active()&&seq===sequence)status.textContent='Unable to load inventory. Try refreshing.'}}
 search.addEventListener('input',draw);mode.addEventListener('change',draw);btn(target,'Refresh inventory',load);await load();
}
btn(header,'My inventory',sellerInventory);
function summarizeSellerOrders(rows,uid){const totals={paid:0,shipped:0,delivered:0,refunded:0,cancelled:0,gross:0};for(const o of rows){if(o.seller_id!==uid)continue;if(Object.prototype.hasOwnProperty.call(totals,o.status)&&o.status!=='gross')totals[o.status]++;if(['paid','shipped','delivered'].includes(o.status)&&o.currency==='USD'&&Number.isSafeInteger(o.amount_cents)&&o.amount_cents>=0)totals.gross+=o.amount_cents}return totals}
async function sellerAnalytics(){
 if(!requireUser())return;const uid=user.id;show('Seller analytics');const target=document.createElement('section');content.append(target);
 line(target,'Test sales only. Gross order value is not revenue, profit or a payout.');
 const status=document.createElement('p');status.setAttribute('role','status');target.append(status);const results=document.createElement('div');target.append(results);let sequence=0;
 async function load(){const seq=++sequence;status.textContent='Loading test sales…';results.replaceChildren();try{
 const rows=unwrap(await db.from('marketplace_orders').select('seller_id,status,currency,amount_cents').eq('seller_id',uid).order('created_at',{ascending:false}).limit(100));
 if(!target.isConnected||user?.id!==uid||seq!==sequence)return;
 const t=summarizeSellerOrders(rows,uid);status.textContent='Latest '+rows.length+' test sales (maximum 100).';
 line(results,'Awaiting shipment: '+t.paid);line(results,'Shipped: '+t.shipped);line(results,'Delivered: '+t.delivered);line(results,'Refunded: '+t.refunded);line(results,'Cancelled: '+t.cancelled);line(results,'Gross active USD test orders: 
function validShipping(carrier,days,domestic,pickup,freight){return ['UPS','USPS','FedEx','DHL','Other'].includes(carrier)&&Number.isInteger(days)&&days>=1&&days<=14&&(domestic||pickup||freight)}
async function sellerShippingPreferences(){
 if(!requireUser())return;
 const uid=user.id;show('Shipping preferences');const target=document.createElement('section');content.append(target);
 const active=()=>target.isConnected&&user?.id===uid;
 line(target,'Save your default fulfillment preferences. These do not set checkout prices or guarantee delivery dates.');
 try{
 const saved=unwrap(await db.from('seller_shipping_preferences').select('carrier,handling_days,domestic_shipping,local_pickup,freight').eq('user_id',uid).maybeSingle());if(!active())return;
 const form=document.createElement('form');
 function label(name,input){const l=document.createElement('label');l.textContent=name;l.append(input);form.append(l)}
 const carrier=document.createElement('select');for(const c of ['UPS','USPS','FedEx','DHL','Other'])carrier.add(new Option(c,c));carrier.value=saved?.carrier||'UPS';label('Preferred carrier',carrier);
 const days=document.createElement('input');days.type='number';days.min=1;days.max=14;days.step=1;days.required=true;days.value=saved?.handling_days||3;label('Handling time (days)',days);
 function check(name,value){const i=document.createElement('input');i.type='checkbox';i.checked=value;label(name,i);return i}
 const domestic=check('Domestic shipping',saved?.domestic_shipping??true),pickup=check('Local pickup',saved?.local_pickup??false),freight=check('Freight / oversized parts',saved?.freight??false);
 const submit=document.createElement('button'),status=document.createElement('p');submit.textContent='Save shipping preferences';status.setAttribute('role','status');form.append(submit,status);target.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(!active()||!form.reportValidity())return;const n=Number(days.value);if(!validShipping(carrier.value,n,domestic.checked,pickup.checked,freight.checked)){status.textContent='Select at least one fulfillment method and a valid handling time.';return}
 submit.disabled=true;try{unwrap(await db.from('seller_shipping_preferences').upsert({user_id:uid,carrier:carrier.value,handling_days:n,domestic_shipping:domestic.checked,local_pickup:pickup.checked,freight:freight.checked}));if(active())status.textContent='Shipping preferences saved.'}catch(e){if(active())status.textContent='Unable to save preferences. Try again.'}finally{submit.disabled=false}};
 btn(target,'Shipping planner',()=>{if(active())shippingPlanner()});
 }catch(e){if(active())line(target,'Unable to load shipping preferences. Please try again.')}
}
btn(header,'Shipping preferences',sellerShippingPreferences);
btn(header,'Seller setup',sellerSetup);
btn(header,'My profile',()=>{if(requireUser())return sellerProfile(user.id)}).classList.add('mobile-profile');window.openMobileProfile=()=>{show('Profile');const menu=document.createElement('div');menu.className='mobile-profile-menu';content.append(menu);btn(menu,user?'My seller profile':'Sign in / Register',()=>{if(requireUser())return sellerProfile(user.id)});btn(menu,'Seller setup',sellerSetup);btn(menu,'Track a package',trackPackage);btn(menu,'My orders',myOrders);btn(menu,'Shipping planner',shippingPlanner);btn(menu,'Buyer safety',buyerSafety);btn(menu,'My reports',myReports);btn(menu,'My garage',()=>{panel.hidden=true;product.hidden=true;openGarage()});btn(menu,'Offers',allOffers);btn(menu,'Recently viewed',()=>list('pp-recent','Recently viewed'));btn(menu,'Following',async()=>{if(!requireUser())return;show('Following');const target=document.createElement('div');content.append(target);const rows=unwrap(await db.from('seller_follows').select('seller').eq('follower',user.id).limit(100));if(!target.isConnected)return;if(!rows.length)line(target,'Follow sellers to find their shops here.');for(const s of rows){const profile=unwrap(await db.from('seller_profiles').select('display_name').eq('user_id',s.seller).maybeSingle());if(target.isConnected)btn(target,profile?.display_name||'Seller '+s.seller.slice(0,8),()=>sellerProfile(s.seller))}});btn(menu,'For you',recommendations);btn(menu,'Community builds',communityBuilds);btn(menu,'Notifications',()=>{show('Notifications');btn(content,'Open messages',messages);line(content,'Enable alerts on this device. On iPhone, install PartsPlug to your Home Screen first.');btn(content,'Enable background push',async()=>{if(!requireUser())return;try{if(!navigator.serviceWorker||!window.PushManager)throw Error('Install PartsPlug or use a browser supporting Web Push.');const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Notification permission was not granted.');const config=unwrap(await db.functions.invoke('marketplace-push',{body:{action:'config'}}));const reg=await navigator.serviceWorker.ready;const key=Uint8Array.from(atob(config.publicKey.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(config.publicKey.length/4)*4,'=')),c=>c.charCodeAt(0));const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});unwrap(await db.from('push_subscriptions').upsert({user_id:user.id,endpoint:sub.endpoint,subscription:sub.toJSON()}));line(content,'Background subscription saved.')}catch(e){line(content,e.message||'Unable to enable background push.')}});btn(content,'Disable background push',async()=>{if(!requireUser())return;try{const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();if(sub){unwrap(await db.from('push_subscriptions').delete().eq('user_id',user.id).eq('endpoint',sub.endpoint));await sub.unsubscribe()}line(content,'Background push disabled on this device.')}catch(e){line(content,e.message)}});btn(content,'Enable device notifications',async()=>{if(!('Notification' in window)){line(content,'This browser does not support device notifications.');return}const permission=await Notification.requestPermission();line(content,permission==='granted'?'Device notifications enabled while the site is running.':'Device notifications not enabled.')})});btn(menu,'Account',()=>$('accountButton').click());btn(menu,'Settings',()=>$('openSettings').click());btn(menu,'Install app',()=>$('appDownload').click())};window.openMobileHome=(search=false)=>{panel.hidden=true;product.hidden=true;marketMode('all');if(search){$('search').scrollIntoView({block:'center'});$('search').focus()}};
const soldPhoto3=photo;photo=p=>soldPhoto3(p)+(p.sold?'<span style="position:absolute;top:8px;left:8px;background:#111;color:white;padding:5px 9px;font-weight:bold">SOLD</span>':'');

function saleEditor(parent,p){const form=document.createElement('form');form.className='sale-editor';const label=document.createElement('label');label.textContent='Sale price ($)';const input=document.createElement('input');input.type='number';input.min='0.01';input.step='0.01';input.required=true;input.max=(Number(p.original_price||p.price)-.01).toFixed(2);input.value=p.original_price?p.price:'';label.append(input);const submit=document.createElement('button');submit.textContent=p.original_price?'Update sale':'Put on sale';const note=document.createElement('small');form.append(label,submit,note);parent.append(form);async function change(price,original_price){unwrap(await db.from('listings').update({price,original_price}).eq('id',p.id).eq('user_id',user.id).eq('sold',false).select('id').single());cache.clear();await view(p.id)}form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await change(Number(input.value),Number(p.original_price||p.price))}catch(e){note.textContent=e.message}finally{submit.disabled=false}};if(p.original_price)btn(form,'End sale',()=>change(Number(p.original_price),null))}
const salePhoto3=photo;photo=p=>salePhoto3(p)+(p.original_price&&!p.sold?'<span class="sale-tag">'+Math.round(100*(1-p.price/p.original_price))+'% OFF</span>':'');

function sponsoredPreview(){show('Sponsored listings');line(content,'Featured demo listings · no paid placements');const grid=document.createElement('div');grid.className='grid seller-grid';content.append(grid);for(const p of samples.filter((p,i)=>i%3===0).slice(0,8)){const a=document.createElement('article');const im=document.createElement('div');im.className='photo';im.innerHTML=photo(p);a.append(im);const tag=document.createElement('small');tag.className='sponsor-label';tag.textContent='Sponsored · Demo';a.append(tag);line(a,p.title);line(a,'$'+Number(p.price).toFixed(2));btn(a,'View item',()=>{if(!parts.some(x=>x.id===p.id))parts.push(p);view(p.id)});grid.append(a)}}
{const featured=document.createElement('section');featured.className='featured-strip';const ft=document.createElement('strong');ft.textContent='Sponsored listings';featured.append(ft);const sub=document.createElement('small');sub.textContent='Demo placements';featured.append(sub);btn(featured,'View featured parts',sponsoredPreview);}
const priorViewSponsored=view;view=async id=>{await priorViewSponsored(id);const p=parts.find(x=>x.id===id);if(!p||p.demo||p.sold||p.user_id!==user?.id)return;const area=document.createElement('section');area.className='sale-editor';line(area,'Promote your listing');line(area,'Preview sponsored placement. Paid promotion is not active.');btn(area,'Preview promotion',()=>{show('Promotion preview');line(content,p.title);line(content,'Sponsored placement preview · no charge');btn(content,'Back to listing',()=>view(id))});document.getElementById('productPage').append(area)};
const galleryView=view;let gallerySeq=0;view=async id=>{const seq=++gallerySeq;await galleryView(id);if(seq!==gallerySeq||product.hidden)return;const p=parts.find(x=>x.id===id);if(!p||p.demo)return;const result=await db.from('listings').select('photo_path,extra_photos').eq('id',id).maybeSingle();if(result.error||!result.data||seq!==gallerySeq||product.hidden)return;const paths=[result.data.photo_path,...result.data.extra_photos].filter(Boolean);if(paths.length<2)return;const target=product.querySelector('.product-photo');if(!target)return;const strip=document.createElement('div');strip.className='photo-strip';strip.setAttribute('aria-label','Listing photos');for(const [i,path] of paths.entries()){const img=document.createElement('img');img.src=db.storage.from('listing-photos').getPublicUrl(path).data.publicUrl;img.alt='Part photo '+(i+1);img.loading=i?'lazy':'eager';strip.append(img)}const controls=document.createElement('div');controls.className='photo-controls';paths.forEach((_,i)=>btn(controls,String(i+1),()=>strip.scrollTo({left:i*strip.clientWidth,behavior:'smooth'})));target.replaceChildren(strip,controls)};async function communityBuilds(){show('Community builds');const target=document.createElement('div');content.append(target);btn(target,'Publish a build',()=>{if(!requireUser())return;const form=document.createElement('form');const title=document.createElement('input'),vehicle=document.createElement('input'),description=document.createElement('textarea'),submit=document.createElement('button'),status=document.createElement('p');title.placeholder='Build name';title.maxLength=60;title.required=true;vehicle.placeholder='Year, make and model';vehicle.maxLength=120;vehicle.required=true;description.placeholder='Describe your modifications';description.maxLength=1500;submit.textContent='Publish publicly';line(form,'Only the text entered here will be public. Do not include your VIN, address or plate number.');form.append(title,vehicle,description,submit,status);target.prepend(form);form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{unwrap(await db.from('community_builds').insert({title:title.value.trim(),vehicle:vehicle.value.trim(),description:description.value.trim()}));await communityBuilds()}catch(e){status.textContent=e.message;submit.disabled=false}}});const search=document.createElement('input');search.type='search';search.placeholder='Search builds by car or modification';search.setAttribute('aria-label','Search community builds');target.append(search);const results=document.createElement('section');target.append(results);const rows=unwrap(await db.from('community_builds').select('*').order('created_at',{ascending:false}).limit(50));if(!target.isConnected)return;const empty=document.createElement('p');results.append(empty);const cards=[];function filterBuilds(){const terms=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);let count=0;for(const {card,haystack} of cards){card.hidden=!terms.every(term=>haystack.includes(term));if(!card.hidden)count++}empty.textContent=count?'':rows.length?'No matching builds.':'Be the first to share your build.';empty.hidden=!!count}search.addEventListener('input',filterBuilds);for(const b of rows){const card=document.createElement('article');card.className='community-build';const title=document.createElement('h3');title.textContent=b.title;card.append(title);line(card,b.vehicle);line(card,b.description);btn(card,'View creator',()=>sellerProfile(b.owner));if(user?.id===b.owner)btn(card,'Edit build',()=>{const uid=user.id;const form=document.createElement('form');const name=document.createElement('input'),vehicle=document.createElement('input'),description=document.createElement('textarea'),save=document.createElement('button'),status=document.createElement('p');name.value=b.title;name.required=true;name.maxLength=60;name.setAttribute('aria-label','Build name');vehicle.value=b.vehicle;vehicle.required=true;vehicle.maxLength=120;vehicle.setAttribute('aria-label','Vehicle');description.value=b.description||'';description.maxLength=1500;description.setAttribute('aria-label','Modifications');save.textContent='Save changes';form.append(name,vehicle,description,save,status);btn(form,'Cancel',()=>communityBuilds()).type='button';card.replaceChildren(form);form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid)return;const values={title:name.value.trim(),vehicle:vehicle.value.trim(),description:description.value.trim()};if(!values.title||!values.vehicle){status.textContent='Enter a build name and vehicle.';return}save.disabled=true;try{const updated=unwrap(await db.from('community_builds').update(values).eq('id',b.id).eq('owner',uid).select('id').maybeSingle());if(!updated)throw Error('Build could not be updated.');await communityBuilds()}catch(e){status.textContent=e.message;save.disabled=false}}});if(user?.id===b.owner)btn(card,'Remove build',async()=>{if(!confirm('Remove this public build?'))return;unwrap(await db.from('community_builds').delete().eq('id',b.id).eq('owner',user.id));await communityBuilds()});results.append(card);cards.push({card,haystack:[b.title,b.vehicle,b.description].join(' ').toLowerCase()})}filterBuilds()}btn(bar,'Community',communityBuilds);const reportView=view;view=async id=>{await reportView(id);const p=parts.find(x=>x.id===id);if(!p||p.demo||p.user_id===user?.id||product.hidden)return;const area=document.createElement('section');btn(area,'Buyer safety tips',buyerSafety);btn(area,'Report listing',()=>{if(!requireUser())return;const form=document.createElement('form');const reason=document.createElement('select');reason.setAttribute('aria-label','Report reason');for(const r of ['suspected scam','prohibited item','misleading listing','other'])reason.add(new Option(r,r));const details=document.createElement('textarea');details.maxLength=1000;details.placeholder='Optional details';const submit=document.createElement('button');submit.textContent='Submit report';const status=document.createElement('p');form.append(reason,details,submit,status);area.replaceChildren(form);form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{unwrap(await db.from('listing_reports').insert({listing_id:id,reason:reason.value,details:details.value.trim()}));area.textContent='Report submitted. It is not an automatic removal.';btn(area,'View my reports',myReports)}catch(e){status.textContent=e.message;submit.disabled=false}}});product.append(area)};$('modelFilter')?.addEventListener('change',()=>page(true));$('brand').addEventListener('change',()=>page(true));$('category').addEventListener('change',()=>page(true));window.refreshMarketplace=async()=>{cache.clear();clearTimeout(timer);return await page(true)};window.loadNextMarketplace=()=>page();
const editListingView = view;
let editListingViewSequence = 0;
view = async id => {
  const sequence = ++editListingViewSequence;
  await editListingView(id);
  if (sequence !== editListingViewSequence || product.hidden) return;
  const item = parts.find(part => part.id === id);
  if (!item || item.demo || item.sold || item.user_id !== user?.id) return;
  const info = product.querySelector('.product-info');
  if (!info) return;
  const edit = btn(info, 'Edit listing', () => {
    if (user?.id === item.user_id) openListingForm(item);
  });
  edit.dataset.editListing = id;
};


async function myOrders(){
 if(!requireUser())return;
 const uid=user.id;
 show('My orders');
 const target=document.createElement('section');content.append(target);
 line(target,'Test orders only. No real payments or shipping labels are purchased.');
 const status=document.createElement('p');status.setAttribute('role','status');target.append(status);
 const list=document.createElement('div');target.append(list);
 let filter='all', sequence=0;
 function orderMatches(o,query,state){const q=query.trim().toLowerCase();return (state==='all'||o.status===state)&&[o.id,o.carrier,o.tracking_number,o.status].some(v=>String(v||'').toLowerCase().includes(q))}
 const search=document.createElement('input'),state=document.createElement('select');
 search.type='search';search.placeholder='Order ID, carrier or tracking';search.setAttribute('aria-label','Search recent orders');
 state.setAttribute('aria-label','Order status');for(const v of ['all','paid','shipped','delivered','refunded','cancelled'])state.add(new Option(v==='all'?'All statuses':v,v));
 target.insertBefore(search,list);target.insertBefore(state,list);
 const cards=new Map();
 const exportOrders=()=>{
 if(user?.id!==uid||!target.isConnected)return;
 const rows=[...cards.values()].filter(o=>orderMatches(o,search.value,state.value));
 const cell=v=>{let t=String(v??'');if(/^[\s]*[=+@-]/.test(t)||/^[\t\r\n]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"'};
 const columns=['order_id','role','status','amount_cents','currency','carrier','tracking_number','created_at'];
 const csv=[columns,...rows.map(o=>[o.id,o.buyer_id===uid?'purchase':'sale',o.status,o.amount_cents,o.currency||'USD',o.carrier,o.tracking_number,o.created_at])].map(row=>row.map(cell).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='partsplug-test-orders.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 const exportButton=btn(target,'Export matching test orders (CSV)',exportOrders);
 target.insertBefore(exportButton,list);

 const applyFilters=()=>{let count=0;for(const [card,order] of cards){const visible=orderMatches(order,search.value,state.value);card.hidden=!visible;card.style.display=visible?'':'none';if(visible)count++}status.textContent=count+' matching orders (up to 50 recent orders).'};
 search.addEventListener('input',applyFilters);state.addEventListener('change',applyFilters);
 const links={UPS:'https://www.ups.com/track?tracknum=',USPS:'https://tools.usps.com/go/TrackConfirmAction?tLabels=',FedEx:'https://www.fedex.com/fedextrack/?trknbr=',DHL:'https://www.dhl.com/us-en/home/tracking.html?tracking-id='};
 function tracking(o){return Object.prototype.hasOwnProperty.call(links,o.carrier)&&/^[A-Za-z0-9]{8,40}$/.test(o.tracking_number||'')?links[o.carrier]+encodeURIComponent(o.tracking_number):null}
 async function load(){
 const seq=++sequence;cards.clear();list.replaceChildren();status.textContent='Loading orders…';
 try{
 let q=db.from('marketplace_orders').select('id,listing_id,buyer_id,seller_id,amount_cents,currency,status,carrier,tracking_number,created_at').order('created_at',{ascending:false}).limit(50);
 if(filter==='buy')q=q.eq('buyer_id',uid);if(filter==='sell')q=q.eq('seller_id',uid);
 const rows=unwrap(await q);
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 status.textContent=rows.length?'Showing up to 50 recent orders.':'No orders yet.';
 for(const o of rows){
 if(o.buyer_id!==uid&&o.seller_id!==uid)continue;
 const card=document.createElement('article');card.className='offer-card';list.append(card);cards.set(card,o);applyFilters();
 line(card,(o.buyer_id===uid?'Purchase':'Sale')+' · '+o.id.slice(0,8));
 line(card,new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(o.amount_cents/100)+' · '+o.status);
 line(card,new Date(o.created_at).toLocaleDateString());
 const summary='PartsPlug test order\nOrder: '+o.id+'\nStatus: '+o.status+'\nAmount: '+new Intl.NumberFormat('en-US',{style:'currency',currency:o.currency||'USD'}).format(o.amount_cents/100)+'\nCarrier: '+(o.carrier||'Not assigned')+'\nTracking: '+(o.tracking_number||'Not assigned');
 btn(card,'Save order receipt',()=>{
 if(user?.id!==uid)return;
 const blob=new Blob([summary],{type:'text/plain;charset=utf-8'});
 const receiptURL=URL.createObjectURL(blob);
 const link=document.createElement('a');link.href=receiptURL;link.download='partsplug-test-order-'+o.id+'.txt';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(receiptURL),30000);
 });


 btn(card,'Share test order receipt',async()=>{
 if(user?.id!==uid)return;
 const notice=document.createElement('p');notice.setAttribute('role','status');card.append(notice);
 try{
 if(typeof navigator.share==='function'){await navigator.share({title:'PartsPlug test order',text:summary});notice.textContent='Receipt shared.';return}
 if(navigator.clipboard&&typeof navigator.clipboard.writeText==='function'){await navigator.clipboard.writeText(summary);notice.textContent='Receipt copied.';return}
 notice.textContent='Sharing unavailable. Use Save order receipt instead.';
 }catch(e){notice.textContent=e?.name==='AbortError'?'Sharing cancelled.':'Unable to share. Use Save order receipt instead.'}
 });
 const url=tracking(o);
 if(url){line(card,o.carrier+' · '+o.tracking_number);const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Track on carrier website';card.append(a)}
 else line(card,'Tracking not available yet.');
 if(['paid','shipped','delivered','refunded','cancelled'].includes(o.status)){
 const area=document.createElement('section');card.append(area);
 try{
 const dispute=unwrap(await db.from('test_order_disputes').select('reason,details,status,created_at,resolution_note,resolved_at').eq('order_id',o.id).maybeSingle());
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 if(dispute){
 line(area,'Test dispute: '+dispute.status);line(area,dispute.reason.replace(/_/g,' '));line(area,dispute.details);
 if(['resolved','declined'].includes(dispute.status)&&dispute.resolution_note){line(area,'Decision: '+dispute.resolution_note);if(dispute.resolved_at)line(area,'Decided '+new Date(dispute.resolved_at).toLocaleString());line(area,'Test decision only; no funds moved.');}

 const notes=document.createElement('section');area.append(notes);line(notes,'Evidence and responses');
 try{
 const entries=unwrap(await db.from('test_dispute_notes').select('author_id,body,created_at').eq('order_id',o.id).order('created_at',{ascending:false}).limit(50));
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 for(const entry of entries){line(notes,(entry.author_id===o.buyer_id?'Buyer':'Seller')+' · '+new Date(entry.created_at).toLocaleString());line(notes,entry.body)}
 if(!entries.length)line(notes,'No additional evidence yet.');
 // Export the participant-visible dispute record without uploading private evidence.
 const exportRecord=()=>{
 if(user?.id!==uid||seq!==sequence||!target.isConnected)return;
 const record={type:'PartsPlug test dispute',order_id:o.id,status:dispute.status,reason:dispute.reason,details:dispute.details,opened_at:dispute.created_at,resolution:dispute.resolution_note||null,resolved_at:dispute.resolved_at||null,notes:entries.map(entry=>({role:entry.author_id===o.buyer_id?'Buyer':'Seller',body:entry.body,created_at:entry.created_at})),note_limit:50};
 const blob=new Blob([JSON.stringify(record,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');a.href=url;a.download='partsplug-test-dispute-'+o.id+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 line(notes,'Save a private copy of this test dispute and up to 50 recent responses. Keep the file secure.');
 btn(notes,'Export dispute record',exportRecord);

 if(['open','reviewing'].includes(dispute.status)){
 const form=document.createElement('form'),body=document.createElement('textarea'),save=document.createElement('button'),notice=document.createElement('p');
 body.required=true;body.minLength=10;body.maxLength=2000;body.placeholder='Add written evidence or a response';body.setAttribute('aria-label','Dispute evidence');save.textContent='Add response';notice.setAttribute('role','status');form.append(body,save,notice);notes.append(form);
 form.onsubmit=async e=>{e.preventDefault();const value=body.value.trim();if(user?.id!==uid||seq!==sequence||!target.isConnected)return;if(value.length<10||value.length>2000){notice.textContent='Enter 10–2000 characters.';return}save.disabled=true;try{unwrap(await db.from('test_dispute_notes').insert({order_id:o.id,body:value}));if(target.isConnected&&user?.id===uid&&seq===sequence)await load()}catch(e){notice.textContent='Unable to save response. Refresh before retrying.';save.disabled=false}};
 }
 }catch(e){line(notes,'Evidence unavailable. Refresh to retry.')}
 }
 else if(o.buyer_id===uid&&['paid','shipped','delivered'].includes(o.status)){
 btn(area,'Request help / test refund',()=>{
 const form=document.createElement('form'),reason=document.createElement('select'),details=document.createElement('textarea'),save=document.createElement('button'),notice=document.createElement('p');
 reason.setAttribute('aria-label','Dispute reason');for(const [v,l] of [['not_received','Item not received'],['not_as_described','Not as described'],['damaged','Damaged item'],['other','Other']])reason.add(new Option(l,v));
 details.required=true;details.minLength=10;details.maxLength=2000;details.placeholder='Describe the issue (10–2000 characters)';details.setAttribute('aria-label','Dispute details');
 save.textContent='Submit test dispute';notice.setAttribute('role','status');area.replaceChildren();line(area,'Test request only. No money will be refunded.');form.append(reason,details,save,notice);area.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid||!form.reportValidity())return;save.disabled=true;try{unwrap(await db.from('test_order_disputes').insert({order_id:o.id,reason:reason.value,details:details.value.trim()}));if(target.isConnected&&user?.id===uid)await load()}catch(e){notice.textContent='Unable to submit dispute. Refresh to check its status.';save.disabled=false}};
 });
 }
 }catch(e){line(area,'Dispute status unavailable.')}
 }

 if(o.status==='delivered'){
 const reviewArea=document.createElement('section');card.append(reviewArea);
 try{
 const review=unwrap(await db.from('test_order_reviews').select('rating,body').eq('order_id',o.id).maybeSingle());
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 if(review){line(reviewArea,'Test review: '+review.rating+'/5');line(reviewArea,review.body)}
 else if(o.buyer_id===uid){
 const form=document.createElement('form'),rating=document.createElement('select'),body=document.createElement('textarea'),save=document.createElement('button'),notice=document.createElement('p');
 rating.setAttribute('aria-label','Rating');for(let n=5;n>=1;n--)rating.add(new Option(n+' stars',String(n)));
 body.maxLength=1000;body.placeholder='Describe your test purchase';body.setAttribute('aria-label','Review');save.textContent='Submit test review';notice.setAttribute('role','status');form.append(rating,body,save,notice);reviewArea.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid)return;save.disabled=true;try{unwrap(await db.from('test_order_reviews').insert({order_id:o.id,rating:Number(rating.value),body:body.value.trim()}));if(target.isConnected&&user?.id===uid)await load()}catch(e){notice.textContent='Unable to save review. Refresh to check if it already exists.';save.disabled=false}};
 }else line(reviewArea,'No test review yet.');
 }catch(e){line(reviewArea,'Review unavailable.')}
 }

 if(o.buyer_id===uid&&o.status==='shipped'){
 const notice=document.createElement('p');notice.setAttribute('role','status');
 const receive=btn(card,'Confirm test delivery',async()=>{
 if(user?.id!==uid||!confirm('Confirm that you received this test order?'))return;
 receive.disabled=true;
 try{unwrap(await db.rpc('confirm_test_delivery',{p_order:o.id}));if(target.isConnected&&user?.id===uid)await load()}
 catch(e){notice.textContent='Unable to confirm delivery. Try again.';receive.disabled=false}
 });card.append(notice);
 }

 if(o.seller_id===uid&&o.status==='paid'){
 const form=document.createElement('form'),carrier=document.createElement('select'),number=document.createElement('input'),submit=document.createElement('button'),notice=document.createElement('p');
 carrier.setAttribute('aria-label','Shipping carrier');for(const name of Object.keys(links))carrier.add(new Option(name,name));
 number.required=true;number.minLength=8;number.maxLength=40;number.pattern='[A-Za-z0-9]{8,40}';number.placeholder='Tracking number';number.setAttribute('aria-label','Tracking number');
 submit.textContent='Mark test order shipped';notice.setAttribute('role','status');form.append(carrier,number,submit,notice);card.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid||!form.reportValidity())return;submit.disabled=true;
 try{unwrap(await db.rpc('ship_test_order',{p_order:o.id,p_carrier:carrier.value,p_tracking:number.value.trim()}));if(target.isConnected&&user?.id===uid)await load()}
 catch(e){notice.textContent='Unable to save tracking. Please try again.';submit.disabled=false}};
 }

 }
 }catch(e){if(seq===sequence&&target.isConnected&&user?.id===uid)status.textContent='Unable to load orders. Try refreshing.'}
 }
 for(const [label,value] of [['All','all'],['Purchases','buy'],['Sales','sell']])btn(target,label,()=>{filter=value;return load()});
 btn(target,'Refresh orders',load);await load();
}
btn(header,'Orders',myOrders);
})();+(t.gross/100).toFixed(2));
 }catch(e){if(target.isConnected&&user?.id===uid&&seq===sequence)status.textContent='Unable to load test sales. Try refreshing.'}}
 btn(target,'Refresh analytics',load);btn(target,'Manage orders',()=>{if(user?.id===uid)return myOrders()});await load();
}
btn(header,'Seller analytics',sellerAnalytics);

btn(header,'Seller setup',sellerSetup);
btn(header,'My profile',()=>{if(requireUser())return sellerProfile(user.id)}).classList.add('mobile-profile');window.openMobileProfile=()=>{show('Profile');const menu=document.createElement('div');menu.className='mobile-profile-menu';content.append(menu);btn(menu,user?'My seller profile':'Sign in / Register',()=>{if(requireUser())return sellerProfile(user.id)});btn(menu,'Seller setup',sellerSetup);btn(menu,'Track a package',trackPackage);btn(menu,'My orders',myOrders);btn(menu,'Shipping planner',shippingPlanner);btn(menu,'Buyer safety',buyerSafety);btn(menu,'My reports',myReports);btn(menu,'My garage',()=>{panel.hidden=true;product.hidden=true;openGarage()});btn(menu,'Offers',allOffers);btn(menu,'Recently viewed',()=>list('pp-recent','Recently viewed'));btn(menu,'Following',async()=>{if(!requireUser())return;show('Following');const target=document.createElement('div');content.append(target);const rows=unwrap(await db.from('seller_follows').select('seller').eq('follower',user.id).limit(100));if(!target.isConnected)return;if(!rows.length)line(target,'Follow sellers to find their shops here.');for(const s of rows){const profile=unwrap(await db.from('seller_profiles').select('display_name').eq('user_id',s.seller).maybeSingle());if(target.isConnected)btn(target,profile?.display_name||'Seller '+s.seller.slice(0,8),()=>sellerProfile(s.seller))}});btn(menu,'For you',recommendations);btn(menu,'Community builds',communityBuilds);btn(menu,'Notifications',()=>{show('Notifications');btn(content,'Open messages',messages);line(content,'Enable alerts on this device. On iPhone, install PartsPlug to your Home Screen first.');btn(content,'Enable background push',async()=>{if(!requireUser())return;try{if(!navigator.serviceWorker||!window.PushManager)throw Error('Install PartsPlug or use a browser supporting Web Push.');const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Notification permission was not granted.');const config=unwrap(await db.functions.invoke('marketplace-push',{body:{action:'config'}}));const reg=await navigator.serviceWorker.ready;const key=Uint8Array.from(atob(config.publicKey.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(config.publicKey.length/4)*4,'=')),c=>c.charCodeAt(0));const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});unwrap(await db.from('push_subscriptions').upsert({user_id:user.id,endpoint:sub.endpoint,subscription:sub.toJSON()}));line(content,'Background subscription saved.')}catch(e){line(content,e.message||'Unable to enable background push.')}});btn(content,'Disable background push',async()=>{if(!requireUser())return;try{const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();if(sub){unwrap(await db.from('push_subscriptions').delete().eq('user_id',user.id).eq('endpoint',sub.endpoint));await sub.unsubscribe()}line(content,'Background push disabled on this device.')}catch(e){line(content,e.message)}});btn(content,'Enable device notifications',async()=>{if(!('Notification' in window)){line(content,'This browser does not support device notifications.');return}const permission=await Notification.requestPermission();line(content,permission==='granted'?'Device notifications enabled while the site is running.':'Device notifications not enabled.')})});btn(menu,'Account',()=>$('accountButton').click());btn(menu,'Settings',()=>$('openSettings').click());btn(menu,'Install app',()=>$('appDownload').click())};window.openMobileHome=(search=false)=>{panel.hidden=true;product.hidden=true;marketMode('all');if(search){$('search').scrollIntoView({block:'center'});$('search').focus()}};
const soldPhoto4=photo;photo=p=>soldPhoto4(p)+(p.sold?'<span style="position:absolute;top:8px;left:8px;background:#111;color:white;padding:5px 9px;font-weight:bold">SOLD</span>':'');

function saleEditor(parent,p){const form=document.createElement('form');form.className='sale-editor';const label=document.createElement('label');label.textContent='Sale price ($)';const input=document.createElement('input');input.type='number';input.min='0.01';input.step='0.01';input.required=true;input.max=(Number(p.original_price||p.price)-.01).toFixed(2);input.value=p.original_price?p.price:'';label.append(input);const submit=document.createElement('button');submit.textContent=p.original_price?'Update sale':'Put on sale';const note=document.createElement('small');form.append(label,submit,note);parent.append(form);async function change(price,original_price){unwrap(await db.from('listings').update({price,original_price}).eq('id',p.id).eq('user_id',user.id).eq('sold',false).select('id').single());cache.clear();await view(p.id)}form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await change(Number(input.value),Number(p.original_price||p.price))}catch(e){note.textContent=e.message}finally{submit.disabled=false}};if(p.original_price)btn(form,'End sale',()=>change(Number(p.original_price),null))}
const salePhoto4=photo;photo=p=>salePhoto4(p)+(p.original_price&&!p.sold?'<span class="sale-tag">'+Math.round(100*(1-p.price/p.original_price))+'% OFF</span>':'');

function sponsoredPreview(){show('Sponsored listings');line(content,'Featured demo listings · no paid placements');const grid=document.createElement('div');grid.className='grid seller-grid';content.append(grid);for(const p of samples.filter((p,i)=>i%3===0).slice(0,8)){const a=document.createElement('article');const im=document.createElement('div');im.className='photo';im.innerHTML=photo(p);a.append(im);const tag=document.createElement('small');tag.className='sponsor-label';tag.textContent='Sponsored · Demo';a.append(tag);line(a,p.title);line(a,'$'+Number(p.price).toFixed(2));btn(a,'View item',()=>{if(!parts.some(x=>x.id===p.id))parts.push(p);view(p.id)});grid.append(a)}}
{const featured=document.createElement('section');featured.className='featured-strip';const ft=document.createElement('strong');ft.textContent='Sponsored listings';featured.append(ft);const sub=document.createElement('small');sub.textContent='Demo placements';featured.append(sub);btn(featured,'View featured parts',sponsoredPreview);}
const priorViewSponsored=view;view=async id=>{await priorViewSponsored(id);const p=parts.find(x=>x.id===id);if(!p||p.demo||p.sold||p.user_id!==user?.id)return;const area=document.createElement('section');area.className='sale-editor';line(area,'Promote your listing');line(area,'Preview sponsored placement. Paid promotion is not active.');btn(area,'Preview promotion',()=>{show('Promotion preview');line(content,p.title);line(content,'Sponsored placement preview · no charge');btn(content,'Back to listing',()=>view(id))});document.getElementById('productPage').append(area)};
const galleryView=view;let gallerySeq=0;view=async id=>{const seq=++gallerySeq;await galleryView(id);if(seq!==gallerySeq||product.hidden)return;const p=parts.find(x=>x.id===id);if(!p||p.demo)return;const result=await db.from('listings').select('photo_path,extra_photos').eq('id',id).maybeSingle();if(result.error||!result.data||seq!==gallerySeq||product.hidden)return;const paths=[result.data.photo_path,...result.data.extra_photos].filter(Boolean);if(paths.length<2)return;const target=product.querySelector('.product-photo');if(!target)return;const strip=document.createElement('div');strip.className='photo-strip';strip.setAttribute('aria-label','Listing photos');for(const [i,path] of paths.entries()){const img=document.createElement('img');img.src=db.storage.from('listing-photos').getPublicUrl(path).data.publicUrl;img.alt='Part photo '+(i+1);img.loading=i?'lazy':'eager';strip.append(img)}const controls=document.createElement('div');controls.className='photo-controls';paths.forEach((_,i)=>btn(controls,String(i+1),()=>strip.scrollTo({left:i*strip.clientWidth,behavior:'smooth'})));target.replaceChildren(strip,controls)};async function communityBuilds(){show('Community builds');const target=document.createElement('div');content.append(target);btn(target,'Publish a build',()=>{if(!requireUser())return;const form=document.createElement('form');const title=document.createElement('input'),vehicle=document.createElement('input'),description=document.createElement('textarea'),submit=document.createElement('button'),status=document.createElement('p');title.placeholder='Build name';title.maxLength=60;title.required=true;vehicle.placeholder='Year, make and model';vehicle.maxLength=120;vehicle.required=true;description.placeholder='Describe your modifications';description.maxLength=1500;submit.textContent='Publish publicly';line(form,'Only the text entered here will be public. Do not include your VIN, address or plate number.');form.append(title,vehicle,description,submit,status);target.prepend(form);form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{unwrap(await db.from('community_builds').insert({title:title.value.trim(),vehicle:vehicle.value.trim(),description:description.value.trim()}));await communityBuilds()}catch(e){status.textContent=e.message;submit.disabled=false}}});const search=document.createElement('input');search.type='search';search.placeholder='Search builds by car or modification';search.setAttribute('aria-label','Search community builds');target.append(search);const results=document.createElement('section');target.append(results);const rows=unwrap(await db.from('community_builds').select('*').order('created_at',{ascending:false}).limit(50));if(!target.isConnected)return;const empty=document.createElement('p');results.append(empty);const cards=[];function filterBuilds(){const terms=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);let count=0;for(const {card,haystack} of cards){card.hidden=!terms.every(term=>haystack.includes(term));if(!card.hidden)count++}empty.textContent=count?'':rows.length?'No matching builds.':'Be the first to share your build.';empty.hidden=!!count}search.addEventListener('input',filterBuilds);for(const b of rows){const card=document.createElement('article');card.className='community-build';const title=document.createElement('h3');title.textContent=b.title;card.append(title);line(card,b.vehicle);line(card,b.description);btn(card,'View creator',()=>sellerProfile(b.owner));if(user?.id===b.owner)btn(card,'Edit build',()=>{const uid=user.id;const form=document.createElement('form');const name=document.createElement('input'),vehicle=document.createElement('input'),description=document.createElement('textarea'),save=document.createElement('button'),status=document.createElement('p');name.value=b.title;name.required=true;name.maxLength=60;name.setAttribute('aria-label','Build name');vehicle.value=b.vehicle;vehicle.required=true;vehicle.maxLength=120;vehicle.setAttribute('aria-label','Vehicle');description.value=b.description||'';description.maxLength=1500;description.setAttribute('aria-label','Modifications');save.textContent='Save changes';form.append(name,vehicle,description,save,status);btn(form,'Cancel',()=>communityBuilds()).type='button';card.replaceChildren(form);form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid)return;const values={title:name.value.trim(),vehicle:vehicle.value.trim(),description:description.value.trim()};if(!values.title||!values.vehicle){status.textContent='Enter a build name and vehicle.';return}save.disabled=true;try{const updated=unwrap(await db.from('community_builds').update(values).eq('id',b.id).eq('owner',uid).select('id').maybeSingle());if(!updated)throw Error('Build could not be updated.');await communityBuilds()}catch(e){status.textContent=e.message;save.disabled=false}}});if(user?.id===b.owner)btn(card,'Remove build',async()=>{if(!confirm('Remove this public build?'))return;unwrap(await db.from('community_builds').delete().eq('id',b.id).eq('owner',user.id));await communityBuilds()});results.append(card);cards.push({card,haystack:[b.title,b.vehicle,b.description].join(' ').toLowerCase()})}filterBuilds()}btn(bar,'Community',communityBuilds);const reportView=view;view=async id=>{await reportView(id);const p=parts.find(x=>x.id===id);if(!p||p.demo||p.user_id===user?.id||product.hidden)return;const area=document.createElement('section');btn(area,'Buyer safety tips',buyerSafety);btn(area,'Report listing',()=>{if(!requireUser())return;const form=document.createElement('form');const reason=document.createElement('select');reason.setAttribute('aria-label','Report reason');for(const r of ['suspected scam','prohibited item','misleading listing','other'])reason.add(new Option(r,r));const details=document.createElement('textarea');details.maxLength=1000;details.placeholder='Optional details';const submit=document.createElement('button');submit.textContent='Submit report';const status=document.createElement('p');form.append(reason,details,submit,status);area.replaceChildren(form);form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{unwrap(await db.from('listing_reports').insert({listing_id:id,reason:reason.value,details:details.value.trim()}));area.textContent='Report submitted. It is not an automatic removal.';btn(area,'View my reports',myReports)}catch(e){status.textContent=e.message;submit.disabled=false}}});product.append(area)};$('modelFilter')?.addEventListener('change',()=>page(true));$('brand').addEventListener('change',()=>page(true));$('category').addEventListener('change',()=>page(true));window.refreshMarketplace=async()=>{cache.clear();clearTimeout(timer);return await page(true)};window.loadNextMarketplace=()=>page();
const editListingView = view;
let editListingViewSequence = 0;
view = async id => {
  const sequence = ++editListingViewSequence;
  await editListingView(id);
  if (sequence !== editListingViewSequence || product.hidden) return;
  const item = parts.find(part => part.id === id);
  if (!item || item.demo || item.sold || item.user_id !== user?.id) return;
  const info = product.querySelector('.product-info');
  if (!info) return;
  const edit = btn(info, 'Edit listing', () => {
    if (user?.id === item.user_id) openListingForm(item);
  });
  edit.dataset.editListing = id;
};


async function myOrders(){
 if(!requireUser())return;
 const uid=user.id;
 show('My orders');
 const target=document.createElement('section');content.append(target);
 line(target,'Test orders only. No real payments or shipping labels are purchased.');
 const status=document.createElement('p');status.setAttribute('role','status');target.append(status);
 const list=document.createElement('div');target.append(list);
 let filter='all', sequence=0;
 function orderMatches(o,query,state){const q=query.trim().toLowerCase();return (state==='all'||o.status===state)&&[o.id,o.carrier,o.tracking_number,o.status].some(v=>String(v||'').toLowerCase().includes(q))}
 const search=document.createElement('input'),state=document.createElement('select');
 search.type='search';search.placeholder='Order ID, carrier or tracking';search.setAttribute('aria-label','Search recent orders');
 state.setAttribute('aria-label','Order status');for(const v of ['all','paid','shipped','delivered','refunded','cancelled'])state.add(new Option(v==='all'?'All statuses':v,v));
 target.insertBefore(search,list);target.insertBefore(state,list);
 const cards=new Map();
 const exportOrders=()=>{
 if(user?.id!==uid||!target.isConnected)return;
 const rows=[...cards.values()].filter(o=>orderMatches(o,search.value,state.value));
 const cell=v=>{let t=String(v??'');if(/^[\s]*[=+@-]/.test(t)||/^[\t\r\n]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"'};
 const columns=['order_id','role','status','amount_cents','currency','carrier','tracking_number','created_at'];
 const csv=[columns,...rows.map(o=>[o.id,o.buyer_id===uid?'purchase':'sale',o.status,o.amount_cents,o.currency||'USD',o.carrier,o.tracking_number,o.created_at])].map(row=>row.map(cell).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='partsplug-test-orders.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 const exportButton=btn(target,'Export matching test orders (CSV)',exportOrders);
 target.insertBefore(exportButton,list);

 const applyFilters=()=>{let count=0;for(const [card,order] of cards){const visible=orderMatches(order,search.value,state.value);card.hidden=!visible;card.style.display=visible?'':'none';if(visible)count++}status.textContent=count+' matching orders (up to 50 recent orders).'};
 search.addEventListener('input',applyFilters);state.addEventListener('change',applyFilters);
 const links={UPS:'https://www.ups.com/track?tracknum=',USPS:'https://tools.usps.com/go/TrackConfirmAction?tLabels=',FedEx:'https://www.fedex.com/fedextrack/?trknbr=',DHL:'https://www.dhl.com/us-en/home/tracking.html?tracking-id='};
 function tracking(o){return Object.prototype.hasOwnProperty.call(links,o.carrier)&&/^[A-Za-z0-9]{8,40}$/.test(o.tracking_number||'')?links[o.carrier]+encodeURIComponent(o.tracking_number):null}
 async function load(){
 const seq=++sequence;cards.clear();list.replaceChildren();status.textContent='Loading orders…';
 try{
 let q=db.from('marketplace_orders').select('id,listing_id,buyer_id,seller_id,amount_cents,currency,status,carrier,tracking_number,created_at').order('created_at',{ascending:false}).limit(50);
 if(filter==='buy')q=q.eq('buyer_id',uid);if(filter==='sell')q=q.eq('seller_id',uid);
 const rows=unwrap(await q);
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 status.textContent=rows.length?'Showing up to 50 recent orders.':'No orders yet.';
 for(const o of rows){
 if(o.buyer_id!==uid&&o.seller_id!==uid)continue;
 const card=document.createElement('article');card.className='offer-card';list.append(card);cards.set(card,o);applyFilters();
 line(card,(o.buyer_id===uid?'Purchase':'Sale')+' · '+o.id.slice(0,8));
 line(card,new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(o.amount_cents/100)+' · '+o.status);
 line(card,new Date(o.created_at).toLocaleDateString());
 const summary='PartsPlug test order\nOrder: '+o.id+'\nStatus: '+o.status+'\nAmount: '+new Intl.NumberFormat('en-US',{style:'currency',currency:o.currency||'USD'}).format(o.amount_cents/100)+'\nCarrier: '+(o.carrier||'Not assigned')+'\nTracking: '+(o.tracking_number||'Not assigned');
 btn(card,'Save order receipt',()=>{
 if(user?.id!==uid)return;
 const blob=new Blob([summary],{type:'text/plain;charset=utf-8'});
 const receiptURL=URL.createObjectURL(blob);
 const link=document.createElement('a');link.href=receiptURL;link.download='partsplug-test-order-'+o.id+'.txt';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(receiptURL),30000);
 });


 btn(card,'Share test order receipt',async()=>{
 if(user?.id!==uid)return;
 const notice=document.createElement('p');notice.setAttribute('role','status');card.append(notice);
 try{
 if(typeof navigator.share==='function'){await navigator.share({title:'PartsPlug test order',text:summary});notice.textContent='Receipt shared.';return}
 if(navigator.clipboard&&typeof navigator.clipboard.writeText==='function'){await navigator.clipboard.writeText(summary);notice.textContent='Receipt copied.';return}
 notice.textContent='Sharing unavailable. Use Save order receipt instead.';
 }catch(e){notice.textContent=e?.name==='AbortError'?'Sharing cancelled.':'Unable to share. Use Save order receipt instead.'}
 });
 const url=tracking(o);
 if(url){line(card,o.carrier+' · '+o.tracking_number);const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Track on carrier website';card.append(a)}
 else line(card,'Tracking not available yet.');
 if(['paid','shipped','delivered','refunded','cancelled'].includes(o.status)){
 const area=document.createElement('section');card.append(area);
 try{
 const dispute=unwrap(await db.from('test_order_disputes').select('reason,details,status,created_at,resolution_note,resolved_at').eq('order_id',o.id).maybeSingle());
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 if(dispute){
 line(area,'Test dispute: '+dispute.status);line(area,dispute.reason.replace(/_/g,' '));line(area,dispute.details);
 if(['resolved','declined'].includes(dispute.status)&&dispute.resolution_note){line(area,'Decision: '+dispute.resolution_note);if(dispute.resolved_at)line(area,'Decided '+new Date(dispute.resolved_at).toLocaleString());line(area,'Test decision only; no funds moved.');}

 const notes=document.createElement('section');area.append(notes);line(notes,'Evidence and responses');
 try{
 const entries=unwrap(await db.from('test_dispute_notes').select('author_id,body,created_at').eq('order_id',o.id).order('created_at',{ascending:false}).limit(50));
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 for(const entry of entries){line(notes,(entry.author_id===o.buyer_id?'Buyer':'Seller')+' · '+new Date(entry.created_at).toLocaleString());line(notes,entry.body)}
 if(!entries.length)line(notes,'No additional evidence yet.');
 // Export the participant-visible dispute record without uploading private evidence.
 const exportRecord=()=>{
 if(user?.id!==uid||seq!==sequence||!target.isConnected)return;
 const record={type:'PartsPlug test dispute',order_id:o.id,status:dispute.status,reason:dispute.reason,details:dispute.details,opened_at:dispute.created_at,resolution:dispute.resolution_note||null,resolved_at:dispute.resolved_at||null,notes:entries.map(entry=>({role:entry.author_id===o.buyer_id?'Buyer':'Seller',body:entry.body,created_at:entry.created_at})),note_limit:50};
 const blob=new Blob([JSON.stringify(record,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');a.href=url;a.download='partsplug-test-dispute-'+o.id+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 line(notes,'Save a private copy of this test dispute and up to 50 recent responses. Keep the file secure.');
 btn(notes,'Export dispute record',exportRecord);

 if(['open','reviewing'].includes(dispute.status)){
 const form=document.createElement('form'),body=document.createElement('textarea'),save=document.createElement('button'),notice=document.createElement('p');
 body.required=true;body.minLength=10;body.maxLength=2000;body.placeholder='Add written evidence or a response';body.setAttribute('aria-label','Dispute evidence');save.textContent='Add response';notice.setAttribute('role','status');form.append(body,save,notice);notes.append(form);
 form.onsubmit=async e=>{e.preventDefault();const value=body.value.trim();if(user?.id!==uid||seq!==sequence||!target.isConnected)return;if(value.length<10||value.length>2000){notice.textContent='Enter 10–2000 characters.';return}save.disabled=true;try{unwrap(await db.from('test_dispute_notes').insert({order_id:o.id,body:value}));if(target.isConnected&&user?.id===uid&&seq===sequence)await load()}catch(e){notice.textContent='Unable to save response. Refresh before retrying.';save.disabled=false}};
 }
 }catch(e){line(notes,'Evidence unavailable. Refresh to retry.')}
 }
 else if(o.buyer_id===uid&&['paid','shipped','delivered'].includes(o.status)){
 btn(area,'Request help / test refund',()=>{
 const form=document.createElement('form'),reason=document.createElement('select'),details=document.createElement('textarea'),save=document.createElement('button'),notice=document.createElement('p');
 reason.setAttribute('aria-label','Dispute reason');for(const [v,l] of [['not_received','Item not received'],['not_as_described','Not as described'],['damaged','Damaged item'],['other','Other']])reason.add(new Option(l,v));
 details.required=true;details.minLength=10;details.maxLength=2000;details.placeholder='Describe the issue (10–2000 characters)';details.setAttribute('aria-label','Dispute details');
 save.textContent='Submit test dispute';notice.setAttribute('role','status');area.replaceChildren();line(area,'Test request only. No money will be refunded.');form.append(reason,details,save,notice);area.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid||!form.reportValidity())return;save.disabled=true;try{unwrap(await db.from('test_order_disputes').insert({order_id:o.id,reason:reason.value,details:details.value.trim()}));if(target.isConnected&&user?.id===uid)await load()}catch(e){notice.textContent='Unable to submit dispute. Refresh to check its status.';save.disabled=false}};
 });
 }
 }catch(e){line(area,'Dispute status unavailable.')}
 }

 if(o.status==='delivered'){
 const reviewArea=document.createElement('section');card.append(reviewArea);
 try{
 const review=unwrap(await db.from('test_order_reviews').select('rating,body').eq('order_id',o.id).maybeSingle());
 if(seq!==sequence||!target.isConnected||user?.id!==uid)return;
 if(review){line(reviewArea,'Test review: '+review.rating+'/5');line(reviewArea,review.body)}
 else if(o.buyer_id===uid){
 const form=document.createElement('form'),rating=document.createElement('select'),body=document.createElement('textarea'),save=document.createElement('button'),notice=document.createElement('p');
 rating.setAttribute('aria-label','Rating');for(let n=5;n>=1;n--)rating.add(new Option(n+' stars',String(n)));
 body.maxLength=1000;body.placeholder='Describe your test purchase';body.setAttribute('aria-label','Review');save.textContent='Submit test review';notice.setAttribute('role','status');form.append(rating,body,save,notice);reviewArea.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid)return;save.disabled=true;try{unwrap(await db.from('test_order_reviews').insert({order_id:o.id,rating:Number(rating.value),body:body.value.trim()}));if(target.isConnected&&user?.id===uid)await load()}catch(e){notice.textContent='Unable to save review. Refresh to check if it already exists.';save.disabled=false}};
 }else line(reviewArea,'No test review yet.');
 }catch(e){line(reviewArea,'Review unavailable.')}
 }

 if(o.buyer_id===uid&&o.status==='shipped'){
 const notice=document.createElement('p');notice.setAttribute('role','status');
 const receive=btn(card,'Confirm test delivery',async()=>{
 if(user?.id!==uid||!confirm('Confirm that you received this test order?'))return;
 receive.disabled=true;
 try{unwrap(await db.rpc('confirm_test_delivery',{p_order:o.id}));if(target.isConnected&&user?.id===uid)await load()}
 catch(e){notice.textContent='Unable to confirm delivery. Try again.';receive.disabled=false}
 });card.append(notice);
 }

 if(o.seller_id===uid&&o.status==='paid'){
 const form=document.createElement('form'),carrier=document.createElement('select'),number=document.createElement('input'),submit=document.createElement('button'),notice=document.createElement('p');
 carrier.setAttribute('aria-label','Shipping carrier');for(const name of Object.keys(links))carrier.add(new Option(name,name));
 number.required=true;number.minLength=8;number.maxLength=40;number.pattern='[A-Za-z0-9]{8,40}';number.placeholder='Tracking number';number.setAttribute('aria-label','Tracking number');
 submit.textContent='Mark test order shipped';notice.setAttribute('role','status');form.append(carrier,number,submit,notice);card.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(user?.id!==uid||!form.reportValidity())return;submit.disabled=true;
 try{unwrap(await db.rpc('ship_test_order',{p_order:o.id,p_carrier:carrier.value,p_tracking:number.value.trim()}));if(target.isConnected&&user?.id===uid)await load()}
 catch(e){notice.textContent='Unable to save tracking. Please try again.';submit.disabled=false}};
 }

 }
 }catch(e){if(seq===sequence&&target.isConnected&&user?.id===uid)status.textContent='Unable to load orders. Try refreshing.'}
 }
 for(const [label,value] of [['All','all'],['Purchases','buy'],['Sales','sell']])btn(target,label,()=>{filter=value;return load()});
 btn(target,'Refresh orders',load);await load();
}
btn(header,'Orders',myOrders);
})();