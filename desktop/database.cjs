const {DatabaseSync} = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

function createBackup(folder, previousVersion, body) {
  const dir = path.join(folder, 'backups');
  fs.mkdirSync(dir, {recursive: true});
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const tag = String(previousVersion || 'prev').replace(/[^a-zA-Z0-9._-]/g, '_');
  const target = path.join(dir, `gestion-demo-v${tag}-${stamp}.json`);
  fs.writeFileSync(target, body, 'utf8');
  const files = fs.readdirSync(dir)
    .filter(name => name.startsWith('gestion-demo-') && name.endsWith('.json'))
    .sort();
  for (const stale of files.slice(0, Math.max(0, files.length - 5))) {
    try { fs.unlinkSync(path.join(dir, stale)); } catch {}
  }
  return target;
}

function openStore(folder, appVersion = '0.5.0') {
  const db = new DatabaseSync(path.join(folder, 'gestion-demo.sqlite'));
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;');
  db.exec('CREATE TABLE IF NOT EXISTS club (id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL CHECK(json_valid(body)))');
  db.exec('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  const readStmt = db.prepare('SELECT body FROM club WHERE id=1');
  const writeStmt = db.prepare('INSERT INTO club VALUES (1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body');
  const getMeta = db.prepare('SELECT value FROM meta WHERE key=?');
  const setMeta = db.prepare('INSERT INTO meta VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');

  const existing = readStmt.get()?.body ?? null;
  const previousVersion = getMeta.get('app_version')?.value ?? null;
  if (existing && previousVersion !== appVersion) {
    createBackup(folder, previousVersion, existing);
  }
  setMeta.run('app_version', appVersion);

  return {
    read: () => readStmt.get()?.body ?? null,
    write: value => {
      if (typeof value !== 'string' || JSON.parse(value)?.version !== 1) throw Error('Formato inválido');
      writeStmt.run(value);
    },
    close: () => db.close()
  };
}

function connect(folder, getWindow, home, appVersion = '0.5.0', onFatal = null) {
  const {ipcMain} = require('electron');
  const store = openStore(folder, appVersion);
  function allowed(event) {
    const win = getWindow();
    return win && event.senderFrame === win.webContents.mainFrame && event.senderFrame.url.startsWith(home);
  }
  ipcMain.on('club:read', event => {
    try { event.returnValue = allowed(event) ? {ok: true, value: store.read()} : null; }
    catch { event.returnValue = null; }
  });
  ipcMain.on('club:write', (event, value) => {
    try {
      if (!allowed(event)) throw Error();
      store.write(value);
      event.returnValue = true;
    } catch { event.returnValue = false; }
  });
  ipcMain.on('club:fatal', (event, message) => {
    if (allowed(event) && typeof onFatal === 'function') onFatal(String(message || 'Error en la base local.'));
  });
  ipcMain.handle('club:preview', async (event, id) => {
    if (!allowed(event)) throw Error('Origen incorrecto');
    const snapshot = () => {
      const raw = store.read();
      if (!raw) throw Error('Sin datos locales');
      return JSON.parse(raw);
    };
    const state = snapshot();
    if (!Object.hasOwn(state.accounts, id)) throw Error('Ficha incorrecta');
    await require('./preview.cjs').open(snapshot, state.accounts[id].holder || 'ana');
  });
  return () => store.close();
}

connect.openStore = openStore;
module.exports = connect;