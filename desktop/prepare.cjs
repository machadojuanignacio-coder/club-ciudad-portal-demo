const fs = require('node:fs');
const path = require('node:path');
const output = path.join(__dirname,'portal');
fs.cpSync(path.join(__dirname,'../public'),output,{recursive:true});
for (const file of ['desktop.css','desktop.js']) {
  fs.copyFileSync(path.join(__dirname,file),path.join(output,file));
}
const html = path.join(output,'index.html');
const content = fs.readFileSync(html,'utf8')
  .replace('<html lang="es-AR">','<html lang="es-AR" data-portable="true">')
  .replace('</head>','<link rel="stylesheet" href="./desktop.css"></head>')
  .replace('</body>','<script type="module" src="./desktop.js"></script></body>');
fs.writeFileSync(html,content);
