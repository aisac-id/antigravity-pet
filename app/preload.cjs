const { contextBridge, ipcRenderer } = require("electron");
const kirim = (k) => (x) => ipcRenderer.send(k, x);
contextBridge.exposeInMainWorld("pet", {
  dengar: (k, f) => { if (["atur", "karakter", "info", "kursor", "pose", "pamit", "bunyi"].includes(k)) ipcRenderer.on(k, (_, x) => f(x)); },
  mulai: kirim("mulai"), siap: kirim("siap"), tembus: kirim("tembus"), seret: kirim("seret"), menu: kirim("menu"), galat: kirim("galat"),
});
