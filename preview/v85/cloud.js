(()=>{if(!window.supabase){$('cloudStatus').textContent='Online service unavailable. Reconnect and reload.';return;}const db=window.supabase.createClient('https://wkuspxvqstwiyiibbaum.supabase.co','sb_publishable_bMehMV_qWs599167jMaO0A_vtQEPRIK');let user=null,ready=false,epoch=0;const status=$('cloudStatus');const fail=e=>{status.textContent=e.message||String(e)};const requireUser=()=>{if(!ready||!user){$('accountDialog').showModal();return false}return true};const unwrap=({data,error})=>{if(error)throw error;return data};async function upload(bucket,file,uid){if(!file?.size)return null;const data=await compress(file);const blob=await (await fetch(data)).blob();const path=uid+'/'+crypto.randomUUID()+'.jpg';unwrap(await db.storage.from(bucket).upload(path,blob,{contentType:'image/jpeg'}));return path}const inventoryDemo=new URLSearchParams(location.search).get('demo')==='1';const samples=inventoryDemo?Array.from({length:12},(_,i)=>{const types=[['B58 performance downpipe','BMW','Exhaust','340i / 440i / X3 M40i',220],['19-inch M Sport wheels','BMW','Wheels','BMW · verify bolt pattern',650],['Civic cold air intake','Honda','Engine','Civic 1.5T',150],['GR86 lowering springs','Toyota','Suspension','GR86 / BRZ',180]];const t=types[i%4];return {id:'demo-'+i,title:t[0],brand:t[1],category:t[2],fitment:t[3],price:t[4]+Math.floor(i/4)*15,condition:['Used - good','Like new','New'][Math.floor(i/4)],demo:true,description:'Demo listing — not available for real purchase.',photo:''}}):[];if(inventoryDemo){const banner=document.createElement('p');banner.textContent='DEMO MODE · Sample parts only · No real purchases';banner.style.cssText='padding:10px;text-align:center;background:#125dff;color:white;font-size:13px';document.querySelector('main').before(banner)}let demoOffset=0,realDone=false;let generation=0,busy=false,more=true,offset=0,timer,cache=new Map();const sentinel=document.createElement('button');sentinel.textContent='Load more';sentinel.style.cssText='display:block;margin:20px auto';$('grid').after(sentinel);const baseRender=render;render=()=>{const q=$('search').value;const car=activeCar;const cat=$('category').value;try{$('search').value='';$('category').value='';activeCar=null;baseRender()}finally{$('search').value=q;$('category').value=cat;activeCar=car}};function criteria(){return {q:$('search').value.trim().slice(0,100),brand:$('brand').value,model:$('modelFilter')?.value.trim()||'',category:$('category').value,mode,car:activeCar?.id||'',ids:mode==='saved'?saved:[]}}async function page(reset=false){if(reset){generation++;offset=0;demoOffset=0;realDone=false;more=true;busy=false;parts=[];render()}if(busy||!more||$('market').hidden)return;const g=generation,c=criteria(),key=JSON.stringify([c,offset]);busy=true;sentinel.disabled=true;sentinel.textContent='Loading…';try{let rows,hit=cache.get(key);if(inventoryDemo||realDone)rows=[];else if(hit&&Date.now()-hit.time<30000)rows=hit.rows;else{let q=db.from('listings').select('id,user_id,title,price,brand,category,fitment,condition,photo_path,created_at,sold,original_price').order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+19);if(c.q)q=q.textSearch('search_terms',c.q,{config:'simple',type:'plain'});if(c.brand)q=q.eq('brand',c.brand);if(c.model)q=q.ilike('fitment','%'+c.model.replace(/[%_]/g,'')+'%');if(c.category)q=c.category.includes(':')?q.eq('category',c.category):q.or('category.eq.'+c.category+',category.like.'+c.category+':*');if(activeCar)q=q.eq('brand',activeCar.make);if(c.mode==='saved'){if(!c.ids.length){rows=[]}else q=q.in('id',c.ids)}if(!rows)rows=unwrap(await q);if(cache.size>=40)cache.delete(cache.keys().next().value);cache.set(key,{rows,time:Date.now()})}if(g!==generation)return;offset+=rows.length;realDone=rows.length<20;const mapped=rows.filter(p=>!activeCar||matchesCar(p,activeCar)).map(p=>({...p,photo:p.photo_path?db.storage.from('listing-photos').getPublicUrl(p.photo_path).data.publicUrl:''}));const eligible=c.mode==="saved"?[]:samples.filter(p=>(!c.model||[p.title,p.fitment].join(' ').toLowerCase().includes(c.model.toLowerCase()))&&(!c.brand||p.brand===c.brand)&&(!c.category||p.category===c.category||p.category.startsWith(c.category+':'))&&(!activeCar||matchesCar(p,activeCar))&&c.q.toLowerCase().split(/\s+/).every(w=>[p.title,p.brand,p.category,p.fitment].join(" ").toLowerCase().includes(w)));const extra=realDone?eligible.slice(demoOffset,demoOffset+20-mapped.length):[];demoOffset+=extra.length;more=!realDone||demoOffset<eligible.length;parts=[...parts,...mapped.filter(p=>!parts.some(x=>x.id===p.id)),...extra];render()}catch(e){if(g===generation){fail(e);return false}}finally{if(g===generation){busy=false;sentinel.disabled=false;sentinel.hidden=!more;sentinel.textContent='Load more'}}return true}sentinel.onclick=()=>page().catch(()=>{});if('IntersectionObserver'in window)new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&!$('market').hidden)page()},{rootMargin:'300px'}).observe(sentinel);for(const id of ['search','brand','category'])$(id).addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>page(true),300)});for(const name of ['marketMode','shopCar','clearFit']){const old=window[name];window[name]=(...args)=>{old(...args);page(true)}};async function refresh(){const token=++epoch,uid=user?.id;generation++;busy=false;ready=false;cars=[];saved=[];activeCar=null;parts=[];render();renderCars();try{cache.clear();const gs=uid?unwrap(await db.from('garage').select('*').eq('user_id',uid)):[];const fs=uid?unwrap(await db.from('favorites').select('listing_id').eq('user_id',uid)):[];const vehicles=await Promise.all(gs.map(async c=>{let photo='';if(c.photo_path){const r=await db.storage.from('garage-photos').createSignedUrl(c.photo_path,3600);photo=r.data?.signedUrl||''}return {...c,photo}}));if(token!==epoch)return;cars=vehicles;saved=fs.map(f=>f.listing_id);ready=true;status.textContent=uid?'Signed in · Online marketplace':'Browse online · Sign in to sell or save';render();renderCars();await page(true)}catch(e){if(token===epoch)fail(e)}}function authState(session){user=session?.user||null;$('accountButton').querySelector('span').textContent=user?'Sign out':'Sign in / Register';refresh()}db.auth.onAuthStateChange((event,session)=>{setTimeout(()=>authState(session),0)});$('accountButton').onclick=async()=>{if(user){try{await removePushSubscription(user.id).catch(() => {});unwrap(await db.auth.signOut())}catch(e){fail(e)}}else $('accountDialog').showModal()};let authBusy=false;const returnURL=location.origin+location.pathname;for(const provider of ['google','apple','facebook']){$(provider+'Login').onclick=async()=>{if(authBusy)return;authBusy=true;try{const r=await db.auth.signInWithOAuth({provider,options:{redirectTo:returnURL,skipBrowserRedirect:true}});if(r.error)throw r.error;if(!r.data?.url)throw Error('Provider unavailable');location.assign(r.data.url)}catch(e){$('accountMessage').textContent='Unable to start '+provider+' sign-in. Try email or contact support.';authBusy=false}}}$('resetPassword').onclick=async()=>{if(authBusy)return;const email=$('accountForm').elements.email.value.trim();if(!email||!$('accountForm').elements.email.checkValidity()){$('accountMessage').textContent='Enter your email first.';return}authBusy=true;try{await db.auth.resetPasswordForEmail(email,{redirectTo:returnURL});$('accountMessage').textContent='If an account exists, check your email for recovery instructions.'}finally{authBusy=false}};db.auth.onAuthStateChange((event)=>{if(event==='PASSWORD_RECOVERY')setTimeout(()=>{$('recoveryDialog').showModal()},0)});$('recoveryForm').onsubmit=async e=>{e.preventDefault();const pw=e.target.elements.password.value;try{unwrap(await db.auth.updateUser({password:pw}));e.target.reset();$('recoveryDialog').close();await db.auth.signOut();alert('Password updated. Sign in again.')}catch(err){$('recoveryMessage').textContent=err.message}};$('accountForm').onsubmit=async e=>{e.preventDefault();const form=e.target;const f=new FormData(form);const credentials={email:String(f.get('email')||'').trim(),password:String(f.get('password')||'')};const button=e.submitter||form.querySelector('[value="login"]');const message=$('accountMessage');const register=button.value==='register';if(authBusy)return;if(register&&credentials.password.length<12){message.textContent='Use at least 12 characters for a new password.';return}authBusy=true;button.disabled=true;message.textContent=register?'Creating account…':'Signing in…';try{const r=register?unwrap(await db.auth.signUp({...credentials,options:{emailRedirectTo:location.origin+location.pathname}})):unwrap(await db.auth.signInWithPassword(credentials));if(r.session){authState(r.session);form.reset();$('accountDialog').close()}else message.textContent='Check your inbox and spam folder for a confirmation email, then return and sign in.'}catch(err){message.textContent=err.message||'Unable to connect. Please try again.'}finally{button.disabled=false;authBusy=false}};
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
function offerField(parent,label,submit,amountLabel='Your offer ($)'){const form=document.createElement('form'),input=document.createElement('input'),button=document.createElement('button'),message=document.createElement('p');input.type='number';input.min='0.01';input.step='0.01';input.required=true;input.placeholder=amountLabel;input.setAttribute('aria-label',amountLabel);button.textContent=label;button.className='primary';form.append(input,button,message);form.onsubmit=async e=>{e.preventDefault();button.disabled=true;try{await submit(Number(input.value));message.textContent='Offer submitted';}catch(err){message.textContent=err.message}finally{button.disabled=false}};parent.append(form);return form}const product=document.createElement('section');product.id='productPage';product.hidden=true;document.querySelector('main').append(product);function leaveProduct(){product.hidden=true;panel.hidden=true;$('market').hidden=false;$('garagePanel').hidden=true}const previousView=view;view=async id=>{const p=parts.find(x=>x.id===id);if(!p)return;if(!p.demo&&p.description===undefined){try{p.description=unwrap(await db.from('listings').select('description').eq('id',id).single()).description}catch(e){fail(e);return}}if(!p.demo){Object.assign(p,unwrap(await db.from('listings').select('sold,price,original_price').eq('id',id).single()))}product.replaceChildren();btn(product,'← Browse parts',leaveProduct);const layout=document.createElement('div');layout.className='product-layout';const image=document.createElement('div');image.className='photo product-photo';image.innerHTML=photo(p);const body=document.createElement('div');body.className='product-info';layout.append(image,body);product.append(layout);const title=document.createElement('h2');title.textContent=p.title;body.append(title);const price=document.createElement('h3');price.className='product-price';price.textContent=(p.sold?'SOLD · ':'')+'$'+Number(p.price).toFixed(2);body.append(price);if(p.original_price&&!p.sold){const old=document.createElement('s');old.textContent='$'+Number(p.original_price).toFixed(2);price.append(' ',old);line(body,Math.round(100*(1-p.price/p.original_price))+'% off')}line(body,p.brand+' · '+p.condition);line(body,'Fitment: '+p.fitment);line(body,p.description||'No additional description.');if(p.demo)line(body,'Sample listing · not for sale');const saveButton=btn(body,'Bookmark item',async()=>{
  saveButton.disabled=true;
  try{bookmarkIcon(saveButton,await toggleBookmark(p),true)}
  finally{saveButton.disabled=false}
});saveButton.className='save-item-button';bookmarkIcon(saveButton,hasBookmark(id),true);$('market').hidden=true;$('garagePanel').hidden=true;panel.hidden=true;product.hidden=false;window.scrollTo(0,0);const s=snap(p);put('pp-recent',[s,...get('pp-recent').filter(x=>x.id!==id)].slice(0,30));const counts=get('pp-views'),old=counts.find(x=>x.id===id);put('pp-views',[{...s,count:(old?.count||0)+1},...counts.filter(x=>x.id!==id)].slice(0,100));if(!p.sold&&(p.demo||p.user_id!==user?.id)){const already=get('pp-cart').some(x=>x.id===id);const add=btn(body,already?'View cart':'Add to cart',()=>{if(!get('pp-cart').some(x=>x.id===id)){put('pp-cart',[...get('pp-cart'),s]);if(!get('pp-cart').some(x=>x.id===id))throw Error('Cart storage unavailable. Enable browser storage and try again.')}list('pp-cart','Shopping cart')});add.className='primary cart-add'}else if(!p.sold)line(body,'Your listing · use a demo item or another seller’s listing to test checkout.');if(!p.demo){const seller=btn(body,'View seller profile',()=>sellerProfile(p.user_id));seller.className='seller-link';db.from('seller_profiles').select('display_name').eq('user_id',p.user_id).maybeSingle().then(({data})=>{if(data)seller.textContent=data.display_name+' · View shop'});if(p.user_id===user?.id&&!p.sold)saleEditor(body,p);if(p.user_id===user?.id&&!p.sold)btn(body,'Mark as sold',async()=>{if(!confirm('Mark this item as sold?'))return;unwrap(await db.from('listings').update({sold:true}).eq('id',id).eq('user_id',user.id).select('id').single());p.sold=true;cache.clear();await view(id)});if(p.sold){line(body,'This item is no longer available.');return}}else btn(body,'View demo seller',()=>sellerProfile(null,p));const negotiation=document.createElement('section');negotiation.className='negotiation-bar';body.append(negotiation);line(negotiation,'Make an offer');if(!p.demo)btn(negotiation,'View offers for this item',()=>inbox(id));line(negotiation,'Minimum $'+(Math.ceil(Number(p.price)*70)/100).toFixed(2)+' · Unlimited offers');if(p.demo){btn(negotiation,'Negotiate with demo seller',()=>demoChat(p));line(body,'Demo only — no seller contacted.');return;}if(p.user_id!==user?.id)offerField(negotiation,'Send offer',async amount=>{if(!requireUser())throw Error('Sign in to send an offer');unwrap(await db.from('offers').insert({listing_id:id,amount}))});const reviews=document.createElement('section');body.append(reviews);line(reviews,'Seller feedback · unverified, for this listing');try{const rows=unwrap(await db.from('seller_reviews').select('rating,body').eq('listing_id',id).limit(50));for(const r of rows)line(reviews,'★'.repeat(r.rating)+' · '+r.body);if(!rows.length)line(reviews,'No feedback yet.')}catch(e){line(reviews,'Feedback unavailable')}};
document.querySelectorAll('header button, nav button').forEach(b=>{if(/^(Browse|Explore|Saved|My garage|Garage)$/.test(b.textContent.trim()))b.addEventListener('click',()=>{product.hidden=true;panel.hidden=true})});
let chatSeq=0;
async function messages(){if(!requireUser())return;show('Messages');const seq=++chatSeq;const rows=unwrap(await db.from('listing_messages').select('listing_id,buyer,body,created_at,listings(title)').order('created_at',{ascending:false}).limit(200));if(seq!==chatSeq||panel.hidden)return;const seen=new Set();for(const m of rows){const key=m.listing_id+':'+m.buyer;if(seen.has(key))continue;seen.add(key);btn(content,(m.listings?.title||'Listing')+' · '+m.body.slice(0,60),()=>thread(m.listing_id,m.buyer,m.listings?.title||'Listing'))}if(!seen.size)line(content,'No messages yet. Open a listing to contact its seller.')}
let activeThreadTimer,activeThreadSync=null;async function thread(id,buyer,title){if(!requireUser())return;clearInterval(activeThreadTimer);show(title);const seq=++chatSeq,uid=user.id;btn(content,'All messages',messages);const history=document.createElement('div');history.className='chat-history';history.setAttribute('role','log');content.append(history);const form=document.createElement('form'),input=document.createElement('input'),send=document.createElement('button'),status=document.createElement('small');form.className='chat-compose';input.placeholder='Write a message…';input.maxLength=2000;input.required=true;send.textContent='Send';send.className='primary';form.append(input,send,status);content.append(form);let loading=false,last='';const alive=()=>seq===chatSeq&&user?.id===uid&&!panel.hidden&&history.isConnected;async function sync(){if(!alive()||loading)return;loading=true;try{const rows=unwrap(await db.from('listing_messages').select('id,sender,body,created_at').eq('listing_id',id).eq('buyer',buyer).order('created_at',{ascending:false}).limit(100));if(!alive())return;const signature=rows.map(m=>m.id).join(',');if(signature===last)return;const bottom=history.scrollHeight-history.scrollTop-history.clientHeight<80;const first=!last;last=signature;history.replaceChildren();for(const m of rows.reverse()){const bubble=document.createElement('div');bubble.className='chat-bubble'+(m.sender===uid?' mine':'');bubble.textContent=m.body;history.append(bubble)}if(bottom||first)history.scrollTop=history.scrollHeight;status.textContent=''}catch(e){if(alive())status.textContent='Connection interrupted. Retrying…'}finally{loading=false}}form.onsubmit=async e=>{e.preventDefault();if(!alive()||!input.value.trim())return;send.disabled=true;try{unwrap(await db.from('listing_messages').insert({listing_id:id,buyer,body:input.value.trim()}));input.value='';await sync()}catch(e){status.textContent=e.message}finally{send.disabled=false}};activeThreadSync=()=>{if(alive())sync()};activeThreadTimer=setInterval(()=>{if(!alive()){clearInterval(activeThreadTimer);return}if(!document.hidden)sync()},3000);await sync();}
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
  if (marketplaceSandboxCheckout(rows)) return;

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

