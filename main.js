const { app, BrowserWindow, screen, ipcMain, Tray, nativeImage, powerMonitor } = require('electron');
const path = require('path');

let win, tray, envBridge = null;
function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: 420, height: 600,
    x: width - 450, y: height - 620,
    transparent: true, frame: false, alwaysOnTop: true,
    resizable: false, skipTaskbar: true, hasShadow: false,
    webPreferences: { nodeIntegration: true, contextIsolation: false }
  });
  win.loadFile('index.html');
  win.webContents.on('render-process-gone', () => setTimeout(() => { if (win && !win.isDestroyed()) win.reload(); }, 1000));
  app.on('child-process-gone', (e, details) => {
    if (details.type === 'GPU') setTimeout(() => { if (win && !win.isDestroyed()) win.reload(); }, 1000);
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true });
}
let trayWin = null;
function toggleTrayMenu() {
  if (trayWin && !trayWin.isDestroyed()) { trayWin.close(); trayWin = null; return; }
  const b = tray.getBounds();
  const { workArea } = screen.getPrimaryDisplay();
  const W = 150, H = 118;
  let x = Math.round(b.x + b.width / 2 - W / 2);
  x = Math.max(workArea.x + 4, Math.min(x, workArea.x + workArea.width - W - 4));
  const y = workArea.y + workArea.height - H - 6;
  trayWin = new BrowserWindow({
    width: W, height: H, x, y, frame: false, transparent: true,
    alwaysOnTop: true, resizable: false, skipTaskbar: true, hasShadow: false,
    webPreferences: { nodeIntegration: true, contextIsolation: false }
  });
  const auto = app.getLoginItemSettings().openAtLogin;
  const html = '<style>body{margin:0;font-family:Microsoft YaHei,sans-serif}' +
    '.m{background:rgba(255,245,248,.97);border:1px solid #f3c6d3;border-radius:10px;padding:4px;box-shadow:0 4px 16px rgba(0,0,0,.18)}' +
    '.i{padding:6px 10px;font-size:12px;color:#7a3b4f;border-radius:7px;cursor:pointer;display:flex;justify-content:space-between}' +
    '.i:hover{background:#ffd9e4}.s{height:1px;background:#f3c6d3;margin:3px 6px}</style>' +
    '<div class=m>' +
    '<div class=i onclick="send(\'toggle\')">显示 / 隐藏</div>' +
    '<div class=i onclick="send(\'auto\')">开机自启<span>' + (auto ? '✓' : '') + '</span></div>' +
    '<div class=s></div>' +
    '<div class=i onclick="send(\'quit\')">退出</div></div>' +
    '<script>const {ipcRenderer}=require("electron");' +
    'function send(a){ipcRenderer.send("tray-action",a)}</script>';
  trayWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  trayWin.on('blur', () => { if (trayWin && !trayWin.isDestroyed()) trayWin.close(); trayWin = null; });
}
ipcMain.on('tray-action', (e, a) => {
  if (trayWin && !trayWin.isDestroyed()) trayWin.close(); trayWin = null;
  if (a === 'toggle') { if (win.isVisible()) win.hide(); else win.show(); }
  if (a === 'auto') app.setLoginItemSettings({ openAtLogin: !app.getLoginItemSettings().openAtLogin });
  if (a === 'quit') app.quit();
});
function createTray() {
  const iconPath = path.join(__dirname, 'icon.png');
  tray = new Tray(nativeImage.createFromPath(iconPath));
  tray.setToolTip('虹色猫 Mao');
  tray.on('click', toggleTrayMenu);
  tray.on('right-click', toggleTrayMenu);
}
ipcMain.on('set-ignore', (e, ignore) => {
  if (win) win.setIgnoreMouseEvents(ignore, { forward: true });
});
ipcMain.on('drag-window', (e, dx, dy) => {
  const [x, y] = win.getPosition();
  win.setPosition(x + dx, y + dy);
});
let dragTimer = null, dragOffset = null;
ipcMain.on('drag-start', () => {
  const pt = screen.getCursorScreenPoint();
  const [x, y] = win.getPosition();
  dragOffset = { x: pt.x - x, y: pt.y - y };
  clearInterval(dragTimer);
  dragTimer = setInterval(() => {
    const p = screen.getCursorScreenPoint();
    win.setPosition(p.x - dragOffset.x, p.y - dragOffset.y);
  }, 16);
});
ipcMain.on('drag-end', () => { clearInterval(dragTimer); dragTimer = null; });
ipcMain.on('quit', () => app.quit());
ipcMain.on('ncm-login', () => {
  const { session } = require('electron');
  const fs = require('fs');
  const loginWin = new BrowserWindow({
    width: 1000, height: 700, title: '登录网易云音乐',
    webPreferences: { nodeIntegration: false, contextIsolation: true }
  });
  loginWin.loadURL('https://music.163.com/');
  const timer = setInterval(async () => {
    try {
      const cookies = await session.defaultSession.cookies.get({ domain: 'music.163.com', name: 'MUSIC_U' });
      if (cookies.length && cookies[0].value) {
        clearInterval(timer);
        fs.writeFileSync(path.join(__dirname, 'netease-cookie.txt'), cookies[0].value);
        if (!loginWin.isDestroyed()) loginWin.close();
        if (win && !win.isDestroyed()) win.webContents.send('ncm-login-ok');
      }
    } catch (e) {}
  }, 1500);
  loginWin.on('closed', () => clearInterval(timer));
});
let videoWin = null;
ipcMain.on('video-log', (e, msg) => {
  try { require('fs').appendFileSync(path.join(__dirname, 'mao-video.log'),
    new Date().toISOString() + ' ' + msg + '\n'); } catch (err) {}
});
ipcMain.on('bili-video', (e, v) => {
  if (videoWin && !videoWin.isDestroyed()) videoWin.close();
  const [mx, my] = win.getPosition();
  const { workArea } = screen.getPrimaryDisplay();
  let x = mx - 500; if (x < workArea.x) x = mx + 430;
  x = Math.max(workArea.x, Math.min(x, workArea.x + workArea.width - 500));
  const y = Math.max(workArea.y, Math.min(my + 120, workArea.y + workArea.height - 330));
  videoWin = new BrowserWindow({
    width: 500, height: 330, x, y, frame: false, alwaysOnTop: true,
    resizable: true, skipTaskbar: false, backgroundColor: '#000000',
    title: v.title || 'B站视频',
    webPreferences: { nodeIntegration: true, contextIsolation: false,
      autoplayPolicy: 'no-user-gesture-required' }
  });
  const html = '<style>html,body{margin:0;height:100%;background:#000;overflow:hidden;font-family:Microsoft YaHei,sans-serif}' +
    '#bar{position:absolute;top:0;left:0;right:0;height:34px;z-index:2;display:flex;align-items:center;' +
    'gap:6px;padding:0 8px;background:linear-gradient(rgba(0,0,0,.75),transparent);color:#fff;' +
    '-webkit-app-region:drag;user-select:none;transition:opacity .35s}' +
    'body.hideui #bar,body.hideui #ctl{opacity:0;pointer-events:none}' +
    'body.hideui{cursor:none}' +
    '#t{flex:1;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    'button{-webkit-app-region:no-drag;background:#444;color:#fff;border:0;border-radius:6px;' +
    'padding:4px 10px;cursor:pointer;font-size:12px}button:hover{background:#fb7299}' +
    '#wrap{position:relative;height:100%}video{width:100%;height:100%;display:block;background:#000}' +
    '#ctl{position:absolute;left:0;right:0;bottom:0;z-index:2;display:flex;align-items:center;gap:8px;' +
    'transition:opacity .35s;' +
    'padding:6px 10px;background:linear-gradient(transparent,rgba(0,0,0,.75));color:#fff;font-size:12px}' +
    '#seek{flex:1;accent-color:#fb7299}</style>' +
    '<div id=bar><span id=t></span><button id=fs>⛶ 全屏</button><button id=x>✕</button></div>' +
    '<div id=wrap><video id=v autoplay></video>' +
    '<div id=ctl><span id=tm>0:00 / 0:00</span>' +
    '<input id=seek type=range min=0 max=1000 value=0></div></div>' +
    '<script>const {ipcRenderer}=require("electron");' +
    'const V=' + JSON.stringify(v) + ';' +
    'document.getElementById("t").textContent=V.title||"B站视频";' +
    'const v=document.getElementById("v");v.src=V.videoUrl;' +
    'const a=new Audio(V.audioUrl);a.preload="auto";' +
    'function playAudio(){const pr=a.play();if(pr)pr.catch(()=>{})}' +
    'v.addEventListener("canplay",playAudio,{once:true});setTimeout(playAudio,600);' +
    'let audioOk=false;a.addEventListener("playing",()=>{audioOk=true});' +
    'let fellBack=false;' +
    'function audioFallback(){if(fellBack||!V.mp4Url)return;fellBack=true;const t=v.currentTime;' +
    'a.pause();v.src=V.mp4Url;v.currentTime=t;v.play();' +
    'document.getElementById("t").textContent=(V.title||"")+"（MP4兜底）";vlog("fallback")}' +
    'a.addEventListener("error",()=>{if(V.audioBackup&&a.src!==V.audioBackup){a.src=V.audioBackup;playAudio()}' +
    'else setTimeout(audioFallback,800)});' +
    'setTimeout(()=>{if(!audioOk&&a.readyState<3)audioFallback()},5000);' +
    'v.addEventListener("error",()=>{if(!fellBack&&V.videoBackup&&v.src!==V.videoBackup){' +
    'v.src=V.videoBackup;v.play()}else if(fellBack&&V.mp4Backup&&v.src!==V.mp4Backup){' +
    'v.src=V.mp4Backup;v.play()}else setTimeout(audioFallback,300)});' +
    'setTimeout(()=>{if(v.readyState<3||v.currentTime<0.5)audioFallback()},6000);' +
    'let lastT=0,stalls=0;setInterval(()=>{if(!v.paused&&v.currentTime===lastT&&v.currentTime>0){' +
    'if(++stalls>=3)audioFallback()}else stalls=0;lastT=v.currentTime},2000);' +
    'function vlog(m){ipcRenderer.send("video-log",m+" v:"+v.readyState+"/"+(v.error?v.error.code:"-")+' +
    '" t:"+v.currentTime.toFixed(1)+" a:"+a.readyState+"/"+(a.error?a.error.code:"-")+" at:"+a.currentTime.toFixed(1))}' +
    'vlog("open");' +
    'v.addEventListener("error",()=>vlog("verror"));a.addEventListener("error",()=>vlog("aerror"));' +
    'const seek=document.getElementById("seek"),tm=document.getElementById("tm");' +
    'function fmt(t){t=Math.max(0,t|0);return (t/60|0)+":"+String(t%60).padStart(2,"0")}' +
    'function toggle(){if(v.paused){v.play();if(!fellBack)a.play()}else{v.pause();a.pause()}}' +
    'let clickTimer=null;' +
    'v.onclick=()=>{clearTimeout(clickTimer);clickTimer=setTimeout(toggle,220)};' +
    'v.ondblclick=()=>{clearTimeout(clickTimer);toggleFs()};' +
    'v.onplay=()=>{if(!fellBack&&a.paused)a.play()};' +
    'v.onpause=()=>{if(!a.paused)a.pause()};' +
    'setInterval(()=>{if(audioOk&&!v.paused&&a.paused&&a.readyState>2)playAudio();' +
    'if(!a.paused&&Math.abs(a.currentTime-v.currentTime)>0.35)a.currentTime=v.currentTime;' +
    'if(v.duration){seek.value=v.currentTime/v.duration*1000;tm.textContent=fmt(v.currentTime)+" / "+fmt(v.duration)}},400);' +
    'seek.oninput=()=>{if(v.duration){const t=seek.value/1000*v.duration;v.currentTime=t;a.currentTime=t}};' +
    'function toggleFs(){const w=document.getElementById("wrap");' +
    'if(document.fullscreenElement)document.exitFullscreen();else w.requestFullscreen()}' +
    'document.getElementById("fs").onclick=toggleFs;' +
    'document.addEventListener("fullscreenchange",()=>{' +
    'document.getElementById("fs").textContent=document.fullscreenElement?"⛶ 退出全屏":"⛶ 全屏"});' +
    'document.getElementById("x").onclick=()=>window.close();' +
    'v.onended=()=>{a.pause()};' +
    'let uiTimer=null;function showUi(){document.body.classList.remove("hideui");' +
    'clearTimeout(uiTimer);uiTimer=setTimeout(()=>document.body.classList.add("hideui"),2500)}' +
    'document.addEventListener("mousemove",showUi);showUi();' +
    '</scr' + 'ipt>';
  videoWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  videoWin.on('closed', () => { videoWin = null; });
});
ipcMain.on('bili-login', () => {
  const { session } = require('electron');
  const fs = require('fs');
  const loginWin = new BrowserWindow({
    width: 1000, height: 700, title: '登录B站',
    webPreferences: { nodeIntegration: false, contextIsolation: true }
  });
  loginWin.loadURL('https://passport.bilibili.com/login');
  const timer = setInterval(async () => {
    try {
      const cookies = await session.defaultSession.cookies.get({ domain: '.bilibili.com', name: 'SESSDATA' });
      if (cookies.length && cookies[0].value) {
        clearInterval(timer);
        fs.writeFileSync(path.join(__dirname, 'bili-cookie.txt'), cookies[0].value);
        if (!loginWin.isDestroyed()) loginWin.close();
        if (win && !win.isDestroyed()) win.webContents.send('bili-login-ok');
      }
    } catch (e) {}
  }, 1500);
  loginWin.on('closed', () => clearInterval(timer));
});
// RX580 驱动 + 透明窗口花屏（睡眠唤醒/OBS/卸载三次），关硬件加速 CPU 渲染保稳
app.disableHardwareAcceleration();
app.whenReady().then(() => {
  // 学 Listen1：给网易云 CDN 请求改写 Referer，绕开防盗链
  const { session } = require('electron');
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['*://*.music.126.net/*', '*://music.163.com/*',
             '*://*.bilivideo.com/*', '*://*.bilivideo.cn/*'] },
    (details, callback) => {
      details.requestHeaders['Referer'] = details.url.includes('bilivideo')
        ? 'https://www.bilibili.com/' : 'https://music.163.com/';
      details.requestHeaders['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36';
      callback({ requestHeaders: details.requestHeaders });
    });
  // 把保存的会员凭证注入会话，CDN 请求自动带上（学 Listen1 复用登录态）
  try {
    const fs = require('fs');
    const v = fs.readFileSync(path.join(__dirname, 'netease-cookie.txt'), 'utf8').trim();
    if (v && !v.startsWith('把')) {
      session.defaultSession.cookies.set({
        url: 'https://music.163.com', name: 'MUSIC_U', value: v,
        domain: '.163.com', path: '/', secure: true,
        expirationDate: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 180
      }).catch(() => {});
    }
  } catch (e) {}
  // Ollama 需自行安装并启动（聊天功能），Mao 不负责拉起。
  createWindow(); createTray();
  // 温湿度桥接（2026-12-29）：pythonw 隐藏拉起读 Uno 串口写 mao-env.json；
  // 独立进程，启动失败/崩溃只影响温湿度播报，不影响 Mao 本体。
  try {
    const { spawn } = require('child_process');
    envBridge = spawn('pythonw',
      [path.join(__dirname, 'mao-env-bridge.py')],
      { windowsHide: true, cwd: __dirname });
    envBridge.on('error', () => { envBridge = null; });
    envBridge.on('exit', () => { envBridge = null; });
  } catch (e) { envBridge = null; }
  powerMonitor.on('resume', () => {
    setTimeout(() => { if (win && !win.isDestroyed()) win.reload(); }, 1500);
  });
});
app.on('before-quit', () => { try { if (envBridge) envBridge.kill(); } catch (e) {} });
app.on('window-all-closed', () => app.quit());
