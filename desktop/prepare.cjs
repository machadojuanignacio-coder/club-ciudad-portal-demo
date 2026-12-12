const fs = require('node:fs');
const path = require('node:path');
const output = path.join(__dirname,'portal');
fs.cpSync(path.join(__dirname,'../public'),output,{recursive:true});
for (const file of ['desktop.css','desktop.js','workspace.js','operations.js','records.js']) {
  fs.copyFileSync(path.join(__dirname,file),path.join(output,file));
}
function adapt(name,changes) {
  const file = path.join(output,name);
  let content = fs.readFileSync(file,'utf8').replaceAll('\r\n','\n');
  for (const [before,after] of changes) {
    if (!content.includes(before)) throw Error('Revisar integración de escritorio en '+name+': '+before);
    content = content.replace(before,after);
  }
  fs.writeFileSync(file,content);
}
adapt('index.html',[
  ['<html lang="es-AR">','<html lang="es-AR" data-portable="true">'],
  ['</head>','<link rel="stylesheet" href="./desktop.css"></head>'],
  ['</body>','<script type="module" src="./desktop.js"></script></body>']
]);
adapt('app.js',[
  ['import { closeBatch',"import { desktopPage, mountDirectory } from './workspace.js';\nimport { closeBatch"],
  ['+pageHtml(page,id,state,facility);','+desktopPage(page,id,state,role,()=>pageHtml(page,id,state,facility));\n  mountDirectory();'],
]);
require('./integration.cjs')(adapt);