async function sellerProfile(uid,demo){show('Seller profile');const anchor=document.createElement('span');content.append(anchor);let rows,name,profile;if(demo){name='Demo seller';rows=samples.filter(x=>x.brand===demo.brand).slice(0,12)}else{profile=unwrap(await db.from('seller_profiles').select('display_name,bio,specialty').eq('user_id',uid).maybeSingle());name=profile?.display_name||'Seller '+uid.slice(0,8);rows=unwrap(await db.from('listings').select('*').eq('user_id',uid).order('sold').order('created_at',{ascending:false}).limit(100)).map(p=>({...p,photo:p.photo_path?db.storage.from('listing-photos').getPublicUrl(p.photo_path).data.publicUrl:''}))}if(!anchor.isConnected)return;anchor.remove();const head=document.createElement('div');head.className='seller-head';const avatar=document.createElement('span');avatar.className='seller-avatar';avatar.textContent=name.slice(0,1).toUpperCase();const h=document.createElement('h2');h.textContent=name;head.append(avatar,h);content.append(head);if(profile?.specialty)line(content,profile.specialty);if(profile?.bio)line(content,profile.bio);
if (uid && !demo) {
  const actions = document.createElement('div');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  btn(actions, 'View public builds', () => communityBuilds(uid, name));
  if (uid === user?.id) {
    btn(actions, 'Seller setup', sellerSetup);
    btn(actions, 'Message notifications', notificationSettings);
  }
  btn(actions, 'Copy profile link', async () => {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set('seller', uid);
    try {
      await navigator.clipboard.writeText(url.href);
      status.textContent = 'Profile link copied.';
    } catch {
      status.textContent = url.href;
    }
  });
  content.append(actions, status);
  void addVerifiedReviews(content, uid);
}
if(uid&&uid!==user?.id&&!demo){const following=btn(head,'Follow seller',async()=>{if(!requireUser())return;following.disabled=true;try{const found=unwrap(await db.from('seller_follows').select('seller').eq('follower',user.id).eq('seller',uid).maybeSingle());if(found)unwrap(await db.from('seller_follows').delete().eq('follower',user.id).eq('seller',uid));else unwrap(await db.from('seller_follows').insert({seller:uid}));following.textContent=found?'Follow seller':'Following'}finally{following.disabled=false}});if(user){const found=unwrap(await db.from('seller_follows').select('seller').eq('follower',user.id).eq('seller',uid).maybeSingle());following.textContent=found?'Following':'Follow seller'}}if(uid&&uid===user?.id)btn(content,'Edit profile',()=>{const form=document.createElement('form');const nameInput=document.createElement('input'),specialty=document.createElement('input'),bio=document.createElement('textarea'),save=document.createElement('button'),status=document.createElement('p');nameInput.value=name;nameInput.required=true;nameInput.maxLength=40;nameInput.setAttribute('aria-label','Public display name');specialty.value=profile?.specialty||'';specialty.placeholder='Specialty (e.g. BMW performance)';specialty.maxLength=80;bio.value=profile?.bio||'';bio.placeholder='About your shop';bio.maxLength=500;save.textContent='Save profile';form.append(nameInput,specialty,bio,save,status);head.after(form);form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{unwrap(await db.from('seller_profiles').upsert({user_id:uid,display_name:nameInput.value.trim(),specialty:specialty.value.trim(),bio:bio.value.trim()}));await sellerProfile(uid)}catch(e){status.textContent=e.message;save.disabled=false}}});line(content,demo?'Sample inventory':rows.filter(p=>!p.sold).length+' available · '+rows.filter(p=>p.sold).length+' sold (up to 100 listings)');const tabs=document.createElement('div');tabs.className='seller-tabs';content.append(tabs);const grid=document.createElement('div');grid.className='grid seller-grid';content.append(grid);function draw(sold){grid.replaceChildren();for(const p of rows.filter(p=>!!p.sold===sold)){const a=document.createElement('article');a.className='card';const im=document.createElement('div');im.className='photo';im.innerHTML=photo(p);a.append(im);line(a,p.title);line(a,(p.sold?'SOLD · ':'')+'$'+Number(p.price).toFixed(2));btn(a,'View item',()=>{parts=[...parts.filter(x=>x.id!==p.id),p];view(p.id)});if(p.original_price&&!p.sold){const old=document.createElement('s');old.textContent='$'+Number(p.original_price).toFixed(2);a.append(old)}grid.append(a)}if(!grid.children.length)line(grid,'No listings here yet.')}btn(tabs,'Available',()=>draw(false));btn(tabs,'Sold',()=>draw(true));draw(false)}
btn(header,'My profile',()=>{if(requireUser())return sellerProfile(user.id)}).classList.add('mobile-profile');window.openMobileProfile=()=>{show('Profile');const menu=document.createElement('div');menu.className='mobile-profile-menu';content.append(menu);btn(menu,user?'My seller profile':'Sign in / Register',()=>{if(requireUser())return sellerProfile(user.id)});btn(menu,'My garage',()=>{panel.hidden=true;product.hidden=true;openGarage()});btn(menu,'Offers',allOffers);btn(menu,'Orders',ordersPage);if(user)btn(menu,'Message notifications',notificationSettings);if(user)btn(menu,'Seller setup',sellerSetup);btn(menu,'Recently viewed',()=>list('pp-recent','Recently viewed'));btn(menu,'Following',async()=>{if(!requireUser())return;show('Following');const target=document.createElement('div');content.append(target);const rows=unwrap(await db.from('seller_follows').select('seller').eq('follower',user.id).limit(100));if(!target.isConnected)return;if(!rows.length)line(target,'Follow sellers to find their shops here.');for(const s of rows){const profile=unwrap(await db.from('seller_profiles').select('display_name').eq('user_id',s.seller).maybeSingle());if(target.isConnected)btn(target,profile?.display_name||'Seller '+s.seller.slice(0,8),()=>sellerProfile(s.seller))}});btn(menu,'For you',recommendations);btn(menu,'Community builds',communityBuilds);btn(menu,'Notifications',()=>{show('Notifications');btn(content,'Open messages',messages);line(content,'Message alerts appear while PartsPlug is open. Background push is not yet available.');btn(content,'Enable device notifications',async()=>{if(!('Notification' in window)){line(content,'This browser does not support device notifications.');return}const permission=await Notification.requestPermission();line(content,permission==='granted'?'Device notifications enabled while the site is running.':'Device notifications not enabled.')})});btn(menu,'Account',()=>$('accountButton').click());btn(menu,'Settings',()=>$('openSettings').click());btn(menu,'Install app',()=>$('appDownload').click())};window.openMobileHome=(search=false)=>{panel.hidden=true;product.hidden=true;marketMode('all');if(search){$('search').scrollIntoView({block:'center'});$('search').focus()}};
const soldPhoto=photo;photo=p=>soldPhoto(p)+(p.sold?'<span style="position:absolute;top:8px;left:8px;background:#111;color:white;padding:5px 9px;font-weight:bold">SOLD</span>':'');

