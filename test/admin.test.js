import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDemo, openCounter, enrollMember, saveActivity, startPaymentDemo, registerCounterPayment, roster, total } from '../public/domain.js';
import { openLedger, ledgerCsv } from '../public/treasury.js';
import { pageHtml, activityFields } from '../public/ui.js';

const values = {title:'Hockey sobre patines',category:'Equipo',schedule:'Lunes 17 h',fee:'12000',capacity:'1'};

test('alta, cupo, inscripción, cobro y comprobante comparten el mismo registro',()=>{
  const state = makeDemo();
  openCounter(state,'Mostrador',0);
  state.memberId = 'leo';
  const activity = saveActivity(state,values);
  assert.match(pageHtml('actividades','',state,''),/Hockey sobre patines/);
  enrollMember(state,'leo',activity.id,false,true);
  assert.match(pageHtml('inscripciones','',state,''),/Hockey sobre patines/);
  assert.throws(()=>enrollMember(state,'ana',activity.id,false),/vacantes/);
  assert.equal(roster(state,activity.id).length,1);
  const account = state.accounts.leo;
  assert.equal(total(account.charges),26500);
  const charge = account.charges.at(-1);
  const receipt = registerCounterPayment(state,'leo',[charge.id],'Transferencia','TR-1',12000);
  assert.equal(total(account.charges),14500);
  assert.match(pageHtml('comprobantes',receipt.id,state,''),/Transferencia TR-1/);
  assert.match(pageHtml('admin','recibos',state,''),/TR-1/);
  assert.match(pageHtml('tesoreria','',state,''),/Transferencia TR-1/);
  assert.match(ledgerCsv(openLedger(state)),/TR-1/);
  assert.throws(()=>registerCounterPayment(state,'ana',['ana-cuota'],'Transferencia','tr-1',24500),/ya fue/);
  assert.throws(()=>registerCounterPayment(state,'leo',[charge.id],'Efectivo','',12000));
  enrollMember(state,'leo',activity.id,true);
  assert.equal(roster(state,activity.id).length,0);
  assert.equal(account.receipts.length,1);
});

test('un cargo en proceso online no se cobra en mostrador',()=>{
  const state = makeDemo();
  openCounter(state,'Mostrador',0);
  startPaymentDemo(state,'ana',['ana-cuota']);
  assert.throws(()=>registerCounterPayment(state,'ana',['ana-cuota'],'Efectivo','',24500),/pendiente/);
  assert.throws(()=>registerCounterPayment(state,'leo',['leo-cuota'],'Transferencia','',14500),/referencia/);
  assert.match(pageHtml('admin','caja',state,''),/En pago online/);
});

test('pausa, edición y datos del catálogo en vistas de socio y empleado',()=>{
  const state = makeDemo();
  const activity = saveActivity(state,{...values,title:'<Patines>',paused:'on'});
  assert.throws(()=>enrollMember(state,'leo',activity.id,false),/cerrada/);
  assert.match(activityFields(activity),/&lt;Patines&gt;/);
  assert.match(pageHtml('buscar','patines',state,''),/&lt;Patines&gt;/);
  saveActivity(state,values,activity);
  assert.throws(()=>saveActivity(state,values,activity),/cambió/);
  enrollMember(state,'leo',activity.id,false);
  assert.match(pageHtml('admin','actividades',state,''),/Leo Torres/);
  assert.match(pageHtml('admin','',state,''),/Cargar arancel/);
});
