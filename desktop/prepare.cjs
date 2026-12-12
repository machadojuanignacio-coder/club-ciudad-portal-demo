const fs = require('node:fs');
const path = require('node:path');
const pkg = require('./package.json');

const output = path.join(__dirname, 'portal');
fs.rmSync(output, {recursive: true, force: true});
fs.cpSync(path.join(__dirname, '../public'), output, {recursive: true});

for (const file of ['desktop.css', 'desktop.js', 'workspace.js', 'operations.js', 'platform.js']) {
  fs.copyFileSync(path.join(__dirname, file), path.join(output, file));
}

const indexPath = path.join(output, 'index.html');
const html = fs.readFileSync(indexPath, 'utf8')
  .replaceAll('\r\n', '\n')
  .replace('<html lang="es-AR">', `<html lang="es-AR" data-portable="true" data-app-version="${pkg.version}">`)
  .replace('</head>', '<link rel="stylesheet" href="./desktop.css"></head>')
  .replace('</body>', '<script type="module" src="./desktop.js"></script></body>');
fs.writeFileSync(indexPath, html);
