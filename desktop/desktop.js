const sections = [
  ['admin/panel','Resumen'],['admin','Socios'],['admin/actividades','Actividades'],
  ['admin/turno','Turno de caja'],['admin/caja','Cobrar'],['admin/recibos','Cobros'],
  ['tesoreria','Tesorería'],['admin/auditoria','Auditoría'],['comision','Comisión'],
  ['inicio','Vista del socio']
];
const rail = document.querySelector('.rail');
const menu = document.createElement('nav');
menu.id = 'management';
menu.setAttribute('aria-label','Gestión del club');
rail.prepend(menu);
function drawMenu() {
  const current = location.hash.slice(1).replace(/\/$/,'');
  menu.innerHTML = sections.map(([route,label]) =>
    '<a href="#'+route+'" '+(current===route?'aria-current="page"':'')+'>'+label+'</a>').join('');
}
window.addEventListener('hashchange',drawMenu);
drawMenu();
document.querySelector('.brand small').textContent = 'Gestión de socios · Windows';
document.querySelector('.portal-note p').textContent = 'Datos de ejemplo guardados en esta PC.';
document.querySelector('#footer p').textContent = 'Gestión local · Demo sin sincronización';