function saleEditor(parent,p){const form=document.createElement('form');form.className='sale-editor';const label=document.createElement('label');label.textContent='Sale price ($)';const input=document.createElement('input');input.type='number';input.min='0.01';input.step='0.01';input.required=true;input.max=(Number(p.original_price||p.price)-.01).toFixed(2);input.value=p.original_price?p.price:'';label.append(input);const submit=document.createElement('button');submit.textContent=p.original_price?'Update sale':'Put on sale';const note=document.createElement('small');form.append(label,submit,note);parent.append(form);async function change(price,original_price){unwrap(await db.from('listings').update({price,original_price}).eq('id',p.id).eq('user_id',user.id).eq('sold',false).select('id').single());cache.clear();await view(p.id)}form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await change(Number(input.value),Number(p.original_price||p.price))}catch(e){note.textContent=e.message}finally{submit.disabled=false}};if(p.original_price)btn(form,'End sale',()=>change(Number(p.original_price),null))}
const salePhoto=photo;photo=p=>salePhoto(p)+(p.original_price&&!p.sold?'<span class="sale-tag">'+Math.round(100*(1-p.price/p.original_price))+'% OFF</span>':'');

function sponsoredPreview(){show('Sponsored listings');line(content,'Featured demo listings · no paid placements');const grid=document.createElement('div');grid.className='grid seller-grid';content.append(grid);for(const p of samples.filter((p,i)=>i%3===0).slice(0,8)){const a=document.createElement('article');const im=document.createElement('div');im.className='photo';im.innerHTML=photo(p);a.append(im);const tag=document.createElement('small');tag.className='sponsor-label';tag.textContent='Sponsored · Demo';a.append(tag);line(a,p.title);line(a,'$'+Number(p.price).toFixed(2));btn(a,'View item',()=>{if(!parts.some(x=>x.id===p.id))parts.push(p);view(p.id)});grid.append(a)}}
const featured=document.createElement('section');featured.className='featured-strip';const ft=document.createElement('strong');ft.textContent='Sponsored listings';featured.append(ft);const sub=document.createElement('small');sub.textContent='Demo placements';featured.append(sub);btn(featured,'View featured parts',sponsoredPreview);
const priorViewSponsored=view;view=async id=>{await priorViewSponsored(id);const p=parts.find(x=>x.id===id);if(!p||p.demo||p.sold||p.user_id!==user?.id)return;const area=document.createElement('section');area.className='sale-editor';line(area,'Promote your listing');line(area,'Preview sponsored placement. Paid promotion is not active.');btn(area,'Preview promotion',()=>{show('Promotion preview');line(content,p.title);line(content,'Sponsored placement preview · no charge');btn(content,'Back to listing',()=>view(id))});document.getElementById('productPage').append(area)};
const galleryView=view;let gallerySeq=0;view=async id=>{const seq=++gallerySeq;await galleryView(id);if(seq!==gallerySeq||product.hidden)return;const p=parts.find(x=>x.id===id);if(!p||p.demo)return;const result=await db.from('listings').select('photo_path,extra_photos').eq('id',id).maybeSingle();if(result.error||!result.data||seq!==gallerySeq||product.hidden)return;const paths=[result.data.photo_path,...result.data.extra_photos].filter(Boolean);if(paths.length<2)return;const target=product.querySelector('.product-photo');if(!target)return;const strip=document.createElement('div');strip.className='photo-strip';strip.setAttribute('aria-label','Listing photos');for(const [i,path] of paths.entries()){const img=document.createElement('img');img.src=db.storage.from('listing-photos').getPublicUrl(path).data.publicUrl;img.alt='Part photo '+(i+1);img.loading=i?'lazy':'eager';strip.append(img)}const controls=document.createElement('div');controls.className='photo-controls';paths.forEach((_,i)=>btn(controls,String(i+1),()=>strip.scrollTo({left:i*strip.clientWidth,behavior:'smooth'})));target.replaceChildren(strip,controls)};
async function communityBuilds(owner, name) {
  show(owner ? 'Builds by ' + name : 'Community builds');
  const target = document.createElement('div');
  content.append(target);

  function publishForm() {
    if (!requireUser()) return;
    const form = document.createElement('form');
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    const fields = [
      ['title', 'Build name', 'input', 60],
      ['vehicle', 'Year, make and model', 'input', 120],
      ['description', 'Describe your modifications', 'textarea', 1500],
    ];
    line(form, 'Only the text entered here will be public. Keep your VIN, address and plate number private.');
    for (const [name, labelText, tag, max] of fields) {
      const label = document.createElement('label');
      const input = document.createElement(tag);
      input.name = name;
      input.required = name !== 'description';
      input.maxLength = max;
      label.append(labelText, input);
      form.append(label);
    }
    const submit = document.createElement('button');
    submit.textContent = 'Publish publicly';
    form.append(submit);
    btn(form, 'Cancel', () => {
      form.remove();
      publish.hidden = false;
      publish.focus();
    });
    form.append(status);
    publish.hidden = true;
    publish.after(form);
    form.elements.title.focus();
    form.onsubmit = async event => {
      event.preventDefault();
      const values = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
      if (!values.title || !values.vehicle) {
        status.textContent = 'Enter a build name and vehicle.';
        return;
      }
      submit.disabled = true;
      try {
        unwrap(await db.from('community_builds').insert(values));
        if (target.isConnected) await communityBuilds(owner, name);
      } catch (error) {
        status.textContent = error.message;
        submit.disabled = false;
      }
    };
  }

  const publish = owner ? null : btn(target, 'Publish a build', publishForm);
  if (owner) btn(target, 'All community builds', () => communityBuilds());
  const feed = document.createElement('section');
  target.append(feed);
  let rows;
  try {
    let query = db.from('community_builds').select('id,owner,title,vehicle,description');
    if (owner) query = query.eq('owner', owner);
    rows = unwrap(await query.order('created_at', { ascending: false }).limit(50));
  } catch {
    if (!target.isConnected) return;
    line(feed, 'Community builds could not load.');
    btn(feed, 'Retry', () => communityBuilds(owner, name));
    return;
  }
  if (!target.isConnected) return;
  if (!rows.length) line(feed, owner ? 'No public builds yet.' : 'Be the first to share your build.');
  for (const build of rows) {
    const card = document.createElement('article');
    card.className = 'community-build';
    const title = document.createElement('h3');
    title.textContent = build.title;
    card.append(title);
    line(card, build.vehicle);
    if (build.description) line(card, build.description);
    btn(card, 'View creator', () => sellerProfile(build.owner));
    if (user?.id === build.owner) {
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      const remove = btn(card, 'Remove build', async () => {
        if (!confirm('Remove this public build?')) return;
        remove.disabled = true;
        try {
          const deleted = unwrap(await db.from('community_builds').delete()
            .eq('id', build.id).eq('owner', build.owner).select('id').maybeSingle());
          if (!deleted) throw new Error('This build could not be removed.');
          if (target.isConnected) await communityBuilds(owner, name);
        } catch (error) {
          status.textContent = error.message;
          remove.disabled = false;
        }
      });
      card.append(status);
    }
    feed.append(card);
  }
}
btn(bar,'Community',communityBuilds);const reportView=view;view=async id=>{await reportView(id);const p=parts.find(x=>x.id===id);if(!p||p.demo||p.user_id===user?.id||product.hidden)return;const area=document.createElement('section');btn(area,'Report listing',()=>{if(!requireUser())return;const form=document.createElement('form');const reason=document.createElement('select');reason.setAttribute('aria-label','Report reason');for(const r of ['suspected scam','prohibited item','misleading listing','other'])reason.add(new Option(r,r));const details=document.createElement('textarea');details.maxLength=1000;details.placeholder='Optional details';const submit=document.createElement('button');submit.textContent='Submit report';const status=document.createElement('p');form.append(reason,details,submit,status);area.replaceChildren(form);form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{unwrap(await db.from('listing_reports').insert({listing_id:id,reason:reason.value,details:details.value.trim()}));area.textContent='Report submitted. It is not an automatic removal.'}catch(e){status.textContent=e.message;submit.disabled=false}}});product.append(area)};$('modelFilter')?.addEventListener('change',()=>page(true));$('brand').addEventListener('change',()=>page(true));$('category').addEventListener('change',()=>page(true));window.refreshMarketplace=async()=>{cache.clear();clearTimeout(timer);return await page(true)};window.loadNextMarketplace=()=>page();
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


