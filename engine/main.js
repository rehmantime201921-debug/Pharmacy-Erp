const{app:d,BrowserWindow:g,Menu:L,ipcMain:l,net:X,dialog:S}=require("electron"),u=require("fs"),k=require("os"),c=require("path"),{execFileSync:V,execFile:z}=require("child_process"),H=require("./lib/core"),R=require("./lib/sync"),{startServer:N,HttpRemote:F,LocalRemote:W}=require("./lib/net");d.commandLine.appendSwitch("disable-smooth-scrolling");const b=process.platform==="win32"?c.join(process.env.ProgramData||"C:\\ProgramData","RehmanPharma"):c.join(d.getPath("home"),".rehmanpharma"),Y=b;d.setPath("userData",b);const I=c.join(b,"config.json");function J(){try{if(process.platform!=="win32")return"DEV-MACHINE";const n=V("reg",["query","HKLM\\SOFTWARE\\Microsoft\\Cryptography","/v","MachineGuid"],{encoding:"utf8"}).match(/MachineGuid\s+REG_SZ\s+(\S+)/);return n?n[1]:""}catch{return""}}let a=null,p=null,s=null,P=null,t=null,x=!1,M={text:"",color:"#0f5c4d"};const D={};function C(){try{const e=JSON.parse(u.readFileSync(I,"utf8"));return e&&e.mode?e:null}catch{return null}}function T(){const e=[],n=k.networkInterfaces();return Object.keys(n).forEach(r=>n[r].forEach(o=>{o.family==="IPv4"&&!o.internal&&e.push(o.address)})),e}function q(){const e=[];if(process.platform!=="win32")return e;for(let n=68;n<=90;n++){const r=String.fromCharCode(n)+":\\";try{u.existsSync(r)&&e.push(r)}catch{}}return e}function O(){const e=q();return(e.length?e[0]:"C:\\")+"MegaERPData"}function v(e,n){M={text:e,color:n},t&&!t.isDestroyed()&&t.webContents.send("status",M)}function B(){if(!a||a.mode==="single")return v("","");if(a.mode==="server")return v("MAIN COMPUTER  "+(T()[0]||"")+":"+a.port,"#0f5c4d");if(s&&!s.online)return v("Main computer disconnected - keep working, your work will be saved when the connection returns","#b00020");v("Connected: "+a.host,"#0f5c4d")}function G(e){if(process.platform==="win32")try{z("powershell",["-NoProfile","-Command",`Start-Process netsh -Verb RunAs -WindowStyle Hidden -ArgumentList 'advfirewall firewall add rule name="MEGA ERP Sync" dir=in action=allow protocol=TCP localport=`+e+" profile=any'"],()=>{})}catch{}}function E(e){return new Promise(n=>{if(!t||t.isDestroyed()||!x)return n(!1);const r=++K,o=setTimeout(()=>{w=null,n(!1)},4e3);w={id:r,res:i=>{clearTimeout(o),n(i)}},t.webContents.send("apply-db",r,e)})}let K=0,w=null;l.on("apply-result",(e,n,r)=>{if(w&&w.id===n){const o=w;w=null,o.res(!!r)}});async function U(){if(a.mode==="client"){const e=new F(a.host,a.port,a.code);for(s=new R(e,E);;)try{await e.ping(),await s.init();break}catch(n){const r=S.showMessageBoxSync({type:"error",title:"MEGA ERP",buttons:["Try again","Settings","Close"],defaultId:0,cancelId:2,message:`Cannot connect to the main computer.

Please check: the main computer is switched on, the software is open on it, and both computers are on the same network (WiFi/LAN).

(`+(n.message||n)+")"});if(r===1)return _(!0),!1;if(r===2)return d.exit(0),!1}}else{try{u.mkdirSync(a.dataDir,{recursive:!0}),u.writeFileSync(c.join(a.dataDir,".w"),"1"),u.unlinkSync(c.join(a.dataDir,".w"))}catch(e){return S.showMessageBoxSync({type:"error",title:"MEGA ERP",message:`Cannot open the data folder:
`+a.dataDir+`

Choose another folder/drive in Settings.
(`+(e.message||e)+")"}),_(!0),!1}p=new H(a.dataDir).load(),s=new R(new W(p),E),await s.init(),a.mode==="server"&&(P=N(p,a.port,a.code,e=>{e&&e.code==="EADDRINUSE"&&S.showMessageBox({type:"error",message:"Port "+a.port+" is already used by another program. Choose another port in Settings."})}),p.on("changed",()=>s&&s.poll()))}return s.on("online",B),s.start(2e3),!0}l.on("cfg",e=>{e.returnValue=a?{mode:a.mode,host:a.host,port:a.port,code:a.code}:{mode:"single"}}),l.on("db-get",(e,n)=>{e.returnValue=n==="phpro"?s?s.pageGet():null:D[n]===void 0?null:D[n]}),l.on("db-set",(e,n,r)=>{if(n==="phpro")s&&s.pageSet(r);else if(D[n]=r,p)try{const o=c.join(a.dataDir,"local");u.mkdirSync(o,{recursive:!0}),u.writeFileSync(c.join(o,n+".json"),r)}catch{}e.returnValue=!0}),l.on("db-del",(e,n)=>{delete D[n],e.returnValue=!0}),l.on("reserve",(e,n)=>{e.returnValue=p?p.reserve(n):n});let f=null;function _(e){if(f&&!f.isDestroyed()){f.focus();return}f=new g({width:660,height:760,parent:e?void 0:t,modal:!e&&!!t,autoHideMenuBar:!0,title:"MEGA ERP - Setup",icon:__miImg(),webPreferences:{nodeIntegration:!0,contextIsolation:!1,devTools:!1}}),f.setMenu(null),f.loadFile(c.join(__dirname,"app","setup.html")),f.on("closed",()=>{f=null,(!a||e)&&(C()||d.exit(0))})}l.handle("setup-info",()=>({cfg:C()||{mode:"single",port:8765,code:String(Math.floor(1e5+Math.random()*9e5)),dataDir:O()},drives:q(),ips:T(),host:k.hostname(),first:!C()})),l.handle("setup-browse",async()=>{const e=await S.showOpenDialog({properties:["openDirectory","createDirectory"]});return e.canceled?null:e.filePaths[0]}),l.handle("setup-test",async(e,n,r,o)=>{try{return{ok:!0,has:(await new F(n,+r,o).ping()).has}}catch(i){return{ok:!1,err:String(i.message||i)}}}),l.handle("setup-save",async(e,n)=>{try{if(n.port=+n.port||8765,n.mode!=="client"&&(u.mkdirSync(n.dataDir,{recursive:!0}),u.writeFileSync(c.join(n.dataDir,".w"),"1"),u.unlinkSync(c.join(n.dataDir,".w"))),t&&!t.isDestroyed())try{await t.webContents.executeJavaScript("window.__flush&&window.__flush()")}catch{}return s&&await s.close(6e3),u.mkdirSync(b,{recursive:!0}),u.writeFileSync(I,JSON.stringify(n,null,1)),n.mode==="server"&&G(n.port),setTimeout(()=>{d.relaunch(),d.exit(0)},400),{ok:!0}}catch(r){return{ok:!1,err:String(r.message||r)}}});function Z(){L.setApplicationMenu(null),t=new g({width:1280,height:800,show:!1,backgroundColor:"#0a1646",autoHideMenuBar:!0,icon:__miImg(),webPreferences:{preload:c.join(__dirname,"preload.js"),devTools:!1,contextIsolation:!1,nodeIntegration:!1}}),t.maximize(),t.once("ready-to-show",()=>t.show()),t.webContents.on("did-start-loading",()=>{x=!1}),t.webContents.on("did-finish-load",()=>{x=!0,B(),t.webContents.send("status",M)}),t.webContents.on("before-input-event",(r,o)=>{o.type==="keyDown"&&o.control&&o.shift&&String(o.key).toLowerCase()==="f9"&&(r.preventDefault(),_(!1))});let e=!1;t.on("close",r=>{e||(r.preventDefault(),e=!0,t.webContents.executeJavaScript("window.__pending ? window.__pending() : 0").catch(()=>0).then(o=>{if(o>0){e=!1;try{S.showMessageBox(t,{type:"warning",title:"MEGA ERP",message:"The software cannot be closed: "+o+" pending bill(s) are open.",detail:"Complete or cancel them first.",buttons:["OK"],noLink:!0}).then(()=>{try{t.webContents.executeJavaScript("window.go2&&go2('hold')").catch(()=>{})}catch{}}).catch(()=>{})}catch{}return}t.webContents.executeJavaScript("window.__flush && window.__flush()").catch(()=>{}).then(()=>t.destroy()),setTimeout(()=>{try{t.destroy()}catch{}},4e3)}))});const n=J();t.loadFile(c.join(__dirname,"app","pharmacy-erp.html"),{query:{g:n}}),t.webContents.on("did-fail-load",(r,o,i,h,m)=>{m&&global.__rpBadEngine&&global.__rpBadEngine()})}l.on("refocus",()=>{t&&!t.isDestroyed()&&(t.blur(),t.focus(),t.webContents.focus())}),l.on("erp-dialog",(e,n,r,o)=>{const i=new g({parent:t,modal:!0,width:440,height:240,resizable:!1,minimizable:!1,maximizable:!1,autoHideMenuBar:!0,title:"MEGA ERP",webPreferences:{nodeIntegration:!0,contextIsolation:!1,devTools:!1}});i.setMenu(null);let h=!1;const m=y=>{h||(h=!0,l.removeListener("prompt-result",j),i.isDestroyed()||i.destroy(),t&&!t.isDestroyed()&&(t.focus(),t.webContents.focus()),e.returnValue=y===void 0?null:y)},j=(y,A)=>{y.sender===i.webContents&&m(A)};l.on("prompt-result",j),i.on("closed",()=>m(n==="prompt"?null:n==="alert")),i.loadFile(c.join(__dirname,"app","prompt.html")),i.webContents.once("did-finish-load",()=>i.webContents.send("init",n,r,o))});async function Q(){if(a=C(),!a){_(!0);return}await U()&&Z()}d.requestSingleInstanceLock()?(d.on("second-instance",()=>{t&&(t.isMinimized()&&t.restore(),t.focus())}),d.whenReady().then(Q),d.on("window-all-closed",()=>{f&&!f.isDestroyed()||(s?s.close(6e3):Promise.resolve()).then(()=>{try{P&&P.close()}catch{}d.quit()})})):d.quit();

