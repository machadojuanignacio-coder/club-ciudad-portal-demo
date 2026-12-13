import { activityPaymentStatus, memberOverview, current, currency, total, today, catalog, normalized, chargesInPayment, paymentOrders, permitted } from './domain.js';
import { activeNotices, escapeHtml as esc, icon, managementCards } from './ui.js';
import { openLedger } from './treasury.js';
import { holder, fitness, gate, eligible } from './records.js';
import { seedCallout } from './extras.js';

const preferences = {term:'',status:'',order:'name',offset:0,tab:'Resumen'};
const limit = 25;
if (typeof document !== 'undefined') {
  document.addEventListener('change',event=>{
    if (event.target.id==='member') Object.assign(preferences,{offset:0,term:'',status:'',tab:'Resumen'});
  },true);
}
const stamp=value=>new Date(value).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'});
const date = value => value ? value.split('-').reverse().join('/') : '—';
const amount = value => currency(value);
const link = (path,label) => '<a href="#'+path+'">'+label+'</a>';
const tag = (label,style) => '<span class="flag '+style+'">'+label+'</span>';
const stateLabel = person => person.overdue ? tag('Vencido','late') : person.balance ? tag('Pendiente','due') : tag('Al día','ok');
const groups = ['Resumen','Cuenta','Pagos','Actividades','Familia','Datos','Legajo','Historial'];
function action(key,id,label,role,primary=false) {
  const right = {'collection-log':'collections'}[key] || key;
  const disabled = ['person','staff-add','staff-charge','staff-remove','record','plan','gate','team','balances','adjust','collections'].includes(right) && !permitted(role,right);
  return '<button type="button" class="button '+(primary?'primary':'secondary')+'" data-action="'+key+'" data-value="'+esc(id)+'" '+
    (disabled?'disabled title="Sin permiso para este perfil"':'')+'>'+label+'</button>';
}
function line(title,detail,end='') {
  return '<div class="record"><div><strong>'+esc(title)+'</strong><small>'+esc(detail)+'</small></div>'+end+'</div>';
}
function detail(person,state,role) {
  const account = current(state,person.id);
  const pending = chargesInPayment(account);
  const tab = preferences.tab;
  let body;
  const head=holder(state,person.id);
  const loaded = directory.rows.filter(p=>holder(state,p.id)===head);
  const familyTotal = key=>loaded.reduce((sum,p)=>sum+p[key],0);
  const locked = total(account.charges.filter(c=>pending.has(c.id)));
  const available = person.balance-locked;
  const recent = [...account.receipts].sort((a,b)=>b.date.localeCompare(a.date))[0];
  const enrolled = catalog(state).filter(a=>account.enrollments.includes(a.id));
  const next = account.reservations.filter(slot=>slot.date>=today()).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0];
  const caption = label=>'<h3>'+label+'</h3>';
  if (tab==='Resumen') {
    body = '<div class="profile-grid"><section>'+caption('Situación administrativa')+
      line(person.active?'Socio activo':'Baja',person.plan+' · Bonificación '+person.discount+'%',stateLabel(person))+
      line('Disponible para cobrar',locked?'En proceso: '+amount(locked):'Sin pagos en proceso',amount(available))+
      line('Último pago',recent?date(recent.date)+' · '+recent.id:'Sin recibos',recent?amount(total(recent.items)):'')+
      '</section><section>'+caption('Familia y actividades')+
      line(loaded.find(p=>p.id===head)?.name||'Sin titular','Titular · '+loaded.length+' integrantes','Saldo familiar '+amount(familyTotal('balance')))+
      line('Inscripciones',enrolled.map(a=>a.title).join(' · ')||'Sin actividades',String(enrolled.length))+
      line('Turno de hoy o próximo',next?next.facility+' · '+date(next.date)+' · '+next.time:'Sin reservas')+
      '</section></div>';
  } else if (tab==='Familia') {
    body = (role==='direccion'?'<button class="button secondary" data-preview="yes">Vista web local · 10 min</button>':'')+line('Grupo familiar',loaded.length+' integrantes · Vencido '+amount(familyTotal('overdue')),'Saldo total '+amount(familyTotal('balance')))+
      loaded.map(p=>line(p.name,(p.id===head?'Titular':'Integrante')+' · '+p.number+' · '+(p.active?p.plan:'Baja'),
        '<div class="actions">'+amount(p.balance)+stateLabel(p)+(p.id===person.id?'Ficha actual':'<button type="button" class="button secondary" data-relative="'+esc(p.id)+'">Abrir ficha</button>')+'</div>')).join('');
  } else if (tab==='Cuenta') {
    body = [...account.charges].sort((a,b)=>a.due.localeCompare(b.due)).map(item=>line(item.label,'Vence '+date(item.due),
      '<div>'+(pending.has(item.id)?tag('En proceso','due'):item.due<today()?tag('Vencido','late'):'')+' <b>'+amount(item.amount)+'</b></div>')).join('');
    if (!body) body = '<p>Cuenta al día. Sin cargos pendientes.</p>';
    if(permitted(role,'plan')&&total(eligible(account))>=2)body+=action('plan',person.id,'Simular plan de pago',role);
    for(const plan of account.plans||[])body+=line('Plan · '+date(plan.created),plan.source.map(x=>x.label).join(' · '),plan.installments.length+' cuotas · '+amount(total(plan.source)));
    body+='<div class="actions file-actions">'+action('adjust',person.id,'Ajustar cuenta',role)+(person.overdue?action('collection-log',person.id,'Registrar gestión de cobro',role):'')+
      action('free-debt',person.id,'Libre deuda',role)+'</div>';
    const followUps=(account.collections||[]).slice(0,5);
    if(followUps.length)body+=caption('Gestiones de cobranza')+followUps.map(item=>line(item.channel+' · '+item.result,date(item.day)+' · '+(item.by||'')+(item.note?' · '+item.note:''),
      item.promise?'<span>Promesa '+date(item.promise.date)+' · '+amount(item.promise.amount)+'</span>':'')).join('');
    const changes=(account.adjustments||[]).slice(0,5);
    if(changes.length)body+=caption('Ajustes de cuenta')+changes.map(item=>line(item.label,date(item.day)+' · '+item.reason+' · '+(item.by||''),'<b>'+amount(item.amount)+'</b>')).join('');
  } else if (tab==='Pagos') {
    body = paymentOrders(account).filter(item=>item.status!=='approved').map(item=>
      line(item.id,date(item.date)+' · '+({pending:'En proceso',cancelled:'Cancelado',rejected:'Rechazado'}[item.status]||item.status),amount(total(item.items)))).join('')+
      account.receipts.map(item=>line(item.id,date(item.date)+' · '+(item.counter?.method || 'Pago registrado'),
        action('open-receipt',person.id+'/'+item.id,'Ver '+amount(total(item.items)),role))).join('');
  } else if (tab==='Actividades') {
    body = enrolled.map(item=>{
      const key = person.id+'/'+item.id;
      return line(item.title,item.schedule+' · '+amount(item.fee)+' · '+({financed:'Financiado',pending:'Pendiente',paid:'Pagado',new:'Sin cargo generado'}[activityPaymentStatus(account,item.id)]),
        '<div class="actions">'+(activityPaymentStatus(account,item.id)==='new'?action('staff-charge',key,'Cargar arancel',role):'')+action('staff-remove',key,'Dar de baja',role)+'</div>');
    }).join('')+account.reservations.map(item=>line(item.facility,date(item.date)+' · '+item.time,esc(item.guest))).join('');
  } else {
    if(tab==='Legajo'){
      const result=gate(state,person);
      body=line('Ingreso deportivo · simulación',result,permitted(role,'gate')?action('gate',person.id,'Controlar ingreso',role,true):'')+
        (account.blocked?line('Ingreso suspendido',account.blockReason||'Bloqueo administrativo'):'')+
        line('Documentación',account.docs?'Verificada':'Pendiente',esc(account.doc||'Sin referencia'))+
        line('Apto · '+fitness(account),date(account.fit),permitted(role,'record')?action('record',person.id,'Editar legajo',role):'')+
        (permitted(role,'record')?caption('Observaciones internas')+(account.notes||[]).map(n=>line(n.text,n.actor+' · '+date(n.day))).join(''):'')+
        caption('Últimos controles')+(account.visits||[]).slice(0,10).map(v=>line(v.result,stamp(v.at))).join('');
    }else if(tab==='Historial'){
      body=(account.history||[]).map(h=>line(h.text,h.who+' · '+stamp(h.at))).join('');
    }else body = line('Contacto',account.contact.email || 'Sin correo',esc(account.contact.phone))+
      line('Categoría',person.plan,'Bonificación '+person.discount+'%')+
      line('Débito automático',account.debit?'Adherido':'Sin adhesión')+line('Estado del padrón',person.active?'Activo':'Baja');
  }
  return '<div class="file-top"><div class="identity">'+(account.photo?'<img alt="Foto de prueba" src="'+esc(account.photo)+'">':'')+'<div><small>'+esc(person.number)+' · '+esc(person.plan)+'</small><h2>'+esc(person.name)+'</h2></div></div>'+
    '<div class="actions">'+action('person',person.id,'Editar ficha',role)+(person.active?action('staff-add',person.id,'Inscribir',role):'')+
    action('member-account',person.id,'Ver cuenta',role)+
    (available>0 && permitted(role,'counter-payment')?action('counter',person.id,'Cobrar',role,true):'')+'</div></div>'+
    '<div class="file-totals"><span>'+tag(gate(state,person),gate(state,person)==='Habilitado'?'ok':'due')+'</span><span>Saldo <b>'+amount(person.balance)+'</b></span><span>Vencido <b>'+amount(person.overdue)+'</b></span><span>Primer vencimiento <b>'+date(person.due)+'</b></span></div>'+
    '<div class="file-tabs">'+groups.map(label=>'<button type="button" data-file-tab="'+label+'" aria-pressed="'+(tab===label)+'">'+label+'</button>').join('')+'</div>'+
    '<div class="record-list">'+(body||'<p>Sin movimientos registrados.</p>')+'</div>';
}