const linkedSeller = new URLSearchParams(location.search).get('seller');
if (/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(linkedSeller || '')) {
  sellerProfile(linkedSeller.toLowerCase()).catch(error => line(content, error.message));
}
const pushConfigURL = 'https://wkuspxvqstwiyiibbaum.supabase.co/functions/v1/marketplace-push';
const pushRegistration = () => navigator.serviceWorker.getRegistration(location.href);

async function notificationSettings() {
  if (!requireUser()) return;
  const uid = user.id;
  show('Message notifications');
  const area = document.createElement('section');
  content.append(area);
  if (!('PushManager' in window) || !('serviceWorker' in navigator)) {
    line(area, 'This browser does not offer background notifications here.');
    return;
  }
  const registration = await pushRegistration();
  let publicKey;
  try {
    const response = await fetch(pushConfigURL);
    if (response.ok) ({ publicKey } = await response.json());
  } catch {
    // An unconfigured sender leaves regular in-app alerts available.
  }
  if (!area.isConnected || user?.id !== uid) return;
  if (!registration?.active || !publicKey) {
    line(area, 'In-app message alerts are available. Background delivery is unavailable.');
    return;
  }
  const current = await registration.pushManager.getSubscription();
  if (!area.isConnected || user?.id !== uid) return;
  const enable = btn(area, 'Enable background alerts', async () => {
    if (user?.id !== uid) return;
    enable.disabled = true;
    try {
      const subscription = current || await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: Uint8Array.from(atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')),
          char => char.charCodeAt(0)),
      });
      try {
        if (user?.id !== uid) throw new Error('Sign in again to enable alerts.');
        const { endpoint, keys } = subscription.toJSON();
        unwrap(await db.from('push_subscriptions').upsert({
          user_id: uid, endpoint, p256dh: keys.p256dh, auth_key: keys.auth,
        }, { onConflict: 'user_id,endpoint', ignoreDuplicates: true }));
      } catch (failure) {
        if (!current) await subscription.unsubscribe().catch(() => {});
        throw failure;
      }
      if (area.isConnected) await notificationSettings();
    } finally {
      enable.disabled = false;
    }
  });
  enable.hidden = Boolean(current);
  if (current) btn(area, 'Disable background alerts', async () => {
    if (user?.id !== uid) return;
    await removePushSubscription(uid);
    if (area.isConnected) await notificationSettings();
  });
  line(area, 'Alerts appear without the message text.');
}