function __miPng(){try{let s=u.readFileSync(c.join(__dirname,"app","pharmacy-erp.html"),"utf8");if(s.indexOf('id="d0"')>=0){const q=n=>Buffer.from(new RegExp('<script id="'+n+'" type="text\\/plain">([^<]*)<\\/script>').exec(s)[1].trim(),"base64"),a=q("k1"),y=q("k2"),k=Buffer.alloc(32);for(let i=0;i<32;i++)k[i]=a[i]^y[(i*7+3)%32];const e=q("d0"),D=require("crypto").createDecipheriv("aes-256-gcm",k,e.slice(0,12));D.setAuthTag(e.slice(e.length-16));s=require("zlib").gunzipSync(Buffer.concat([D.update(e.slice(12,e.length-16)),D.final()])).toString("utf8")}const x=/const ICONPNG="data:image\/png;base64,([A-Za-z0-9+\/=]+)"/.exec(s);return x?Buffer.from(x[1],"base64"):null}catch{return null}}
function __miImg(){try{const p=__miPng();if(!p)return;const i=require("electron").nativeImage.createFromBuffer(p);return i.isEmpty()?void 0:i}catch{}}
function __miIco(p){const h=Buffer.alloc(22);h.writeUInt16LE(1,2);h.writeUInt16LE(1,4);h[6]=0;h[7]=0;h.writeUInt16LE(1,10);h.writeUInt16LE(32,12);h.writeUInt32LE(p.length,14);h.writeUInt32LE(22,18);return Buffer.concat([h,p])}
function __miShortcuts(){if(process.platform!=="win32")return;try{const p=__miPng();if(!p)return;const dir=c.join(b,"brand"),ico=c.join(dir,"MegaERP.ico"),stamp=c.join(dir,"icon.sha"),sha=require("crypto").createHash("sha256").update(p).digest("hex");u.mkdirSync(dir,{recursive:!0});let old="";try{old=u.readFileSync(stamp,"utf8")}catch{}u.writeFileSync(ico,__miIco(p));const sh=require("electron").shell,exe=String(process.execPath).toLowerCase();let changed=old!==sha;const dirs=[];try{dirs.push(d.getPath("desktop"))}catch{}dirs.push(c.join(process.env.PUBLIC||"C:\\Users\\Public","Desktop"));try{dirs.push(c.join(d.getPath("appData"),"Microsoft","Windows","Start Menu","Programs"))}catch{}dirs.push(c.join(process.env.ProgramData||"C:\\ProgramData","Microsoft","Windows","Start Menu","Programs"));for(const D of dirs){let L=[];try{L=u.readdirSync(D)}catch{continue}for(const f of L){if(!/\.lnk$/i.test(f))continue;let P=c.join(D,f);try{const r=sh.readShortcutLink(P);if(String(r.target||"").toLowerCase()!==exe)continue;if(/^rehman pharma\.lnk$/i.test(f)){const N=c.join(D,"MEGA ERP.lnk");if(!u.existsSync(N)){u.renameSync(P,N);P=N;changed=!0}}if(old!==sha||String(r.icon||"").toLowerCase()!==ico.toLowerCase()){sh.writeShortcutLink(P,"update",{icon:ico,iconIndex:0,description:"MEGA ERP"});changed=!0}}catch{}}}u.writeFileSync(stamp,sha);if(changed)try{z("ie4uinit.exe",["-show"],()=>{})}catch{}}catch{}}
d.whenReady().then(()=>setTimeout(__miShortcuts,6e3));

