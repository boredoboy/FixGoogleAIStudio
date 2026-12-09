const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('appApi', {
  readClipboard: () => ipcRenderer.invoke('clipboard-read'),
  writeClipboard: (text) => ipcRenderer.invoke('clipboard-write', text),
  processMarkdown: (rawText, options) => ipcRenderer.invoke('process-markdown', rawText, options),
  openFile: () => ipcRenderer.invoke('open-file'),
  saveSingleFile: (payload) => ipcRenderer.invoke('save-single-file', payload),
  saveAllFiles: (blocks) => ipcRenderer.invoke('save-all-files', blocks),
  openFolder: (dirPath) => ipcRenderer.invoke('open-folder', dirPath),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
});