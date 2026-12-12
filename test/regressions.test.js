import test from 'node:test';
import assert from 'node:assert/strict';
import {
  makeDemo, savePerson, current, activityPaymentStatus, addActivityCharge,
  saveActivity, enrollMember, payDemo, receiptCsv, balancesCsv, openCounter,
  registerCounterPayment, auditChange, today
} from '../public/domain.js';
import { assign, eligible, refinance, schedule } from '../public/records.js';
import { openLedger, issueDues, previewDues, ledgerCsv } from '../public/treasury.js';
import { backLink, pageHtml, personFields } from '../public/ui.js';

test('titulares nuevos ocultan checkbox de baja en personFields y bloquean baja en dominio', () => {
  const state = makeDemo();
  const iris = savePerson(state, { name: 'Iris Prueba', plan: 'General', discount: '0', active: 'on' });
  assign(state, iris, 'new');
  const html = personFields(iris, state);
  assert.doesNotMatch(html, /name="active" type="checkbox"/);
  assert.match(html, /Titular activo del grupo familiar/);
  assert.throws(() => savePerson(state, { name: iris.name, plan: iris.plan, discount: '0', active: undefined }, iris), /titulares/i);
});

test('aranceles y cuotas financiadas se reconocen igual en PWA y evitan doble facturación', () => {
  const state = makeDemo();
  const acc = current(state, 'ana');
  refinance(acc, JSON.stringify(eligible(acc)), 3, today());
  assert.equal(activityPaymentStatus(acc, 'tenis'), 'financed');
  assert.throws(() => addActivityCharge(acc, 'tenis'), /ya está registrado/);
  assert.match(pageHtml('actividades', '', state, ''), /Plan de pago/);
});

test('schedule rechaza fechas con mes o día inválido con error controlado (sin RangeError)', () => {
  const state = makeDemo();
  const acc = current(state, 'ana');
  assert.throws(() => schedule(acc, 3, '2026-13-01'), { name: 'Error', message: /primer vencimiento/ });
  assert.throws(() => schedule(acc, 3, '2026-02-30'), { name: 'Error', message: /primer vencimiento/ });
});

test('CSV neutraliza fórmulas en receiptCsv, balancesCsv y ledgerCsv', () => {
  const state = makeDemo();
  const act = saveActivity(state, {
    title: '=HYPERLINK("http://evil.test","Ver")',
    category: 'Equipo',
    schedule: 'Lunes 18h',
    fee: '1000',
    capacity: '10'
  });
  enrollMember(state, 'leo', act.id, false, true);
  const charge = state.accounts.leo.charges.at(-1);
  const receipt = payDemo(state, 'leo', [charge.id]);
  assert.match(receiptCsv([receipt]), /"'=HYPERLINK\(/);
  assert.match(balancesCsv(state), /"DEMO-1042";"Ana Torres";/);
  assert.match(ledgerCsv(openLedger(state)), /"Origen"/);
});

test('Caja conserva su vista en cobros, comprobantes y selector inline de socio', () => {
  const state = makeDemo();
  openCounter(state, 'Caja 1', 1000);
  const cajaHtml = pageHtml('admin', 'caja', state, '', 'caja');
  assert.match(cajaHtml, /id="counter-member"/);
  const receipt = registerCounterPayment(state, 'leo', ['leo-cuota'], 'Efectivo', '', 14500);
  const listHtml = pageHtml('admin', 'recibos', state, '', 'caja');
  assert.match(listHtml, new RegExp(`#admin/recibos/leo/${receipt.id}`));
  const detailHtml = pageHtml('admin', `recibos/leo/${receipt.id}`, state, '', 'caja');
  assert.match(detailHtml, /Nuevo cobro/);
  assert.match(backLink('admin', `recibos/leo/${receipt.id}`), /href="#admin\/recibos".*Volver a Cobros/);
  assert.match(detailHtml, /Caja 1/);
});

test('Tesorería muestra totales en conciliar, marca turnos abiertos y no expulsa a Socio', () => {
  const state = makeDemo();
  openCounter(state, 'Caja 1', 0);
  registerCounterPayment(state, 'leo', ['leo-cuota'], 'Efectivo', '', 14500);
  const entries = openLedger(state);
  const leoEntry = entries.find(e => e.member === 'Leo Torres');
  assert.equal(leoEntry.origin, 'Caja');
  assert.equal(leoEntry.shiftOpen, true);
  const conciliarHtml = pageHtml('tesoreria', 'conciliar', state, '');
  assert.match(conciliarHtml, /class="figures"/);
  assert.match(conciliarHtml, /Conciliación de cobros/);
  assert.match(conciliarHtml, /Turno abierto/);
  assert.doesNotMatch(conciliarHtml, /href="#familia"/);
});

test('PWA deshabilita Cobrar sin permiso o sin saldo y soporta filtro Activos/Bajas', () => {
  const state = makeDemo();
  payDemo(state, 'leo', ['leo-cuota']);
  const consultaHtml = pageHtml('admin', '', state, '', 'consulta');
  assert.match(consultaHtml, /data-action="counter" data-value="ana" type="button" disabled/);
  const cajaHtml = pageHtml('admin', '', state, '', 'caja');
  assert.match(cajaHtml, /data-action="counter" data-value="leo" type="button" disabled/);
  assert.match(cajaHtml, /option value="active"/);
  assert.match(cajaHtml, /option value="inactive"/);
});

test('auditoría escapa una sola vez nombres con apóstrofo', () => {
  const state = makeDemo();
  const p = savePerson(state, { name: "Ana O'Connor", plan: 'General', discount: '0', active: 'on' });
  auditChange(state, 'direccion', 'record', `Editar legajo · ${p.name} · Legajo actualizado`);
  const auditHtml = pageHtml('admin', 'auditoria', state, '');
  assert.match(auditHtml, /Ana O&#39;Connor/);
  assert.doesNotMatch(auditHtml, /&amp;#39;/);
});

test('issueDues no duplica una cuota social ya financiada en un plan', () => {
  const state = makeDemo();
  const { period } = previewDues(state);
  issueDues(state, period);
  const acc = current(state, 'ana');
  refinance(acc, JSON.stringify(eligible(acc)), 3, today());
  // Simular intento de re-emisión sobre el mismo período
  delete state.lastPeriod;
  assert.throws(() => issueDues(state, period), /Ya existe una cuota/);
});
