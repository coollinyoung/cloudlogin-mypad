// 只將主程序提供的操作橋接給桌面，不把檔案系統、私鑰或完整 IPC 物件暴露給頁面。
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("pilot", {
  call: (cmd, ip, ipad, managed, accessMode, consent) =>
    ipcRenderer.invoke("pilot", cmd, ip, ipad, managed, accessMode, consent),
  change: (fn) => ipcRenderer.on("change", (_event, data) => fn(data)),
});