export function resetDirectory(){
  Object.assign(preferences,{offset:0,term:'',status:'',tab:'Resumen'});
}
let directory;
export function desktopPage(page,id,state,role,defaultPage) {
  directory = null;
  if (page!=='admin' || (id && id!=='panel')) return defaultPage();
  const people = memberOverview(state);
  const names = new Map(catalog(state).map(item=>[item.id,item.title]));
  const rows = people.map(person=>({...person,search:normalized([person.name,person.number,person.plan,current(state,person.id).doc||'',
    ...current(state,person.id).enrollments.map(key=>names.get(key))].join(' '))}));
  const sum = field=>people.reduce((n,person)=>n+person[field],0);
  const metric = (label,value,path)=>'<a href="#'+path+'"><small>'+label+'</small><strong>'+value+'</strong></a>';
  const metrics = metric('Socios activos',people.filter(item=>item.active).length,'admin')+
    metric('Saldo pendiente',amount(sum('balance')),'admin')+metric('Deuda vencida',amount(sum('overdue')),'admin')+
    metric('Por conciliar',openLedger(state).filter(entry=>entry.difference!==0).length,'tesoreria/conciliar');
  directory = {rows,state,role,selected:state.memberId};
  return '<div class="office-heading"><div><h1>'+ (id?'Resumen de gestión':'Padrón de socios')+'</h1><p>'+
    date(today())+' · '+link('admin/turno',state.shift?'Caja abierta · '+esc(state.shift.operator):'Caja cerrada · Abrir turno')+'</p></div>'+
    '<div class="actions">'+action('balances','','Exportar saldos',role)+
    action('person','','Nuevo socio',role,true)+'</div></div>'+
    '<div class="office-tools"><span>'+'Familias · '+new Set(people.map(p=>holder(state,p.id))).size+'</span><span>'+'Aptos a revisar · '+people.filter(p=>p.active&&fitness(current(state,p.id))!=='Vigente').length+'</span>'+(permitted(role,'issue-dues')?link('tesoreria/cuotas','Liquidar cuotas'):'')+(permitted(role,'team')?'<details><summary>Empleados</summary><div>'+action('team','','Nuevo perfil',role)+Object.entries(state.staff||{}).map(([k,p])=>action('team',k,esc(p.name)+(p.disabled?' · Inactivo':''),role)).join('')+'</div></details>':'')+'</div>'+
    (id?seedCallout(state,role)+'<div class="metrics">'+metrics+'</div><div class="summary-panels">'+managementCards(state,false)+'</div>':'')+
    '<section class="directory"><div class="directory-tools"><input type="search" id="quick-search" aria-label="Buscar socio" placeholder="Nombre, número, documento o actividad · Ctrl + K" value="'+esc(preferences.term)+'">'+
    '<select id="filter-status" aria-label="Filtrar socios"><option value="">Todos los socios</option><option value="active">Activos</option><option value="due">Con saldo</option><option value="late">Con deuda vencida</option><option value="paid">Al día</option><option value="fit">Aptos a revisar</option><option value="access">Ingreso observado</option><option value="inactive">Bajas</option></select>'+
    '<select id="sort-members" aria-label="Ordenar socios"><option value="name">Nombre A–Z</option><option value="balance">Mayor saldo</option><option value="overdue">Mayor deuda vencida</option><option value="due">Primer vencimiento</option></select></div>'+
    '<div class="table-wrap"><table><thead><tr><th>Socio</th><th>Categoría</th><th>Situación</th><th>Vencimiento</th><th>Saldo</th><th>Vencido</th></tr></thead><tbody id="member-rows"></tbody></table></div>'+
    '<div id="page-count"></div></section><section class="member-file" id="member-file" aria-live="polite"></section>';
}