async function removePushSubscription(uid) {
  if (!('PushManager' in window) || !('serviceWorker' in navigator)) return;
  const registration = await pushRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  await subscription.unsubscribe();
  await db.from('push_subscriptions').delete().eq('user_id', uid).eq('endpoint', subscription.endpoint);
}
async function sellerSetup() {
  if (!requireUser()) return;
  const uid = user.id;
  show('Seller setup');
  const target = document.createElement('section');
  content.append(target);
  let profile;
  let listings;
  try {
    const [profileResult, listingResult] = await Promise.all([
      db.from('seller_profiles').select('display_name,bio,specialty').eq('user_id', uid).maybeSingle(),
      db.from('listings').select('id').eq('user_id', uid).limit(1),
    ]);
    profile = unwrap(profileResult);
    listings = unwrap(listingResult);
  } catch {
    if (!target.isConnected || user?.id !== uid) return;
    line(target, 'Seller setup could not load.');
    btn(target, 'Retry', sellerSetup);
    return;
  }
  if (!target.isConnected || user?.id !== uid) return;

  const hasProfile = Boolean(profile?.display_name?.trim() && (profile.bio?.trim() || profile.specialty?.trim()));
  line(target, hasProfile ? 'Seller profile complete' : 'Add a public name and a bio or specialty.');
  btn(target, 'Open seller profile', () => sellerProfile(uid));
  line(target, listings.length ? 'First listing published' : 'Publish your first listing with clear photos, condition and fitment.');
  btn(target, 'Create a listing', () => {
    if (user?.id === uid) openListingForm();
  });
  line(target, 'Seller payouts will be available when marketplace payments are enabled.');
}
const trackingSites = {
  USPS: 'https://tools.usps.com/go/TrackConfirmAction?tLabels=',
  UPS: 'https://www.ups.com/track?tracknum=',
  FedEx: 'https://www.fedex.com/fedextrack/?trknbr=',
  DHL: 'https://www.dhl.com/us-en/home/tracking.html?tracking-id=',
};

