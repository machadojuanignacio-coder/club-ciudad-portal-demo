import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDemo, startPaymentDemo, finishPaymentDemo, total } from '../public/domain.js';
import { closeBatch, issueDues, ledgerCsv, openLedger, previewDues, reviewReceipt } from '../public/treasury.js';
import { pageHtml } from '../public/ui.js';

test('las cuotas se emiten una vez por período para la familia',()=>{
  const state = makeDemo();
  const {period} = previewDues(state);
  issueDues(state,period);
  assert.equal(total(state.accounts.ana.charges),65000);
  assert.equal(total(state.accounts.leo.charges),29000);
  assert.throws(()=>issueDues(state,period));
  assert.match(pageHtml('familia','',state,''),/Leo Torres/);
});

test('un descuadre bloquea el cierre y una revisión vieja no pisa la corrección',()=>{
  const state = makeDemo();
  const [{key}] = openLedger(state);
  assert.equal(reviewReceipt(state,key,500,23000),false);
  assert.throws(()=>closeBatch(state,openLedger(state)));
  assert.throws(()=>reviewReceipt(state,key,500,24000));
  assert.equal(reviewReceipt(state,key,500,24000,state.reviews[key]),true);
  const entries = openLedger(state);
  const batch = closeBatch(state,entries);
  assert.equal(openLedger(state).length,0);
  assert.throws(()=>closeBatch(state,entries));
  assert.throws(()=>reviewReceipt(state,key,0,1,state.reviews[key]));
  assert.match(ledgerCsv(batch.entries),/24000/);
  assert.match(pageHtml('tesoreria','1',state,''),/Cierre 1/);
});

test('solo los pagos aprobados entran en Tesorería y un lote desactualizado queda abierto',()=>{
  const state = makeDemo();
  const [{key}] = openLedger(state);
  reviewReceipt(state,key,0,24500);
  const entries = openLedger(state);
  const order = startPaymentDemo(state,'leo',['leo-cuota']);
  assert.equal(openLedger(state).length,1);
  finishPaymentDemo(state,'leo',order.id,'approved');
  const latest = openLedger(state);
  assert.equal(latest.length,2);
  reviewReceipt(state,latest[1].key,0,14500);
  assert.throws(()=>closeBatch(state,entries),/cambiaron/);
  assert.match(pageHtml('tesoreria','',state,''),/Cerrar lote/);
});
