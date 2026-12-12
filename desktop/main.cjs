const { app, BrowserWindow, Menu, dialog, shell, protocol, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const verify = process.argv.includes('--verify-install');
const home = 'ciudad://gestion/';
const root = path.join(__dirname,'portal');
const report = path.join(os.tmpdir(),'ccba-desktop-verification.json');
if (verify) app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'ccba-verify-')));
protocol.registerSchemesAsPrivileged([{scheme:'ciudad',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
function serve(request) {
  const url = new URL(request.url);
  const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const type = types[path.extname(file)];
  if (url.host !== 'gestion' || !type || !/^(assets\/)?[a-zA-Z0-9_.-]+$/.test(file)) return new Response(null,{status:404});
  try {
    return new Response(fs.readFileSync(path.join(root,file)),{headers:{
      'Content-Type':type,
      'Content-Security-Policy':"default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-src 'none'; connect-src 'self'"
    }});
  } catch { return new Response(null,{status:404}); }
}

async function exportCopy(win) {
  const contents = await win.webContents.executeJavaScript("window.clubStore.getItem('ccba-portal-demo-v1')");
  if (!contents) return dialog.showMessageBox(win,{message:'Aún no hay cambios locales para exportar.'});
  const target = await dialog.showSaveDialog(win,{defaultPath:'Club-Ciudad-'+new Date().toISOString().slice(0,10)+'.json',filters:[{name:'Datos de la demo',extensions:['json']}]});
  if (target.canceled) return;
  try {
    await fs.promises.writeFile(target.filePath,JSON.stringify(JSON.parse(contents),null,2));
    await dialog.showMessageBox(win,{message:'Datos exportados.'});
  } catch (error) { dialog.showErrorBox('Error de exportación',error.message); }
}

const pkg = require('./package.json');

function desktopMenu(win) {
  const go = (label,route,accelerator) => ({label,accelerator,click:()=>win.loadURL(home+'#'+route)});
  return Menu.buildFromTemplate([
    {label:'Gestión',submenu:[
      go('Resumen','admin/panel','Ctrl+1'),go('Socios','admin','Ctrl+2'),go('Actividades','admin/actividades','Ctrl+3'),
      go('Auditoría','admin/auditoria','Ctrl+7'),
      {type:'separator'},
      go('Turno y arqueo','admin/turno','Ctrl+4'),go('Cobrar','admin/caja','Ctrl+5'),go('Cobros en caja','admin/recibos'),
      {type:'separator'},
      go('Tesorería · Resumen','tesoreria','Ctrl+6'),go('Tesorería · Conciliación','tesoreria/conciliar'),
      go('Tesorería · Cuotas','tesoreria/cuotas'),go('Tesorería · Cierres','tesoreria/cierres'),
      {type:'separator'},
      go('Comisión Directiva','comision','Ctrl+8'),
      {type:'separator'},{label:'Exportar datos locales…',click:()=>exportCopy(win)},
      {label:'Imprimir…',accelerator:'Ctrl+P',click:()=>win.webContents.print()},
      {label:'Salir',role:'quit'}
    ]},
    {label:'Edición',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},
    {label:'Vista',submenu:[
      go('Portal del socio','inicio','Ctrl+9'),go('Mi familia','familia'),
      {type:'separator'},{role:'reload'},{role:'zoomIn'},{role:'zoomOut'},{role:'resetZoom'},{role:'togglefullscreen'}
    ]}
  ]);
}

async function verifyViews(win) {
  const results = [];
  for (const route of ['admin/panel','admin','admin/actividades','admin/turno','admin/caja','tesoreria','admin/auditoria','comision','inicio']) {
    await win.loadURL(home+'#'+route);
    if (route === 'admin/panel') {
      const success = await win.webContents.executeJavaScript(`(async()=>{
        const input=document.querySelector('#quick-search');
        if (!input) return false;
        input.value='Leo';
        input.dispatchEvent(new Event('input'));
        const results=document.querySelectorAll('#member-rows tr');
        if (results.length!==1 || document.querySelector('#member').value!=='leo') return false;
        document.querySelector('[data-file-tab="Datos"]').click();
        if (!document.querySelector('#member-file').textContent.includes('familia@example.test')) return false;
        for (const label of ['Pagos','Actividades','Cuenta']) {
          document.querySelector('[data-file-tab="'+label+'"]').click();
          if (document.querySelector('.file-tabs [aria-pressed=true]').textContent!==label) return false;
        }
        document.querySelector('[data-file-tab="Familia"]').click();
        const family=document.querySelector('#member-file');
        if (!family.textContent.replace(/[^0-9]/g,'').includes('55000')) return false;
        family.querySelector('[data-relative="ana"]').click();
        if (document.querySelector('#member').value!=='ana' || !family.querySelector('.profile-grid') ||
            !family.textContent.includes('DEMO-H1042') || input.value || family.querySelector('[data-action="counter"]')?.dataset.value!=='ana') return false;
        input.value='';
        input.dispatchEvent(new Event('input'));
        return document.querySelectorAll('#member-rows tr').length===2 && document.documentElement.scrollWidth<=innerWidth;
      })()`);
      if (!success) throw Error('Falló el control del padrón en Windows');
    }
    const view = await win.webContents.executeJavaScript("new Promise(resolve=>setTimeout(()=>resolve({title:document.querySelector('main h1')?.textContent,menu:document.querySelectorAll('#management a').length,holder:document.querySelector('.owner strong')?.textContent}),180))");
    results.push({route,...view});
    if(route==='admin/panel'){
      await require('./verify.cjs')(win,home);
      await win.webContents.executeJavaScript(`(async()=>{
        const q=s=>document.querySelector(s);
        for(const [key,path,count] of [[2,'admin/turno',3],[3,'tesoreria',4],[4,'comision',5],[0,'inicio',17],[1,'admin/panel',11]]){
          const picker=q('#workspace-view');
          picker.value=String(key);picker.dispatchEvent(new Event('change'));
          await new Promise(r=>setTimeout(r,100));
          if(location.hash!=='#'+path||!q('main h1')||document.querySelectorAll('#management a').length!==count)throw Error('Vista '+path);
          q('#toggle-view').click();
          if(!q('.rail').inert || q('.rail').offsetWidth)throw Error('Plegar');
          q('#toggle-view').click();
          if(q('.rail').inert || !q('.rail').offsetWidth)throw Error('Desplegar');
        }
      })()`);
    }
  }
  fs.writeFileSync(report,JSON.stringify(results));
  app.exit(results.every(item=>item.title && item.menu>=3 && item.holder==='Ana Torres')?0:1);
}

let main;
if (!verify && !app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance',()=>{ if(main){main.restore();main.focus();} });
  app.on('window-all-closed',()=>app.quit());
  app.whenReady().then(async()=>{
    protocol.handle('ciudad',serve);
    const closeDb=require('./database.cjs')(app.getPath('userData'),()=>main,home,pkg.version,message=>{
      if (verify) fs.writeFileSync(report,JSON.stringify({error:message}));
      else dialog.showErrorBox('Club Ciudad Gestión · Base local',message);
    });
    app.once('will-quit',()=>{
      require('./preview.cjs').stop();
      closeDb();
    });
    session.defaultSession.setPermissionRequestHandler((contents,permission,callback)=>callback(false));
    main = new BrowserWindow({width:1390,height:910,minWidth:960,minHeight:640,show:false,
      icon:path.join(root,'assets','icon-192.png'),backgroundColor:'#eff4f9',
      webPreferences:{preload:path.join(__dirname,"preload.cjs"),nodeIntegration:false,contextIsolation:true,sandbox:true}});
    main.webContents.on('render-process-gone',(_event,details)=>{
      if (!verify) dialog.showErrorBox('Club Ciudad Gestión','La ventana se detuvo inesperadamente ('+details.reason+').');
    });
    main.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith(home))event.preventDefault();});
    main.webContents.setWindowOpenHandler(({url})=>{
      const parsed = new URL(url);
      if (parsed.protocol==='https:' && ['clubciudad.miclub.info','clubciudad.org.ar'].includes(parsed.hostname)) shell.openExternal(url);
      return {action:'deny'};
    });
    Menu.setApplicationMenu(desktopMenu(main));
    if (verify) return verifyViews(main);
    await main.loadURL(home+'#admin/panel');
    main.maximize();
    main.show();
  }).catch(error=>{
    if (verify) fs.writeFileSync(report,JSON.stringify({error:error.message}));
    else dialog.showErrorBox('Club Ciudad Gestión',error.message);
    app.exit(1);
  });
}
