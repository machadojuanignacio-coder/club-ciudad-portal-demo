import test from 'node:test';
import assert from 'node:assert/strict';
import {savePerson,registry,makeDemo,readStored,permitted,auditChange,enrollMember,total} from '../public/domain.js';
import {previewDues,issueDues} from '../public/treasury.js';
import {pageHtml} from '../public/ui.js';

const fields = {name:'María del Carmen Fernández',plan:'Infantil',discount:'20',active:'on'};
test('una ficha nueva se conserva al recargar y se factura con bonificación',()=>{
  const state=makeDemo();
  const person=savePerson(state,fields);
  state.memberId=person.id;
  const copy=readStored({getItem:()=>JSON.stringify(state)});
  assert.equal(registry(copy).length,3);
  assert.match(pageHtml('familia','',copy,''),/María del Carmen Fernández/);
  const preview=previewDues(copy);
  assert.equal(total(preview.items),46600);
  issueDues(copy,preview.period);
  assert.equal(copy.accounts[person.id].charges[0].amount,7600);
  savePerson(copy,{...fields,discount:'100'},person);
  issueDues(copy,previewDues(copy).period);
  assert.equal(copy.accounts[person.id].charges.length,1);
  assert.match(pageHtml('comision','',copy,''),/Bonificaciones/);
});
test('baja conserva historial y excluye de próximas liquidaciones',()=>{
  const state=makeDemo();
  const person=savePerson(state,fields);
  issueDues(state,previewDues(state).period);
  savePerson(state,{...fields,active:undefined},person);
  assert.equal(previewDues(state).items.length,2);
  assert.equal(state.accounts[person.id].charges.length,1);
  assert.throws(()=>enrollMember(state,person.id,'tenis',false));
  assert.throws(()=>savePerson(state,{...fields,active:undefined},registry(state)[0]));
  assert.throws(()=>savePerson(state,{...fields,discount:'105'}));
  assert.throws(()=>savePerson(state,{...fields,name:'<script>'}));
});
test('roles simulados y bitácora',()=>{
  const state=makeDemo();
  assert.equal(permitted('secretaria','person'),true);
  assert.equal(permitted('secretaria','counter-payment'),false);
  assert.equal(permitted('caja','counter-payment'),true);
  assert.equal(permitted('caja','close-batch'),false);
  assert.equal(permitted('tesoreria','issue-dues'),true);
  assert.throws(()=>auditChange(state,'consulta','person','cambio'));
  auditChange(state,'secretaria','person','Alta DEMO-1044');
  assert.match(pageHtml('admin','auditoria',state,''),/Alta DEMO-1044/);
});