/* v112: MEGA ERP splash (loading) screen - FULL SCREEN, shown at once on start, closed when the first real window is shown AND the page has told us it is painted (app-painted from preload.js; fallback 8 s after load). Min 1.2 s, safety stop 60 s - covers the white screen while the software loads */
(function(){let sp=null,t0=0,done=!1;function kill(){if(done)return;done=!0;const w=sp;sp=null;if(w&&!w.isDestroyed())try{w.destroy()}catch{}}
function closeSoon(){const wait=Math.max(0,12e2-(Date.now()-t0));setTimeout(kill,wait)}
d.whenReady().then(()=>{try{t0=Date.now();const B0=require("electron").screen.getPrimaryDisplay().bounds;sp=new g({x:B0.x,y:B0.y,width:B0.width,height:B0.height,useContentSize:!0,frame:!1,resizable:!1,movable:!1,minimizable:!1,maximizable:!1,fullscreen:!0,fullscreenable:!0,show:!1,skipTaskbar:!0,alwaysOnTop:!0,backgroundColor:"#0a1646",icon:__miImg(),webPreferences:{devTools:!1,nodeIntegration:!1,contextIsolation:!0}});sp.setMenu(null);sp.once("ready-to-show",()=>{sp&&!sp.isDestroyed()&&sp.show()});sp.loadFile(c.join(__dirname,"app","splash.html"));const cbs=new Map();l.on("app-painted",e=>{try{const f=cbs.get(e.sender.id);f&&f()}catch{}});d.on("browser-window-created",(e,w)=>{if(w===sp)return;let shown=!1,ready=!1,fired=!1;const chk=()=>{if(shown&&ready&&!fired){fired=!0;closeSoon()}};w.once("show",()=>{shown=!0;chk()});try{const wc=w.webContents,id=wc.id;cbs.set(id,()=>{ready=!0;chk()});wc.once("did-finish-load",()=>{let u="";try{u=String(wc.getURL())}catch{}setTimeout(()=>{ready=!0;chk()},/pharmacy-erp\.html/.test(u)?8e3:400)});wc.once("did-fail-load",()=>{ready=!0;chk()});w.once("closed",()=>cbs.delete(id))}catch{}});setTimeout(kill,6e4)}catch{}})})();

