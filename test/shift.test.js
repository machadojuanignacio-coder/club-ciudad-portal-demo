import test from 'node:test';
import assert from 'node:assert/strict';
import { openCounter,closeCounter,counterTotals,registerCounterPayment,makeDemo,balancesCsv,memberOverview } from '../public/domain.js';
import { pageHtml } from '../public/ui.js';

test('el arqueo suma el fondo y solo el efectivo, con historial separado por turno',()=>{
  const state = makeDemo();
  const cash = () => registerCounterPayment(state,'ana',['ana-cuota'],'Efectivo','',24500);
  assert.throws(cash,/caja/);
  openCounter(state,'Principal',1000);
  assert.throws(()=>openCounter(state,'Otro',0));
  cash();
  const snapshot = counterTotals(state);
  registerCounterPayment(state,'leo',['leo-cuota'],'Transferencia','ABC',14500);
  assert.throws(()=>closeCounter(state,snapshot,25500,''),/cambió/);
  registerCounterPayment(state,'ana',[state.accounts.ana.charges[0].id],'Tarjeta en caja','D-12',16000);
  const current = counterTotals(state);
  assert.equal(current.expected,25500);
  assert.equal(current.gross,55000);
  assert.equal(current.card,16000);
  assert.equal(current.bank,14500);
  assert.throws(()=>closeCounter(state,current,25000,''),/diferencia/);
  closeCounter(state,current,25000,'Faltante de ejemplo');
  assert.equal(state.shiftHistory[0].difference,-500);
  assert.match(pageHtml('admin','turno',state,''),/Faltante de ejemplo/);
  openCounter(state,'Segundo',0);
  assert.equal(counterTotals(state).count,0);
  assert.equal(state.shiftHistory[0].gross,55000);
});

test('un formulario viejo no cobra en un turno nuevo y el informe respeta vencimientos',()=>{
  const state = makeDemo('2020-01-01');
  openCounter(state,'<prueba>',0);
  const first = counterTotals(state);
  assert.match(pageHtml('admin','turno',state,''),/&lt;prueba&gt;/);
  closeCounter(state,first,0,'');
  openCounter(state,'Turno 2',0);
  assert.throws(()=>registerCounterPayment(state,'leo',['leo-cuota'],'Efectivo','',14500,first.id),/turno/);
  assert.equal(memberOverview(state)[0].overdue,40500);
  assert.match(balancesCsv(state),/40500;40500/);
  assert.match(pageHtml('admin','panel',state,''),/Deuda vencida/);
  assert.match(pageHtml('admin','',state,''),/find-status/);
});