export function mountDirectory(onSelectMember) {
  if (!directory) return;
  const {rows,state,role} = directory;
  const query = document.querySelector('#quick-search');
  const status = document.querySelector('#filter-status');
  const sort = document.querySelector('#sort-members');
  const table = document.querySelector('#member-rows');
  const file = document.querySelector('#member-file');
  const pager = document.querySelector('#page-count');
  status.value = preferences.status;
  sort.value = preferences.order;
  let visible;
  function select(person, persist = false) {
    directory.selected = person?.id;
    if (person) {
      const changed = state.memberId !== person.id;
      state.memberId = person.id;
      document.querySelector('.owner strong').textContent=rows.find(p=>p.id===holder(state,person.id)).name;
      const picker = document.querySelector('#member');
      picker.value = person.id;
      picker.title = person.name;
      picker.closest('label').querySelector('span').textContent = 'Socio seleccionado';
      const account = current(state, person.id);
      const unread = activeNotices(account).filter(item => !account.read.includes(item.id)).length;
      const bell = document.querySelector('#bell');
      bell.href = '#avisos';
      bell.innerHTML = icon('avisos') + (unread ? '<span class="count" aria-hidden="true">'+unread+'</span>' : '');
      bell.setAttribute('aria-label','Notificaciones'+(unread ? ', '+unread+' sin leer' : ''));
      if (persist && changed && onSelectMember) onSelectMember(person.id);
    }
    for (const row of table.rows) row.classList.toggle('picked',row.dataset.person===person?.id);
    file.hidden = !person;
    file.innerHTML = person ? detail(person,state,role) : '';
  }
  function draw(locate=false, persist=false) {
    const terms = normalized(query.value).split(/\s+/);
    visible = rows.filter(item=>terms.every(term=>item.search.includes(term)) &&
      (!status.value || {fit:item.active&&fitness(current(state,item.id))!=='Vigente',access:gate(state,item)!=='Habilitado',active:item.active,due:item.balance>0,late:item.overdue>0,paid:item.balance===0,inactive:!item.active}[status.value]));
    visible.sort((a,b)=>{
      if (sort.value==='name') return a.name.localeCompare(b.name,'es');
      if (sort.value==='due') return (a.due||'z').localeCompare(b.due||'z');
      return b[sort.value]-a[sort.value];
    });
    if (preferences.offset>=visible.length) preferences.offset=0;
    if (locate) {
      const index = visible.findIndex(item=>item.id===directory.selected);
      if (index>=0) preferences.offset = Math.floor(index/limit)*limit;
    }
    const batch = visible.slice(preferences.offset,preferences.offset+limit);
    table.innerHTML = batch.map(person=>'<tr data-person="'+person.id+'"><td><button type="button">'+esc(person.name)+'</button><small>'+esc(person.number)+'</small></td>'+
      '<td>'+esc(person.plan)+(person.active?'':' · Baja')+'</td><td>'+stateLabel(person)+'</td><td>'+date(person.due)+'</td><td>'+amount(person.balance)+'</td><td>'+amount(person.overdue)+'</td></tr>').join('');
    pager.innerHTML = visible.length ? (preferences.offset+1)+'–'+(preferences.offset+batch.length)+' de '+visible.length+
      (visible.length>limit?'<button data-step="-1" '+(!preferences.offset?'disabled':'')+'>Anterior</button><button data-step="1" '+(preferences.offset+limit>=visible.length?'disabled':'')+'>Siguiente</button>':'') : 'Sin resultados. Cambiá la búsqueda o el filtro.';
    select(batch.find(item=>item.id===directory.selected)||batch[0], persist);
  }
  function refresh() {
    Object.assign(preferences,{offset:0,term:query.value,status:status.value,order:sort.value});
    draw();
  }
  document.querySelectorAll('.metrics a[href="#admin"]').forEach((anchor,index)=>{
    anchor.onclick = ()=>{
      Object.assign(preferences,{term:'',status:['active','due','late'][index],offset:0,tab:'Resumen'});
    };
  });
  query.onkeydown = event=>{
    if (event.key==='Enter') {event.preventDefault();table.querySelector('button')?.click();}
    if (event.key==='ArrowDown') {event.preventDefault();table.querySelector('button')?.focus();}
  };
  table.onkeydown = event=>{
    if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const row = event.target.closest('tr');
    (event.key==='ArrowDown'?row.nextElementSibling:row.previousElementSibling)?.querySelector('button').focus();
  };
  query.oninput = status.onchange = sort.onchange = refresh;
  table.onclick = event=>{
    const row = event.target.closest('tr');
    if (row) {
      preferences.tab='Resumen';
      select(visible.find(item=>item.id===row.dataset.person), true);
      file.scrollIntoView({block:'nearest'});
    }
  };
  file.onclick = event=>{
    if(event.target.dataset.preview && role==='direccion'){
      window.clubStore.preview(directory.selected).catch(()=>{event.target.textContent='Error al abrir la vista';});return;
    }
    const relative = event.target.dataset.relative;
    if (relative && rows.some(p=>p.id===relative)) {
      directory.selected=relative;
      preferences.tab='Resumen';
      query.value=status.value='';
      Object.assign(preferences,{term:'',status:''});
      draw(true, true);
      file.scrollIntoView({block:'nearest'});
      return;
    }
    if (!event.target.dataset.fileTab) return;
    preferences.tab=event.target.dataset.fileTab;
    select(visible.find(item=>item.id===directory.selected));
  };
  pager.onclick = event=>{
    if (!event.target.dataset.step) return;
    preferences.offset+=limit*Number(event.target.dataset.step);
    draw();
  };
  draw(true);
}