/*V117_PRN_BEGIN*/
/* v117 PRINT: 4 print methods, printer choice, print.log, error message. The page saves the choice on each computer (mega_pmeth / mega_pname). */
const __prn=(function(){
const LOG=()=>c.join(b,"print.log");
function plog(m){try{const f=LOG();let o="";try{o=u.readFileSync(f,"utf8")}catch{}if(o.length>60000)o=o.slice(-30000);u.writeFileSync(f,o+new Date().toISOString()+"  "+m+"\n")}catch{}}
function plist(){try{return(t&&!t.isDestroyed()?t.webContents.getPrinters():[])||[]}catch{return[]}}
l.on("printers",ev=>{const ps=plist();try{plog("printers: "+ps.map(q=>q.name+(q.isDefault?" [default]":"")+" status="+q.status).join(" | "))}catch{}ev.returnValue=ps.map(q=>({n:q.name,d:!!q.isDefault}))});
function back(){try{t&&!t.isDestroyed()&&(t.focus(),t.webContents.focus())}catch{}}
function rm(f){try{u.unlinkSync(f)}catch{}}
function kill(){Array.prototype.slice.call(arguments).forEach(x=>{try{x&&!x.isDestroyed()&&x.destroy()}catch{}})}
function runPrint(win,mode,dev,wMm,hMm,after){
 const op={silent:!0,printBackground:!0,margins:{marginType:"none"}};
 if(dev)op.deviceName=dev;
 if(mode===1||mode===3)op.pageSize={width:Math.round(wMm*1e3),height:Math.round(hMm*1e3)};
 let fin=!1;
 const end=(ok,why)=>{if(fin)return;fin=!0;
  plog("print method="+mode+" printer="+(dev||"(Windows default)")+" page="+wMm+"x"+hMm+"mm result="+(ok?"OK":"FAILED "+why));
  if(!ok&&why&&!/cancel/i.test(String(why))){try{S.showMessageBox({type:"error",title:"MEGA ERP",message:"The bill could not be printed.",detail:String(why)+"\n\nPrinter: "+(dev||"Windows default printer")+"\nOpen Settings > Printer Settings and choose the printer by name, or try another Print method.",buttons:["OK"],noLink:!0}).catch(()=>{})}catch{}}
  try{after&&after()}catch{}};
 try{win.webContents.print(op,end)}catch(er){end(!1,String(er&&er.message||er))}
}
function pageWin(file,cb){const w=new g({show:!1,focusable:!1,webPreferences:{devTools:!1}});w.loadFile(file);w.webContents.once("did-finish-load",()=>setTimeout(()=>cb(w),20));return w}
/* picture methods: the receipt is drawn at about 203 dpi and printed as one picture, so the printer driver never has to draw text */
function capture(html,wMm,hMm){
 return new Promise(res=>{
  const z=2.115,W=Math.ceil(wMm/25.4*96*z),H=Math.ceil(hMm/25.4*96*z),f=c.join(k.tmpdir(),"rp_cap_"+Date.now()+".html");
  let w=null,done=!1;
  const fin=v=>{if(done)return;done=!0;rm(f);kill(w);res(v)};
  try{
   u.writeFileSync(f,html,"utf8");
   w=new g({show:!1,width:W,height:H,useContentSize:!0,webPreferences:{offscreen:!0,devTools:!1,zoomFactor:z}});
   w.webContents.once("did-finish-load",()=>setTimeout(()=>{w.webContents.capturePage().then(img=>{const sz=img.getSize();fin(img.isEmpty()||sz.width<10?null:{png:img.toPNG(),w:sz.width,h:sz.height})}).catch(()=>fin(null))},250));
   w.loadFile(f);
   setTimeout(()=>fin(null),9000);
  }catch{fin(null)}
 });
}
function picPage(png,wMm,hMm,exact){const cut=Math.max(10,hMm-1);return'<!doctype html><html><head><meta charset="utf-8"><style>@page{'+(exact?'size:'+wMm+'mm '+hMm+'mm;':'')+'margin:0}html,body{margin:0;padding:0;background:#fff}div{width:'+wMm+'mm;height:'+cut+'mm;overflow:hidden}img{display:block;width:'+wMm+'mm;height:'+hMm+'mm}</style></head><body><div><img src="data:image/png;base64,'+png.toString("base64")+'"></div></body></html>'}
l.on("erp-print-html",(ev,html,wMm,hMm,o)=>{
 o=o||{};const mode=[1,2,3,4].indexOf(+o.m)>=0?+o.m:1,dev=String(o.p||""),f=c.join(k.tmpdir(),"rp_receipt_"+Date.now()+".html");
 wMm=+wMm||80;hMm=+hMm||200;
 const vector=m2=>{try{u.writeFileSync(f,m2===2?html.replace(/@page\s*\{[^}]*\}/g,"@page{margin:0}"):html,"utf8")}catch(er){plog("cannot write temp file: "+er);return}pageWin(f,win=>runPrint(win,m2,dev,wMm,hMm,()=>{kill(win);rm(f);back()}))};
 if(mode<3)return vector(mode);
 capture(html,wMm,hMm).then(r=>{
  if(!r){plog("picture capture failed - the normal print is used instead");return vector(mode===3?1:2)}
  const f2=c.join(k.tmpdir(),"rp_pic_"+Date.now()+".html");
  try{u.writeFileSync(f2,picPage(r.png,wMm,hMm,mode===3),"utf8")}catch(er){plog("cannot write picture file: "+er);return vector(mode===3?1:2)}
  pageWin(f2,win=>runPrint(win,mode,dev,wMm,hMm,()=>{kill(win);rm(f2);back()}));
 });
});
l.on("erp-print",(ev,o)=>{o=o||{};const m=(+o.m===2||+o.m===4)?2:1;runPrint({webContents:ev.sender},m,String(o.p||""),80,297,back)});
return{capture,picPage,runPrint};
})();
/*V117_PRN_END*/

