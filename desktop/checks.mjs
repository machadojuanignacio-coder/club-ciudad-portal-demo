import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemo,registry,savePerson,current,total,activityPaymentStatus,startPaymentDemo,configureStaff,permitted,today} from './portal/domain.js';
import {issueDues,previewDues} from './portal/treasury.js';
import {gate,family,assign,eligible,refinance,schedule} from './portal/records.js';
import preview from './preview.cjs';
function create(s,name,id='new'){
 const p=savePerson(s,{name,active:'on',plan:'General',discount:10});
 assign(s,p,id);return p;
}
test('Familias independientes y cuotas masivas',()=>{
 const s=makeDemo(),p=create(s,'Iris Demo'),child=create(s,'Mario Demo',p.id);
 assert.equal(family(s,child.id).length,2);assert.equal(family(s,'ana').length,2);
 const period=previewDues(s).period;
 issueDues(s,period);assert.equal(total(current(s,p.id).charges),22050);assert.throws(()=>issueDues(s,period));
 assert.throws(()=>savePerson(s,{name:p.name,plan:p.plan,discount:0},p));
});
test('Financiar no duplica aranceles ni altera otros saldos',()=>{
 const s=makeDemo(),a=current(s),original=structuredClone(current(s,'leo'));
 const expected=JSON.stringify(eligible(a));refinance(a,expected,7,'2096-01-31');
 assert.equal(total(a.charges),40500);assert.equal(a.charges[1].due,'2096-02-29');assert.equal(a.charges[2].due,'2096-03-31');
 assert.equal(activityPaymentStatus(a,'tenis'),'financed');assert.throws(()=>refinance(a,expected,7,today()));
 assert.deepEqual(current(s,'leo'),original);
});
test('Pagos en curso quedan fuera del plan',()=>{
 const s=makeDemo(),a=current(s);
 const expected=JSON.stringify(eligible(a));
 startPaymentDemo(s,'ana',['ana-cuota'],{});
 assert.throws(()=>refinance(a,expected,3,today()));
 assert.equal(total(schedule(a,3,today())),16000);
 refinance(a,JSON.stringify(eligible(a)),3,today());assert.equal(total(a.charges),40500);
 assert.throws(()=>schedule(a,1,today()));
});
test('Apto, deuda, bloqueo y permisos',()=>{
 const s=makeDemo(),a=current(s),p=registry(s)[0];
 a.docs=true;a.fit=today();assert.equal(gate(s,p),'Habilitado');
 a.blocked=true;assert.notEqual(gate(s,p),'Habilitado');a.blocked=false;
 a.charges[0].due='2020-01-01';assert.equal(gate(s,p),'Revisar deuda');
 s.staff={'emp-a':{name:'Demo',rights:['gate']}};configureStaff(s);
 assert.equal(permitted('emp-a','gate'),true);assert.equal(permitted('emp-a','plan'),false);
 s.staff['emp-a'].disabled=true;configureStaff(s);assert.equal(permitted('emp-a','gate'),false);
});
test('Web local restringida a una familia, actualizada y sin notas internas',async()=>{
 const s=makeDemo();create(s,'Otra Familia');current(s).notes=[{text:'PRIVADO'}];
 const view=await preview.start(()=>s,'ana');
 try{
  const u=new URL(view.url), endpoint=u.origin+'/data';
  assert.equal((await fetch(endpoint)).status,404);
  const options={headers:{Authorization:'Bearer '+u.hash.slice(1)}};
  const body=await (await fetch(endpoint,options)).text();
  assert.doesNotMatch(body,/PRIVADO|Otra Familia|example.test/);assert.match(body,/Torres/);
  current(s).charges=[];assert.equal((await (await fetch(endpoint,options)).json())[0].charges.length,0);
 }finally{view.stop();}
});