const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("pilot", {
  call: (cmd, ip, ipad, managed) =>
    ipcRenderer.invoke("pilot", cmd, ip, ipad, managed),
  change: (fn) => ipcRenderer.on("change", (_event, data) => fn(data)),
});
