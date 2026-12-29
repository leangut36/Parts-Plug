'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync(require.resolve('../preview/v85/cloud.js'),'utf8');

test('marketplace parses and registers a single fulfillment flow',()=>{
 new vm.Script(source);
 for(const token of ['async function myOrders(', "db.rpc('ship_test_order'", 'window.openMobileProfile=']){
  assert.equal(source.split(token).length-1,1,token);
 }
});

function element(tag){
 return {tag,children:[],isConnected:true,style:{},setAttribute(){},addEventListener(){},
  append(...nodes){this.children.push(...nodes)},add(node){this.append(node)},
  insertBefore(node,before){this.children.splice(this.children.indexOf(before),0,node)},
  replaceChildren(){this.children=[]},get childElementCount(){return this.children.length},
  value:'',get nodes(){return [this,...this.children.flatMap(n=>n.nodes||[])]}};
}
function fixture(){
 const content=element('main'),orders=[
  {id:'a',seller_id:'me',buyer_id:'other',currency:'USD',amount_cents:2550,status:'paid'},
  {id:'b',seller_id:'someone',buyer_id:'else',currency:'USD',amount_cents:9000,status:'paid'}
 ];
 const ctx={content,user:{id:'me'},show(){},requireUser:()=>true,unwrap:x=>x,
  document:{createElement:element},Option:function(){return element('option')},
  line(parent,text){const p=element('p');p.textContent=text;parent.append(p)},
  btn(parent,text,click){const b=element('button');b.textContent=text;b.onclick=click;parent.append(b);return b},
  db:{from(table){return {select(){return this},eq(){return this},order(){return this},maybeSingle(){return null},
   limit(){return table==='marketplace_orders'?orders:ctx.events}}}}};
 vm.runInNewContext([
  source.slice(source.indexOf('function summarizeSellerOrders'),source.indexOf("btn(header,'Seller analytics'")),
  source.slice(source.indexOf('function validShipping'),source.indexOf("btn(header,'Shipping preferences'")),
  source.slice(source.indexOf('function orderHistory'),source.indexOf("btn(header,'Orders'"))
 ].join('\n'),ctx);
 return ctx;
}

test('analytics excludes unrelated orders and shipping settings render',async()=>{
 const ctx=fixture();
 await ctx.sellerAnalytics();
 assert.ok(ctx.content.nodes.some(n=>n.textContent?.endsWith('$25.50')));
 await ctx.sellerShippingPreferences();
 assert.ok(ctx.content.nodes.some(n=>n.textContent==='Save shipping preferences'));
 assert.equal(ctx.validShipping('UPS',15,true,false,false),false);
});

test('paid order has one shipping form and lazy, participant-scoped history',async()=>{
 const ctx=fixture();
 await ctx.myOrders();
 const nodes=ctx.content.nodes;
 assert.equal(nodes.filter(n=>n.tag==='article').length,1);
 assert.equal(nodes.filter(n=>n.className==='shipping-fulfillment').length,1);
 const history=nodes.find(n=>n.tag==='details');
 history.open=true;
 ctx.events=['a','b'].map(order_id=>({order_id,event_type:'out_for_delivery',created_at:'2026-12-10'}));
 await history.ontoggle();
 const updates=history.nodes.filter(n=>n.tag==='li');
 assert.equal(updates.length,1);
 assert.match(updates[0].textContent,/^Out for delivery/);
 ctx.events=Promise.resolve([{order_id:'a',event_type:'delivered'}]);
 const pending=history.ontoggle();
 ctx.user=null;
 await pending;
 assert.equal(history.nodes.filter(n=>n.tag==='li').length,0);
});
