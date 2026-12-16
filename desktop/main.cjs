/* Optional desktop QA shell, not the native Unreal game. Requires a separately installed Electron. */
const {app,BrowserWindow}=require('electron');
const path=require('node:path');
const fs=require('node:fs');
const page=path.resolve(__dirname,'..','Skelly_Online_R19.html');
app.whenReady().then(async()=>{
  if(!fs.existsSync(page)){console.error('Build or place Skelly_Online_R19.html beside desktop/ first.');app.exit(1);return;}
  const win=new BrowserWindow({width:1440,height:900,minWidth:390,minHeight:650,autoHideMenuBar:true,backgroundColor:'#0b1315',title:'Skelly Online — R19 local preview',webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',event=>event.preventDefault());
  win.webContents.on('will-redirect',event=>event.preventDefault());
  win.webContents.session.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_details,done)=>done({cancel:true}));
  win.webContents.session.setPermissionRequestHandler((_contents,_permission,done)=>done(false));
  win.webContents.session.setPermissionCheckHandler(()=>false);
  win.webContents.on('before-input-event',(event,input)=>{if(input.type==='keyDown'&&input.key==='F11'){event.preventDefault();win.setFullScreen(!win.isFullScreen());}});
  try{await win.loadFile(page);}catch(e){console.error(e.message);app.exit(1);}
}).catch(e=>{console.error(e.message);app.exit(1);});
app.on('window-all-closed',()=>app.quit());
