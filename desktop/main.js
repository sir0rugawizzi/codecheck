const{app,BrowserWindow,protocol,net,shell}=require('electron');
const path=require('path'),{pathToFileURL}=require('url');
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true,allowServiceWorkers:true,stream:true}}]);
app.whenReady().then(()=>{
 const root=path.join(__dirname,'web');
 protocol.handle('app',req=>{let file=path.join(root,decodeURIComponent(new URL(req.url).pathname));
  if(file!==root&&!file.startsWith(root+path.sep))return new Response('',{status:403});
  if(file===root||file===root+path.sep)file=path.join(root,'index.html');
  return net.fetch(pathToFileURL(file).toString())});
 const win=new BrowserWindow({width:1100,height:800,autoHideMenuBar:true,icon:path.join(__dirname,'icon.png')});
 win.webContents.setWindowOpenHandler(({url})=>{if(url.startsWith('https:'))shell.openExternal(url);return{action:'deny'}});
 win.loadURL('app://codecheck/index.html')});
app.on('window-all-closed',()=>app.quit());
