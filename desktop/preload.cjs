const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('pilot',{
 call:(cmd,ip,ipad)=>ipcRenderer.invoke('pilot',cmd,ip,ipad),
 change:fn=>ipcRenderer.on('change',(_event,data)=>fn(data))
});
