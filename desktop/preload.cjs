const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('clubStore',{
  preview:id=>ipcRenderer.invoke('club:preview',id),
  reportError:message=>ipcRenderer.send('club:fatal',String(message||'')),
  getItem:()=>{const result=ipcRenderer.sendSync('club:read');if(!result?.ok)throw Error('Error de lectura');return result.value;},
  setItem:(_,value)=>{if(!ipcRenderer.sendSync('club:write',value))throw Error('Error de escritura');}
});