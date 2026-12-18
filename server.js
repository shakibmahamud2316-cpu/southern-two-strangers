const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000;
let waiting=null; const rooms=new Map(), clients=new Map();
const bad=/(\b[\w.+-]+@[\w-]+\.[\w.]+\b)|(\+?8801[3-9]\d{8})|(\b01[3-9]\d{8}\b)/i;
function send(res,code,obj){res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(obj))}
function body(req){return new Promise(r=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{try{r(JSON.parse(d||'{}'))}catch{r({})}})})}
function emit(id,event,data){const c=clients.get(id);if(c)c.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)}
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://x'); if(u.searchParams.get('path'))u.pathname='/api/'+u.searchParams.get('path');
 if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end(fs.readFileSync(path.join(__dirname,'public','index.html')))}
 if(u.pathname==='/api/join'&&req.method==='POST'){const b=await body(req);const nick=String(b.nickname||'Stranger').slice(0,24).replace(/[<>]/g,'');const id=crypto.randomUUID();
  if(waiting&&waiting.id!==id&&waiting.nick.toLowerCase()!==nick.toLowerCase()){const room=crypto.randomUUID();const peer=waiting;waiting=null;rooms.set(room,[peer.id,id]);emit(peer.id,'matched',{room,peer:nick});return send(res,200,{id,room,peer:peer.nick,status:'matched'})}
  waiting={id,nick};return send(res,200,{id,status:'waiting'})}
 if(u.pathname==='/api/events'){const id=u.searchParams.get('id');res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache',Connection:'keep-alive'});clients.set(id,res);req.on('close',()=>clients.delete(id));return}
 if(u.pathname==='/api/message'&&req.method==='POST'){const b=await body(req);const text=String(b.text||'').trim().slice(0,500);
  if(!text)return send(res,400,{error:'Empty message'}); if(bad.test(text))return send(res,400,{error:'Email / phone number share kora jabe na.'});
  const members=rooms.get(b.room)||[];const peer=members.find(x=>x!==b.id);if(!peer)return send(res,400,{error:'Chat sesh hoye gese.'});
  emit(peer,'message',{text});return send(res,200,{ok:true})}
 if(u.pathname==='/api/react'&&req.method==='POST'){const b=await body(req);const members=rooms.get(b.room)||[];const peer=members.find(x=>x!==b.id);if(peer)emit(peer,'react',{emoji:String(b.emoji||'❤️').slice(0,4)});return send(res,200,{ok:true})}
 if(u.pathname==='/api/leave'&&req.method==='POST'){const b=await body(req);if(waiting&&waiting.id===b.id)waiting=null;
  const members=rooms.get(b.room)||[];members.filter(x=>x!==b.id).forEach(x=>emit(x,'left',{}));rooms.delete(b.room);return send(res,200,{ok:true})}
 res.writeHead(404);res.end('Not found');
});
if(require.main===module)server.listen(PORT,()=>console.log('Southern Two Strangers running on',PORT));
module.exports=server;
