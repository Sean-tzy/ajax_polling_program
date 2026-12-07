import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=path.resolve(fileURLToPath(new URL('../frontend/dist/',import.meta.url)));
function json(res,status,data){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
async function staticFile(req,res){try{let file=path.resolve(root,'.'+(new URL(req.url,'http://local').pathname==='/'?'/index.html':decodeURIComponent(new URL(req.url,'http://local').pathname)));if(!file.startsWith(root+path.sep))return json(res,403,{error:'Forbidden'});const data=await readFile(file);res.writeHead(200,{'Content-Type':{'.html':'text/html','.css':'text/css','.js':'text/javascript'}[path.extname(file)]||'application/octet-stream'});res.end(data);}catch{json(res,404,{error:'Not found'});}}

import {mkdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
const menu=[{id:'classic',name:'Classic smash',description:'Double beef, cheddar, house sauce',price:189,icon:'🍔',category:'Burgers'},{id:'chicken',name:'Crispy chicken',description:'Golden chicken, slaw, spicy mayo',price:179,icon:'🥪',category:'Burgers'},{id:'fries',name:'Loaded fries',description:'Crispy potatoes, cheese, herbs',price:99,icon:'🍟',category:'Sides'},{id:'tea',name:'Peach iced tea',description:'Fresh brewed, peach, lemon',price:69,icon:'🧋',category:'Drinks'},{id:'cookie',name:'Choco cookie',description:'Warm chocolate chunks, sea salt',price:59,icon:'🍪',category:'Dessert'},{id:'combo',name:'The comfort combo',description:'Classic smash, fries & iced tea',price:299,icon:'🍱',category:'Combos'}];
const stages=['Order Placed','Preparing','Out for Delivery','Arriving Soon','Delivered'];
const dataDir=process.env.DATA_DIR||fileURLToPath(new URL('./data/',import.meta.url));mkdirSync(dataDir,{recursive:true});const file=path.join(dataDir,'orders.json');let orders=[];try{orders=JSON.parse(readFileSync(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
function persist(){writeFileSync(file+'.tmp',JSON.stringify(orders,null,2));renameSync(file+'.tmp',file);}

async function body(req){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>16384)throw Error('Request too large');}try{return JSON.parse(raw);}catch{throw Error('Invalid JSON');}}
const server=http.createServer(async(req,res)=>{
 const origin=req.headers.origin;if(['http://127.0.0.1:5173','http://localhost:5173'].includes(origin))res.setHeader('Access-Control-Allow-Origin',origin);
 res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Access-Control-Allow-Methods','GET,POST,PATCH,OPTIONS');
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
 try{
 if(req.url==='/health')return json(res,200,{ok:true});
 if(req.url==='/api/menu'&&req.method==='GET')return json(res,200,menu);
 if(req.url==='/api/orders'&&req.method==='GET')return json(res,200,orders);
 if(req.url==='/api/orders'&&req.method==='POST'){
  const input=await body(req);if(typeof input.customer!=='string'||!input.customer.trim()||input.customer.length>80||typeof input.address!=='string'||!input.address.trim()||input.address.length>240)throw Error('Customer name and delivery address are required');
  if(!Array.isArray(input.items)||!input.items.length||input.items.length>30)throw Error('Choose at least one menu item');
  const items=input.items.map(i=>{const product=menu.find(p=>p.id===i.id);if(!product||!Number.isInteger(i.quantity)||i.quantity<1||i.quantity>20)throw Error('Invalid item or quantity');return {...product,quantity:i.quantity};});
  const key=typeof input.requestId==='string'?input.requestId.slice(0,80):null;const existing=key&&orders.find(o=>o.requestId===key);if(existing)return json(res,200,existing);
  const now=Date.now();const order={id:randomUUID(),requestId:key,number:String(1001+orders.length),customer:input.customer.trim(),address:input.address.trim(),notes:String(input.notes||'').slice(0,400),items,total:items.reduce((s,i)=>s+i.price*i.quantity,0),stage:0,status:stages[0],version:0,createdAt:now,updatedAt:now,history:[{status:stages[0],at:now}],payment:'Cash on delivery'};
  orders.unshift(order);try{persist();}catch(e){orders.shift();throw e;}return json(res,201,order);
 }
 const match=req.url?.match(/^\/api\/orders\/([a-z0-9-]+)\/status$/);
 if(match){const order=orders.find(o=>o.id===match[1]);if(!order)return json(res,404,{error:'Order not found'});
  if(req.method==='GET')return json(res,200,order);
  if(req.method==='PATCH'){const input=await body(req);if(input.version!==order.version)return json(res,409,{error:'Order changed. Refresh and try again.'});if(input.stage!==order.stage+1||input.stage>4)return json(res,400,{error:'Advance one stage at a time'});const old=structuredClone(order);order.stage=input.stage;order.status=stages[order.stage];order.updatedAt=Date.now();order.version++;order.history.push({status:order.status,at:order.updatedAt});try{persist();}catch(e){Object.assign(order,old);throw e;}return json(res,200,order);}
 }
 return staticFile(req,res);
 }catch(e){return json(res,e.code?500:400,{error:e.code?'Could not save order. Please retry.':e.message});}
});

server.listen(Number(process.env.PORT)||4101,'127.0.0.1',()=>console.log('Staff ordering backend on 4101'));
