// Adaptaciones exclusivas del cliente Windows. Fallar si cambia el contrato del portal.
module.exports = adapt => {
  adapt('domain.js',[
    ["const rights = {",`export function configureStaff(state){
  for(const key of Object.keys(employees))if(key.startsWith('emp-')){delete employees[key];delete rights[key];}
  for(const [key,profile] of Object.entries(state.staff||{}))if(/^emp-[a-f0-9-]+$/.test(key)&&!profile.disabled){
    employees[key]=profile.name;rights[key]=profile.rights;
  }
}
const rights = {`],
    ["secretaria:['person'",`secretaria:['record','gate','person'`],
    ["tesoreria:['review'",`tesoreria:['plan','review'`],
    ["existing.id==='ana'",`(current(state,existing.id).holder||'ana')===existing.id`],
    ["if (account.receipts.some(receipt => receipt.items.some(item => item.id === key)))",`if (account.plans?.some(plan=>plan.source.some(item=>item.id===key))) return 'financed';
  if (account.receipts.some(receipt => receipt.items.some(item => item.id === key)))`]
  ]);
  adapt('ui.js',[
    ['Cuotas de la familia','Cuotas del padrón'],
    ['Indicadores de la familia de prueba','Indicadores del padrón'],
    ['const paymentLink = {',"const paymentLink = {financed:link('cuenta','Plan de pago'),"],
    ["function familyPage(state) {",`import {family} from './records.js';
function familyPage(state) {
  const group=family(state);`],
    ["const debt = registry(state).reduce",`const debt = group.reduce`],
    ["const people = registry(state).map(member => {",`const people = group.map(member => {`]
  ]);
  adapt('app.js',[
    ["const actions = {",`import {extraActions,familyField} from './operations.js';
import {holder as ownerId,assign,log} from './records.js';
import {configureStaff} from './domain.js';
const actions = {
  ...extraActions(()=>[state,role],modal,notify),`],
    ["new Set(['person'",`new Set(['team','gate','plan','record','person'`],
    ["const holder = people.find(item=>item.id==='ana');",`configureStaff(state);
  if(!employees[role])role='consulta';
  const holder = people.find(item=>item.id===ownerId(state));`],
    ["let role = 'direccion';",`let role = sessionStorage.getItem('profile')||'direccion';`],
    ["role = event.target.value;",`role = event.target.value;sessionStorage.setItem('profile',role);`],
    ["'Alta en la familia demo',personFields(original)",`'Nueva ficha',familyField(state,original)+personFields(original)`],
    ["return saved.number+",`if(!original)assign(draft,saved,values.get('family'));
      log(draft,saved.id,role,(!original?'Alta':original.active!==saved.active?(saved.active?'Reactivación':'Baja'):'Ficha modificada')+' · '+saved.plan+' · '+saved.discount+'%');
      draft.memberId=saved.id;
      return saved.number+`],
    ["auditChange(draft,actor,key,title",`if(['staff-charge','staff-remove','staff-add','counter-payment'].includes(key))log(draft,memberId,actor,title+' · '+detail);
      auditChange(draft,actor,key,title`],
    ["issueDues(draft,period);",`issueDues(draft,period);
        for(const {member,amount} of dues.items)log(draft,member.id,role,'Liquidación '+period+' · '+currency(amount));`],
    ["dues.items.map(item=>'<p>'+item.member.name+' · '+currency(item.amount)+'</p>').join('')",`'<p>Total del padrón · '+currency(total(dues.items))+'</p>'+registry(state).filter(p=>ownerId(state,p.id)===p.id).map(p=>{
      const list=dues.items.filter(i=>ownerId(state,i.member.id)===p.id);
      return '<strong>'+escapeHtml(p.name)+' · '+currency(total(list))+'</strong>'+list.map(i=>'<p>'+escapeHtml(i.member.name)+' · '+currency(i.amount)+'</p>').join('');
    }).join('')`],
    ["a las cuentas de la familia",`a las cuentas del padrón`],
    ["'Cuotas generadas.',route:'familia'",`'Cuotas generadas.',route:'admin'`],
    ["let storage;\ntry { storage = window.localStorage; } catch { storage = null; }\nlet state = readStored(storage) || makeDemo();",`const storage=window.clubStore;
const saved=storage.getItem(STORAGE_KEY);
const previous=saved===null?localStorage.getItem(STORAGE_KEY):saved;
let state=previous===null?makeDemo():readStored({getItem:()=>previous});
if(!state)throw Error('Base inválida. No se modificaron los datos.');
if(saved===null)storage.setItem(STORAGE_KEY,JSON.stringify(state));`],
    ["storage = null;",`throw Error('No se pudo guardar en la base local. Operación cancelada.');`],
    ["const draft = structuredClone(durable || state);",`if(!durable)throw Error('No se pudo leer la base.');const draft = durable;`],
    ["draft.memberId=saved.id;",`draft.memberId=saved.id;
      resetDirectory();`],
    ["import { desktopPage, mountDirectory }",`import { desktopPage, mountDirectory, resetDirectory }`]
  ]);
};
