import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
const port=4201;

test('real transport lifecycle', {timeout:55000}, async t=>{
 const child=spawn(process.execPath,['backend/server.mjs'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
 t.after(()=>child.kill());
 const base=`http://127.0.0.1:${port}`;
 let ready=false;
 for(let i=0;i<60;i++){try{if((await fetch(base+'/health')).ok){ready=true;break;}}catch{}await sleep(100);}
 assert.ok(ready,'server starts');

 const created=await fetch(base+'/api/orders',{method:'POST'});assert.equal(created.status,201);
 const order=await created.json();assert.equal(order.stage,0);
 const url=base+`/api/orders/${order.id}/status`;
 let response=await fetch(url);assert.equal(response.headers.get('cache-control'),'no-store');assert.equal((await response.json()).version,0);
 assert.equal((await fetch(base+'/api/orders/missing/status')).status,404);
 const seen=new Set([0]);let state=order;
 while(state.stage<4){await sleep(3000);response=await fetch(url);state=await response.json();seen.add(state.stage);}
 assert.deepEqual([...seen],[0,1,2,3,4]);assert.equal(state.status,'Delivered');
 assert.equal((await (await fetch(url)).json()).version,state.version);
});
