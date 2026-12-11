import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activeNotices, escapeHtml, navLinks, pageHtml } from '../public/ui.js';
import {
  calendarFile, cancelReservation, chargesInPayment, current, finishPaymentDemo, formatDay, isSlotOccupied, makeDemo, makeSlots,
  matches, payDemo, readStored, receiptCsv, reserveDemo, startPaymentDemo, STORAGE_KEY, toggleEnrollment, total
} from '../public/domain.js';

const day = '2026-12-11';
test('simular pago parcial conserva otros cargos y evita duplicados', () => {
  const state = makeDemo(day);
  const receipt = payDemo(state,'ana',['ana-cuota'],{day,reference:'DEMO-001'});
  assert.equal(total(receipt.items),24500);
  assert.equal(total(current(state).charges),16000);
  assert.equal(total(current(state,'leo').charges),14500);
  assert.throws(()=>payDemo(state,'ana',['ana-cuota'],{day}),/selección cambió/);
  assert.equal(current(state).receipts.filter(item=>item.id==='DEMO-001').length,1);
  assert.match(receiptCsv([receipt]),/"DEMO-001";"2026-12-11";"Cuota social";"24500"/);
});
test('una selección inconsistente no cobra el subconjunto existente', () => {
  const state = makeDemo(day);
  const before = structuredClone(state);
  assert.throws(()=>payDemo(state,'ana',['ana-cuota','inexistente']),/selección cambió/);
  assert.deepEqual(state,before);
});
test('la reserva bloquea el turno para la familia y la cancelación lo libera', () => {
  const state = makeDemo(day);
  const slot = makeSlots(day)[0];
  const booking = reserveDemo(state,'ana',slot.id,' Invitada demo ',day);
  assert.equal(booking.guest,'Invitada demo');
  assert.equal(isSlotOccupied(state,slot.id),true);
  assert.throws(()=>reserveDemo(state,'leo',slot.id,'',day),/no está disponible/);
  assert.throws(()=>cancelReservation(state,'leo',slot.id,day),/no admite cancelación/);
  assert.throws(()=>cancelReservation(state,'ana',slot.id,slot.date),/no admite cancelación/);
  cancelReservation(state,'ana',slot.id,day);
  assert.equal(reserveDemo(state,'leo',slot.id,'',day).id,slot.id);
  const file = calendarFile(booking,new Date('2026-12-11T12:00:00Z'));
  assert.match(file,/DTSTART:20261212T210000Z/);
  assert.match(file,/DTEND:20261212T220000Z/);
  assert.match(formatDay(slot.date),/12 de diciembre de 2026/);
});
test('inscripciones, datos persistidos y preferencias se aíslan por integrante', () => {
  const state = makeDemo(day);
  const account = current(state);
  assert.equal(toggleEnrollment(account,'natacion'),true);
  assert.equal(toggleEnrollment(account,'natacion'),false);
  assert.deepEqual(current(state,'leo').enrollments,['voley']);
  account.preferences.news = false;
  assert.deepEqual(activeNotices(account).map(item=>item.id),['cuota']);
  assert.equal(activeNotices(current(state,'leo')).length,2);
  assert.deepEqual(readStored({getItem:key=>key === STORAGE_KEY ? JSON.stringify(state) : null}),state);
  assert.equal(readStored({getItem:()=>'{rota'}),null);
});
test('las pantallas incluyen todos los accesos comprobados al portal vigente', () => {
  const state = makeDemo(day);
  const routes = {cuenta:'ctacte.php',comprobantes:'recibos.php',pagos:'consulta_pagos_online.php',
    actividades:'productos.php',inscripciones:'servicios.php',turnos:'turnos.php',debito:'debito.php',
    noticias:'additional6.php',perfil:'user.php',avisos:'notificaciones.php'};
  for (const [page,legacy] of Object.entries(routes)) {
    assert.ok(pageHtml(page,'',state,'').includes('https://clubciudad.miclub.info/'+legacy),page);
  }
  assert.match(pageHtml('perfil','',state,''),/clave\.php/);
  assert.match(pageHtml('inicio','',state,''),/Hola, Ana/);
  assert.match(navLinks('comprobantes',true),/href="#cuenta" aria-current="page"/);
});
test('la búsqueda acepta tildes y el contenido editable se escapa', () => {
  const state = makeDemo(day);
  assert.equal(matches('natacion pileta','Natación','Pileta'),true);
  assert.match(pageHtml('buscar','natacion',state,''),/Natación/);
  assert.match(pageHtml('buscar','<img src=x>',state,''),/&lt;img src=x&gt;/);
  current(state).contact.email = '"><img src=x>';
  assert.doesNotMatch(pageHtml('perfil','',state,''),/<img src=x>/);
  assert.equal(escapeHtml('A & B'), 'A &amp; B');
});