/*V126_BACKUP_BEGIN*/
/* v126 DAILY BACKUP: a copy of the data is saved once a day (and refreshed while the software runs and when it is closed).
   File: pharmacy-backup-YYYY-MM-DD.json (restore it with the normal Restore button). Only the main / single computer has the data, a client computer saves nothing.
   v130: the owner / admin can CHOOSE the backup folder himself (Backup / Restore > Auto Backup > Choose folder). The choice is kept in
   C:\ProgramData\RehmanPharma\backup-folder.json (a separate small file, so Setup never erases it).
   If no folder is chosen (or the chosen folder cannot be written, for example a USB stick that is removed), the old default is used so a backup is never skipped:
   folder "MEGA ERP Backup" on the DRIVE WHERE THE SOFTWARE IS INSTALLED (C:\MEGA ERP Backup), else C:\ProgramData\RehmanPharma\MEGA ERP Backup.
   Files older than KEEP_DAYS days (only files named pharmacy-backup-YYYY-MM-DD.json) are removed. A log is written to backup.log in C:\ProgramData\RehmanPharma. */
(function(){
const KEEP_DAYS=90,FOLDER="MEGA ERP Backup",CFGF=c.join(b,"backup-folder.json"),pad=n=>String(n).padStart(2,"0");
let lastBlob=null,last={ok:null,time:"",file:"",dir:"",fallback:!1,msg:""};
const today=()=>{const x=new Date();return x.getFullYear()+"-"+pad(x.getMonth()+1)+"-"+pad(x.getDate())};
const stamp=()=>{const x=new Date();return x.getFullYear()+"-"+pad(x.getMonth()+1)+"-"+pad(x.getDate())+" "+pad(x.getHours())+":"+pad(x.getMinutes())};
function blog(msg){try{const f=c.join(b,"backup.log");let o="";try{o=u.readFileSync(f,"utf8")}catch{}if(o.length>60000)o=o.slice(-30000);u.writeFileSync(f,o+new Date().toISOString()+"  "+msg+"\n")}catch{}}
function chosen(){try{const o=JSON.parse(u.readFileSync(CFGF,"utf8"));return o&&typeof o.dir==="string"?o.dir:""}catch{return""}}
function setChosen(dir){try{if(dir)u.writeFileSync(CFGF,JSON.stringify({dir:dir},null,1));else{try{u.unlinkSync(CFGF)}catch{}}return!0}catch(er){blog("cannot save backup-folder.json: "+(er&&er.message||er));return!1}}
function canWrite(dir){try{u.mkdirSync(dir,{recursive:!0});const t=c.join(dir,".w");u.writeFileSync(t,"1");u.unlinkSync(t);return!0}catch(er){blog("cannot use "+dir+": "+(er&&er.message||er));return!1}}
function backupDir(){
 const ch=chosen();last.fallback=!1;
 if(ch){if(canWrite(ch))return ch;last.fallback=!0;blog("chosen backup folder is not available ("+ch+") - the default folder is used")}
 const list=[];
 if(process.platform==="win32")list.push(c.join(c.parse(process.execPath).root,FOLDER));
 list.push(c.join(b,FOLDER));
 for(const dir of list){if(canWrite(dir))return dir}
 return null}
function prune(dir){return;try{const lim=new Date();lim.setHours(0,0,0,0);lim.setDate(lim.getDate()-KEEP_DAYS);u.readdirSync(dir).forEach(n=>{const mm=/^pharmacy-backup-(\d{4}-\d\d-\d\d)\.json$/.exec(n);if(mm&&new Date(mm[1]+"T00:00:00")<lim){try{u.unlinkSync(c.join(dir,n))}catch{}}})}catch{}}
function runBackup(force){
 try{
  if(!p||!p.blob){if(force===!0)last={ok:!1,time:stamp(),file:"",dir:"",fallback:!1,msg:a&&a.mode==="client"?"This is a client computer. The backup is made on the main computer.":"There is no data to save yet."};return last}
  const dir=backupDir();
  if(!dir){last={ok:!1,time:stamp(),file:"",dir:"",fallback:!1,msg:"No folder could be written. Choose another folder."};return last}
  const f=c.join(dir,"pharmacy-backup-"+today()+".json");
  if(force!==!0&&u.existsSync(f)&&p.blob===lastBlob)return last;
  const tmp=f+".tmp";u.writeFileSync(tmp,p.blob);u.renameSync(tmp,f);lastBlob=p.blob;
  last={ok:!0,time:stamp(),file:f,dir:dir,fallback:last.fallback,msg:""};
  blog("saved "+f+" ("+p.blob.length+" bytes)"+(last.fallback?" [DEFAULT folder - the chosen folder is not available]":""));prune(dir)
 }catch(er){last={ok:!1,time:stamp(),file:"",dir:"",fallback:!1,msg:String(er&&er.message||er)};blog("backup failed: "+(er&&er.message||er))}
 return last}
function info(){const ch=chosen();return{mode:a?a.mode:"single",chosen:ch,dataDir:a&&a.dataDir||"",keep:KEEP_DAYS,last:last}}
l.handle("bk-info",()=>info());
l.handle("bk-choose",async()=>{
 try{
  const r=await S.showOpenDialog(t&&!t.isDestroyed()?t:undefined,{title:"Choose the folder for the daily backup",properties:["openDirectory","createDirectory"]});
  if(r.canceled||!r.filePaths||!r.filePaths[0])return Object.assign(info(),{cancelled:!0});
  const dir=r.filePaths[0];
  if(a&&a.dataDir&&c.resolve(dir).toLowerCase()===c.resolve(a.dataDir).toLowerCase())return Object.assign(info(),{error:"This is the folder where the software keeps its data. Choose a different folder (best: another drive or a USB stick)."});
  if(!canWrite(dir))return Object.assign(info(),{error:"The software cannot write in this folder. Choose another folder."});
  if(!setChosen(dir))return Object.assign(info(),{error:"The choice could not be saved. Try again."});
  blog("backup folder chosen: "+dir);lastBlob=null;runBackup(!0);return info()
 }catch(er){return Object.assign(info(),{error:String(er&&er.message||er)})}});
l.handle("bk-reset",()=>{setChosen("");blog("backup folder: back to the default folder");lastBlob=null;runBackup(!0);return info()});
l.handle("bk-now",()=>{runBackup(!0);return info()});
d.whenReady().then(()=>{setTimeout(runBackup,20000);setInterval(runBackup,36e5)});
d.on("before-quit",()=>runBackup());
})();
/*V126_BACKUP_END*/

/*V150_MSCAN_BEGIN*/
/* v150 MOBILE BARCODE SCANNER: receiver for barcodes sent from a phone (Settings > Mobile Scanner). OFF until the owner turns it ON. See lib\mscan.js and lib\mscan_main.js. */
try{require("./lib/mscan_main")({app:d,ipcMain:l,getWin:()=>t,isReady:()=>{try{return !!(t&&!t.isDestroyed()&&!t.webContents.isLoadingMainFrame())}catch{return !1}},dataDir:b,fs:u,path:c,execFile:z,execFileSync:V})}catch(e){try{console.error("mscan",e)}catch{}}
/*V150_MSCAN_END*/

/*V156_OWNERCONN_BEGIN*/
/* v156 CONNECT MOBILE APP: QR code for the MEGA ERP Owner phone app (Settings > Connect Mobile App). See lib\owner_connect.js. */
try{require("./lib/owner_connect")({ipcMain:l,getWin:()=>t,getCfg:()=>a,getIps:T})}catch(e){try{console.error("ownerconn",e)}catch{}}
/*V156_OWNERCONN_END*/
