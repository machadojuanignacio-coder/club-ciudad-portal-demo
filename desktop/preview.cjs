const http=require('node:http');
const crypto=require('node:crypto');

const fs=require('node:fs');
const path=require('node:path');
function project(state,head){
  return (state.registry||[{id:'ana',name:'Ana Torres',number:'DEMO-1042'},{id:'leo',name:'Leo Torres',number:'DEMO-1043'}])
    .filter(p=>(state.accounts[p.id].holder||'ana')===head)
    .map(p=>{
      const a=state.accounts[p.id];
      return {name:p.name,number:p.number,holder:p.id===head,active:p.active!==false,
        charges:a.charges.map(({label,amount,due})=>({label,amount,due})),
        receipts:a.receipts.slice(0,5).map(r=>({date:r.date,id:r.id,amount:r.items.reduce((n,i)=>n+i.amount,0)}))};
    });
}
function start(read,head){
  const token=crypto.randomBytes(32).toString('hex');
  const server=http.createServer((req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
    if(req.headers.host!=='127.0.0.1:'+server.address()?.port||req.method!=='GET'){res.writeHead(403);return res.end();}
    if(req.url==='/data'&&req.headers.authorization==='Bearer '+token){
      try{
        const body=JSON.stringify(project(read(),head));
        res.setHeader('Content-Type','application/json');return res.end(body);
      }catch{res.writeHead(503);return res.end();}
    }
    if(req.url==='/'||req.url==='/preview.js'){
      res.setHeader('Content-Type',req.url==='/'?'text/html; charset=utf-8':'text/javascript; charset=utf-8');
      return res.end(fs.readFileSync(path.join(__dirname,req.url==='/'?'preview.html':'preview.js')));
    }
    res.writeHead(404);res.end();
  });
  return new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(0,'127.0.0.1',()=>{
      const stop=()=>{server.close();server.closeAllConnections();};
      const timer=setTimeout(stop,600000);timer.unref();
      resolve({url:'http://127.0.0.1:'+server.address().port+'/#'+token,stop:()=>{clearTimeout(timer);stop();}});
    });
  });
}
let live;
function stop(){
  live?.stop();
  live=null;
}
async function open(read,head){
  stop();
  live=await start(read,head);
  await require("electron").shell.openExternal(live.url);
}
module.exports={start,project,open,stop};