async function ordersPage() {
  if (!requireUser()) return;
  const uid = user.id;
  show('Orders');
  const target = document.createElement('div');
  content.append(target);
  try {
    const orders = unwrap(await db.from('marketplace_orders')
      .select('id,buyer_id,seller_id,item_title,item_subtotal_cents,item_condition,item_fitment,item_description,status,is_sandbox,order_shipments(carrier,tracking_number),order_disputes(reason,details,status)')
      .order('created_at', { ascending: false }).limit(50));
    if (!target.isConnected || user?.id !== uid) return;
    if (!orders.length) line(target, 'No marketplace orders yet.');
    for (const order of orders) {
      const seller = order.seller_id === uid;
      const shipment = order.order_shipments;
      const card = document.createElement('article');
      const title = document.createElement('h3');
      title.textContent = order.item_title;
      card.append(title);
      line(card, (seller ? 'Sale' : 'Purchase') + ' · $' + (order.item_subtotal_cents / 100).toFixed(2));
      if (order.is_sandbox) line(card, 'Stripe sandbox order');
      if (order.status === 'refunded') line(card, 'Refunded');
      addOrderDetails(card, order);
      if (shipment && Object.hasOwn(trackingSites, shipment.carrier)) {
        const link = document.createElement('a');
        link.href = trackingSites[shipment.carrier] + encodeURIComponent(shipment.tracking_number);
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Track on ' + shipment.carrier;
        card.append(link);
      } else {
        line(card, 'Tracking pending');
      }
      if (seller && order.status === 'paid') {
        const form = document.createElement('form');
        const carrier = document.createElement('select');
        carrier.setAttribute('aria-label', 'Shipping carrier');
        for (const name of Object.keys(trackingSites)) carrier.add(new Option(name, name));
        carrier.value = shipment?.carrier || 'USPS';
        const number = document.createElement('input');
        number.setAttribute('aria-label', 'Tracking number');
        number.placeholder = 'Tracking number';
        number.maxLength = 60;
        number.required = true;
        number.value = shipment?.tracking_number || '';
        const submit = document.createElement('button');
        submit.textContent = shipment ? 'Update tracking' : 'Save tracking';
        const status = document.createElement('p');
        status.setAttribute('role', 'status');
        form.append(carrier, number, submit, status);
        form.onsubmit = async event => {
          event.preventDefault();
          if (user?.id !== uid) return;
          const tracking_number = number.value.toUpperCase().replace(/[\s-]/g, '');
          if (!/^[A-Z0-9]{8,40}$/.test(tracking_number)) {
            status.textContent = 'Enter a valid tracking number.';
            return;
          }
          submit.disabled = true;
          const values = { carrier: carrier.value, tracking_number };
          try {
            const shipments = db.from('order_shipments');
            const query = shipment ? shipments.update(values).eq('order_id', order.id)
              : shipments.insert({ order_id: order.id, ...values });
            unwrap(await query.select('order_id').single());
            if (target.isConnected) await ordersPage();
          } catch (error) {
            status.textContent = error.message;
            submit.disabled = false;
          }
        };
        card.append(form);
      }
      addOrderDispute(card, order, uid, target);
      addOrderReview(card, order, uid);
      target.append(card);
    }
  } catch (error) {
    if (!target.isConnected) return;
    line(target, 'Orders could not load.');
    btn(target, 'Retry', ordersPage);
  }
}
const disputeReasons = {
  item_not_received: 'Item hasn’t arrived',
  not_as_described: 'Item differs from the listing',
  other: 'Other order issue',
};

