import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';

const parent=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
test('checkout, repeated AJAX reads, status transitions and persistence', {timeout:30000},async t=>{
 const data=await mkdtemp(path.join(tmpdir(),'dispatch-test-'));let staff;const children=[];
 function start(port,extra={}){const child=spawn(process.execPath,['backend/server.mjs'],{cwd:parent,env:{...process.env,PORT:String(port),...extra},stdio:'ignore'});children.push(child);return child;}
 t.after(async()=>{for(const c of children)c.kill();await sleep(300);await rm(data,{recursive:true,force:true});});
 staff=start(4411,{DATA_DIR:data});
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:4411/health')).ok)break;}catch{}await sleep(100);}
 const api='http://127.0.0.1:4411';
 const post=body=>fetch(api+'/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await post({customer:'A',address:'B',items:[]})).status,400);
 const payload={customer:'Alex Santos',address:'128 Maple Street',notes:'No onions',requestId:'unique-test',items:[{id:'classic',quantity:2},{id:'tea',quantity:1}]};
 const res=await post(payload);assert.equal(res.status,201);const order=await res.json();assert.equal(order.total,447);assert.equal(order.stage,0);
 assert.equal((await(await post(payload)).json()).id,order.id,'idempotent checkout');
 const readDesk = async () => (await fetch(api+'/api/orders')).json();
 const readTracker = async () => {
  const response = await fetch(api+`/api/orders/${order.id}/status`);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  return response.json();
 };
 assert.deepEqual(await readDesk(),[order]);
 assert.deepEqual(await readTracker(),order);
 await sleep(100);
 assert.deepEqual(await readTracker(),order);
 let current=order;
 for(let stage=1;stage<=4;stage++){
  const response=await fetch(api+`/api/orders/${order.id}/status`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({stage,version:current.version})});
  assert.equal(response.status,200);
  current=await response.json();
  assert.equal((await readTracker()).stage,stage);
  assert.deepEqual(await readDesk(),[current]);
 }
 assert.equal(current.history.length,5);
 const stale=await fetch(api+`/api/orders/${order.id}/status`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({stage:1,version:0})});assert.equal(stale.status,409);
 const exited=new Promise(resolve=>staff.once('exit',resolve));staff.kill();await exited;staff=start(4411,{DATA_DIR:data});
 let persisted;for(let i=0;i<80;i++){try{const r=await fetch(api+`/api/orders/${order.id}/status`);if(r.ok){persisted=await r.json();break;}}catch{}await sleep(100);}assert.equal(persisted.status,'Delivered');assert.equal(persisted.total,447);
 for(const port of [4411]){const r=await fetch(`http://127.0.0.1:${port}/`);assert.equal(r.status,200);const html=await r.text();for(const m of html.matchAll(/(?:src|href)="(\/assets\/[^\"]+)"/g))assert.equal((await fetch(`http://127.0.0.1:${port}${m[1]}`)).status,200);}
});
