import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createStore } from './order.mjs';
const root=path.resolve(fileURLToPath(new URL('../frontend/dist/',import.meta.url)));
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
function json(res,code,data){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
async function staticFile(req,res){
 try {const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root+path.sep)&&file!==path.join(root,'index.html'))return json(res,403,{error:'Forbidden'});const body=await readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(body);}catch{json(res,404,{error:'Not found. For production, run npm run build first.'});}
}

const store=createStore();
const server=http.createServer((req,res)=>{
 res.setHeader('Access-Control-Allow-Origin','http://127.0.0.1:5173');
 if(req.method==='POST'&&req.url==='/api/orders')return json(res,201,store.create());
 const match=req.url?.match(/^\/api\/orders\/([a-z0-9-]+)\/status$/);
 if(req.method==='GET'&&match){const o=store.get(match[1]);return json(res,o?200:404,o||{error:'Order not found'});}
 if(req.url==='/health')return json(res,200,{ok:true,transport:'polling'});
 staticFile(req,res);
});
server.listen(Number(process.env.PORT)||4101,'127.0.0.1',()=>console.log('Polling backend: http://127.0.0.1:4101'));