test('el arancel de una actividad se registra una sola vez por mes', async () => {
  const {activityPaymentStatus,addActivityCharge} = await import('../public/domain.js');
  const state = makeDemo(day);
  const account = current(state);
  assert.equal(activityPaymentStatus(account,'tenis',day),'pending');
  assert.throws(()=>addActivityCharge(account,'natacion',day),/inscripción activa/);
  toggleEnrollment(account,'natacion');
  addActivityCharge(account,'natacion',day);
  assert.throws(()=>addActivityCharge(account,'natacion',day),/ya está registrado/);
  const charge = account.charges.find(item=>item.label==='Natación');
  payDemo(state,'ana',[charge.id],{day,reference:'DEMO-002'});
  assert.equal(activityPaymentStatus(account,'natacion',day),'paid');
  assert.throws(()=>addActivityCharge(account,'natacion',day),/ya está registrado/);
  assert.equal(activityPaymentStatus(account,'natacion','2027-01-01'),'new');
});

test('una orden pendiente bloquea el cargo sin modificar el saldo ni crear recibo', () => {
  const state = makeDemo(day);
  const account = current(state);
  const order = startPaymentDemo(state,'ana',['ana-cuota'],{day,reference:'ORD-1'});
  assert.equal(order.status,'pending');
  assert.equal(total(account.charges),40500);
  assert.equal(account.receipts.length,1);
  assert.deepEqual([...chargesInPayment(account)],['ana-cuota']);
  assert.throws(()=>startPaymentDemo(state,'ana',['ana-cuota']),/pago pendiente/);
  assert.throws(()=>finishPaymentDemo(state,'leo','ORD-1','approved'),/integrante/);
  assert.match(pageHtml('pagos','ORD-1',state,''),/Pendiente de confirmación/);
  assert.match(pageHtml('cuenta','',state,''),/Pago en proceso/);
  assert.deepEqual(readStored({getItem:()=>JSON.stringify(state)}),state);
});

test('rechazo y cancelación liberan el cargo, y la aprobación repetida no duplica el comprobante', () => {
  const state = makeDemo(day);
  const account = current(state);
  startPaymentDemo(state,'ana',['ana-cuota'],{day,reference:'ORD-1'});
  finishPaymentDemo(state,'ana','ORD-1','rejected',{day});
  assert.equal(chargesInPayment(account).size,0);
  assert.equal(total(account.charges),40500);
  startPaymentDemo(state,'ana',['ana-cuota'],{day,reference:'ORD-2'});
  finishPaymentDemo(state,'ana','ORD-2','cancelled',{day});
  assert.equal(chargesInPayment(account).size,0);
  startPaymentDemo(state,'ana',['ana-cuota'],{day,reference:'ORD-3'});
  const order = finishPaymentDemo(state,'ana','ORD-3','approved',{day,receiptReference:'DEMO-123'});
  assert.equal(finishPaymentDemo(state,'ana','ORD-3','approved',{day}).receiptId,order.receiptId);
  assert.equal(account.receipts.filter(item=>item.id==='DEMO-123').length,1);
  assert.equal(total(account.charges),16000);
  assert.throws(()=>finishPaymentDemo(state,'ana','ORD-3','rejected'),/cerrada/);
  assert.match(pageHtml('pagos','ORD-3',state,''),/Ver comprobante/);
});

test('un cambio de importe no confirma una orden previa ni modifica el saldo', () => {
  const state = makeDemo(day);
  startPaymentDemo(state,'ana',['ana-cuota'],{day,reference:'ORD-1'});
  current(state).charges.find(item=>item.id==='ana-cuota').amount += 200;
  const before = structuredClone(state);
  assert.throws(()=>finishPaymentDemo(state,'ana','ORD-1','approved'),/importe cambió/);
  assert.deepEqual(state,before);
});
