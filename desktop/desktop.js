const sections = [
  ['Gestión',['admin/panel','Resumen'],['admin','Socios'],['admin/actividades','Actividades']],
  ['Finanzas',['admin/turno','Turno de caja'],['admin/caja','Cobrar'],['admin/recibos','Cobros']],
  ['Control',['tesoreria','Tesorería'],['admin/auditoria','Auditoría'],['comision','Comisión']],
  ['Portal',['inicio','Vista del socio'],['familia','Mi familia'],['turnos','Turnos'],['noticias','Noticias'],['perfil','Mi perfil'],['cuenta','Mi cuenta']]
];
const menu = document.createElement('nav');
menu.id = 'management';
menu.setAttribute('aria-label','Gestión del club');
document.querySelector('.rail').prepend(menu);
function drawMenu() {
  const current = location.hash.slice(1).replace(/\/$/,'');
  menu.innerHTML = sections.map(([group,...links]) =>
    '<span class="group-label">'+group+'</span>'+links.map(([route,label]) =>
      '<a href="#'+route+'" '+(current===route?'aria-current="page"':'')+'>'+label+'</a>').join('')
  ).join('')+'<span class="environment">Demo local · 0.2.0<br>Datos en esta PC</span>';
}
window.addEventListener('hashchange',drawMenu);
drawMenu();
document.querySelector('.brand small').textContent = 'Gestión de socios';
document.querySelector('.brand').href = '#admin/panel';
document.addEventListener('keydown',event=>{
  if (!event.ctrlKey || event.key.toLowerCase()!=='k' || document.querySelector('dialog[open]')) return;
  event.preventDefault();
  const focusSearch = ()=>document.querySelector('#quick-search')?.select();
  if (document.querySelector('#quick-search')) focusSearch();
  else {
    window.addEventListener('hashchange',focusSearch,{once:true});
    location.hash = '#admin';
  }
});
