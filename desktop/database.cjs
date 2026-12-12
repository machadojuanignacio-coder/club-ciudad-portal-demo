const {DatabaseSync}=require('node:sqlite');
const {ipcMain}=require('electron');
const path=require('node:path');
module.exports=function connect(folder,getWindow,home){
  const db=new DatabaseSync(path.join(folder,'gestion-demo.sqlite'));
  db.exec("CREATE TABLE IF NOT EXISTS club (id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL CHECK(json_valid(body)))");
  const read=db.prepare('SELECT body FROM club WHERE id=1');
  const write=db.prepare('INSERT INTO club VALUES (1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body');
  function allowed(event){
    const win=getWindow();
    return win && event.senderFrame===win.webContents.mainFrame && event.senderFrame.url.startsWith(home);
  }
  ipcMain.on('club:read',event=>{
    try{event.returnValue=allowed(event)?{ok:true,value:read.get()?.body??null}:null;}
    catch{event.returnValue=null;}
  });
  ipcMain.on('club:write',(event,value)=>{
    try{
      if(!allowed(event)||typeof value!=='string'||JSON.parse(value)?.version!==1)throw Error();
      write.run(value);event.returnValue=true;
    }catch{event.returnValue=false;}
  });
  ipcMain.handle('club:preview',async(event,id)=>{
    if(!allowed(event))throw Error('Origen incorrecto');
    const snapshot=()=>JSON.parse(read.get().body);
    const state=snapshot();
    if(!Object.hasOwn(state.accounts,id))throw Error('Ficha incorrecta');
    await require('./preview.cjs').open(snapshot,state.accounts[id].holder||'ana');
  });
  return ()=>db.close();
};