function addOrderDispute(card, order, uid, target) {
  const dispute = order.order_disputes;
  if (dispute) {
    line(card, 'Order issue · ' + dispute.status.replaceAll('_', ' '));
    line(card, disputeReasons[dispute.reason]);
    line(card, dispute.details);
    return;
  }
  if (order.status !== 'paid' || order.buyer_id !== uid) return;

  const open = btn(card, 'Report an order issue', () => {
    const form = document.createElement('form');
    line(form, 'Describe the issue for the seller and PartsPlug support. Keep payment details private.');
    const reason = document.createElement('select');
    reason.setAttribute('aria-label', 'Reason for reporting an order issue');
    for (const [value, label] of Object.entries(disputeReasons)) reason.add(new Option(label, value));
    const details = document.createElement('textarea');
    details.setAttribute('aria-label', 'Order issue details');
    details.required = true;
    details.maxLength = 2000;
    const submit = document.createElement('button');
    submit.textContent = 'Submit issue';
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    form.append(reason, details, submit);
    btn(form, 'Cancel', () => {
      form.remove();
      open.hidden = false;
    });
    form.append(status);
    open.hidden = true;
    open.after(form);
    reason.focus();
    form.onsubmit = async event => {
      event.preventDefault();
      if (user?.id !== uid) return;
      if (!details.value.trim()) {
        status.textContent = 'Describe the issue before submitting.';
        return;
      }
      submit.disabled = true;
      try {
        unwrap(await db.from('order_disputes').insert({
          order_id: order.id, reason: reason.value, details: details.value.trim(),
        }));
        if (target.isConnected) await ordersPage();
      } catch (error) {
        status.textContent = error.code === '23505' ? 'An issue has already been submitted for this order.' : error.message;
        submit.disabled = false;
      }
    };
  });
}
async function addVerifiedReviews(parent, uid) {
  const section = document.createElement('section');
  const title = document.createElement('h3');
  title.textContent = 'Verified purchase reviews';
  section.append(title);
  parent.append(section);
  try {
    const reviews = unwrap(await db.from('verified_purchase_reviews').select('rating,body')
      .eq('seller_id', uid).order('created_at', { ascending: false }).limit(20));
    if (!section.isConnected) return;
    for (const review of reviews) line(section, review.rating + '/5 · ' + review.body);
    if (!reviews.length) line(section, 'No verified reviews yet.');
  } catch {
    if (section.isConnected) line(section, 'Reviews could not load.');
  }
}

function addOrderReview(card, order, uid) {
  if (order.buyer_id !== uid || order.status !== 'paid' || order.is_sandbox) return;
  const open = btn(card, 'Review this purchase', () => {
    const form = document.createElement('form');
    const rating = document.createElement('select');
    rating.setAttribute('aria-label', 'Rating');
    for (const value of [5, 4, 3, 2, 1]) rating.add(new Option(value + ' out of 5', value));
    const body = document.createElement('textarea');
    body.setAttribute('aria-label', 'Public review');
    body.placeholder = 'Share your experience with this purchase';
    body.maxLength = 1000;
    body.required = true;
    const submit = document.createElement('button');
    submit.textContent = 'Publish verified review';
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    form.append(rating, body, submit);
    btn(form, 'Cancel', () => {
      form.remove();
      open.hidden = false;
    });
    form.append(status);
    open.hidden = true;
    open.after(form);
    rating.focus();
    form.onsubmit = async event => {
      event.preventDefault();
      if (user?.id !== uid) return;
      if (!body.value.trim()) {
        status.textContent = 'Write a review before publishing.';
        return;
      }
      submit.disabled = true;
      try {
        unwrap(await db.from('verified_purchase_reviews').insert({
          order_id: order.id, seller_id: order.seller_id, rating: Number(rating.value), body: body.value.trim(),
        }));
        form.replaceChildren(status);
        status.textContent = 'Verified review published.';
      } catch (error) {
        if (error.code === '23505') {
          form.replaceChildren(status);
          status.textContent = 'You’ve already reviewed this purchase.';
        } else {
          status.textContent = error.message;
          submit.disabled = false;
        }
      }
    };
  });
}
function addOrderDetails(card, order) {
  const fields = [
    ['Condition', order.item_condition],
    ['Seller-listed fitment', order.item_fitment],
    ['Listing description', order.item_description],
  ].filter(([, value]) => value);
  if (!fields.length) return;
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Listing details at purchase';
  details.append(summary);
  for (const [label, value] of fields) line(details, label + ' · ' + value);
  card.append(details);
}
btn(bar, 'Orders', ordersPage);
function marketplaceSandboxCheckout(rows) {
  const search = new URLSearchParams(location.search);
  if (search.get('sandboxCheckout') !== '1' || rows.some(part => part.demo)) return false;
  show('Marketplace sandbox checkout');
  btn(content, 'Back to cart', () => list('pp-cart', 'Shopping cart'));
  if (rows.length !== 1) {
    line(content, 'Choose one test listing per checkout.');
    return true;
  }
  if (!requireUser()) return true;
  const uid = user.id;
  const area = document.createElement('section');
  content.append(area);
  line(area, 'Use Stripe test card details for this sandbox order.');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const pay = btn(area, 'Continue to Stripe test checkout', async () => {
    if (user?.id !== uid) return;
    pay.disabled = true;
    try {
      const data = unwrap(await db.functions.invoke('marketplace-test-checkout', { body: { listingId: rows[0].id } }));
      const destination = new URL(data.url);
      if (destination.origin !== 'https://checkout.stripe.com') throw new Error('Invalid checkout URL');
      if (area.isConnected && user?.id === uid) location.assign(destination.href);
    } catch {
      status.textContent = 'Sandbox checkout is unavailable for this listing.';
    } finally {
      pay.disabled = false;
    }
  });
  area.append(status);
  return true;
}

if (new URLSearchParams(location.search).get('orders') === '1') {
  show('Checkout return');
  line(content, 'Open Orders to check whether Stripe confirmed your sandbox payment.');
  btn(content, 'Open Orders', ordersPage);
}
})();