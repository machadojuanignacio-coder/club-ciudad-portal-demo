import { setupViews } from './views.js';
import { closeBatch, issueDues, ledgerCsv, openLedger, previewDues, reviewReceipt } from './treasury.js';
import { news, notices } from './data.js';
import {
  STORAGE_KEY, auditChange, employees, permitted, registry, savePerson, balancesCsv, closeCounter, counterTotals, matches, openCounter, addActivityCharge, calendarFile, cancelReservation, current, currency, formatDay, makeDemo, makeSlots,
  finishPaymentDemo, readStored, receiptCsv, reserveDemo, startPaymentDemo, catalog, enrollMember, registerCounterPayment, roster, saveActivity, today, total
} from './domain.js';
import { personFields, activityFields, activeNotices, escapeHtml, external, icon, navLinks, pageHtml } from './ui.js';

const main = document.querySelector('#contenido');
const memberSelect = document.querySelector('#member');
const desktop = document.querySelector('#desktop');
const mobile = document.querySelector('#mobile');
const bell = document.querySelector('#bell');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
let storage;
try { storage = window.localStorage; } catch { storage = null; }
let state = readStored(storage) || makeDemo();
let facility = '';
let installPrompt;
let modalSubmit;
let toastTimer;

let role = 'direccion';
let operation = '';
const staffActions = new Set(['person','staff-add','staff-remove','staff-charge','edit-activity','start-shift','end-shift',
  'counter-payment','issue-dues','review','close-batch','balances','ledger-csv']);
const memberLabel = memberSelect.closest('label');
memberLabel.querySelector('span').textContent = 'Ver cuenta de';
const owner = document.createElement('div');
owner.className = 'owner';
memberLabel.before(owner);

document.querySelector('#footer').innerHTML = '<p>Demostración con datos ficticios.</p><div class="actions"><a href="#perfil" class="button quiet">Mi perfil</a><button type="button" class="button quiet" data-action="install">Instalar app</button>'+external('inicio','Portal oficial')+'</div>';
document.querySelector('#portal-note').innerHTML = '<div class="portal-note"><strong>Modo demostración</strong><p>Los cambios quedan en este navegador.</p>'+external('inicio','Portal oficial')+'</div>';

function route() {
  const [page,id = ''] = location.hash.slice(1).split('/');
  try { return [page === 'contenido' || !page ? 'inicio' : page,decodeURIComponent(id)]; }
  catch { return ['inicio','']; }
}

function render(focus = false) {
  const [page,id] = route();
  const people = registry(state);
  const holder = people.find(item=>item.id==='ana');
  const selected = people.find(item=>item.id===state.memberId);
  owner.innerHTML = '<small>Titular</small><strong>'+escapeHtml(holder.name)+'</strong>';
  memberSelect.innerHTML = people.map(member => '<option value="'+member.id+'">'+escapeHtml(member.name)+'</option>').join('');
  memberSelect.value = selected.id;
  memberSelect.title = selected.name;
  memberLabel.querySelector('span').textContent = selected.id===holder.id ? 'Ver cuenta de' : 'Cuenta de '+selected.name;
  desktop.innerHTML = navLinks(page);
  mobile.innerHTML = navLinks(page,true);
  const unread = activeNotices(current(state)).filter(item => !current(state).read.includes(item.id)).length;
  bell.innerHTML = icon('avisos') + (unread ? '<span class="count" aria-hidden="true">'+unread+'</span>' : '');
  bell.setAttribute('aria-label','Notificaciones'+(unread ? ', '+unread+' sin leer' : ''));
  const section = ['familia','admin','tesoreria','comision'].includes(page) ? page : 'inicio';
  const tabs = [['inicio','Socio'],['familia','Mi familia'],['admin','Administración'],['tesoreria','Tesorería'],['comision','Comisión']];
  main.innerHTML = '<nav class="demo-nav" aria-label="Vistas de la demo">'+tabs.map(([key,title]) =>
    '<a href="#'+key+'" '+(section === key ? 'aria-current="page"' : '')+'>'+title+'</a>').join('')+'</nav>'+pageHtml(page,id,state,facility);
  if (['admin','tesoreria'].includes(page)) {
    const roles = Object.entries(employees).map(([key,label])=>'<option value="'+key+'" '+(key===role?'selected':'')+'>'+label+'</option>').join('');
    main.querySelector('.demo-nav').insertAdjacentHTML('afterend','<label class="staff-role">Perfil de prueba<select id="staff-role">'+roles+'</select></label>');
    for (const button of main.querySelectorAll('[data-action],#counter-form button')) {
      const key = button.dataset.action || 'counter-payment';
      if (staffActions.has(key) && !permitted(role,key)) {
        button.disabled = true;
        button.title = 'Acción no habilitada para este perfil';
      }
    }
  }
  const title = main.querySelector('h1')?.textContent || 'Portal de socios';
  document.title = title + ' · Club Ciudad';
  if (focus) {
    main.focus({preventScroll:true});
    window.scrollTo({top:0});
  }
}

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => {toast.hidden = true;}, 5800);
}

async function update(change) {
  const commit = () => {
    const durable = readStored(storage);
    const draft = structuredClone(durable || state);
    draft.memberId = state.memberId;
    const result = change(draft);
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      storage = null;
    }
    state = draft;
    return result;
  };
  return navigator.locks ? navigator.locks.request(STORAGE_KEY, commit) : commit();
}

function modal(title, markup, onSubmit, label = 'Confirmar', memberId = state.memberId) {
  dialog.innerHTML = '<form id="modal-form"><h2 id="dialog-title">'+title+'</h2>'+markup+
    '<div class="actions"><button class="button secondary" type="button" data-action="close-dialog">'+(onSubmit?'Volver':'Cerrar')+'</button>'+
    (onSubmit ? '<button class="button primary">'+label+'</button>' : '')+'</div></form>';
  const key = operation;
  const actor = role;
  modalSubmit = onSubmit ? values => update(draft => {
    if (staffActions.has(key) && !permitted(actor,key)) throw new Error('Perfil sin permiso para esta operación.');
    const result = onSubmit(draft,memberId,values);
    if (staffActions.has(key)) {
      const person = registry(draft).find(item=>item.id===memberId);
      const subject = ['staff-charge','staff-remove','staff-add','counter-payment'].includes(key) ? ' · '+person.name : '';
      const detail = typeof result === 'string' ? result : result.message;
      auditChange(draft,actor,key,title+subject+' · '+detail);
    }
    return result;
  }) : null;
  dialog.showModal();
}

function download(filename, mime, contents) {
  const url = URL.createObjectURL(new Blob([contents],{type:mime}));
  const element = document.createElement('a');
  element.href = url;
  element.download = filename;
  document.body.append(element);
  element.click();
  element.remove();
  setTimeout(() => URL.revokeObjectURL(url),3000);
}

function paymentResult(id,outcome) {
  const options = {
    approved:['Aprobar pago demo','Los cargos quedarán pagados y se generará un comprobante de ejemplo.','Aprobar'],
    rejected:['Rechazar pago demo','Los cargos volverán a estar disponibles para pagar.','Rechazar'],
    cancelled:['Cancelar intento','Los cargos volverán a estar disponibles para pagar.','Confirmar cancelación']
  };
  const [title,detail,label] = options[outcome];
  modal(title,'<p>'+detail+'</p>',(draft,memberId)=>{
    const order = finishPaymentDemo(draft,memberId,id,outcome);
    return order.receiptId ? 'Pago demo aprobado. Ya podés ver el comprobante.' : 'El intento se cerró. El saldo sigue pendiente.';
  },label);
}

async function openMember(id,page) {
  if (!registry(state).some(member=>member.id === id)) return;
  await update(draft=>{draft.memberId = id;});
  location.hash = '#'+page;
}

function staffChange(value,remove) {
  const [memberId,id] = value.split('/');
  const member = registry(state).find(person=>person.id===memberId);
  const item = catalog(state).find(activity=>activity.id===id);
  modal(remove?'Dar de baja':'Cargar arancel','<p>'+member.name+' · '+escapeHtml(item.title)+'</p><p>'+
    (remove?'Los cargos ya emitidos se conservan.':'Se sumarán '+currency(item.fee)+' a la cuenta.')+'</p>',
    (draft,selected)=>{
      if (remove) {
        enrollMember(draft,selected,id,true);
        return 'Baja registrada.';
      }
      if (catalog(draft).find(activity=>activity.id===id)?.fee !== item.fee) throw new Error('Cambió el importe.');
      addActivityCharge(current(draft,selected),id,today(),catalog(draft));
      return 'Arancel registrado.';
    },'Confirmar',memberId);
}

const actions = {
  person: id => {
    const original = registry(state).find(item=>item.id===id);
    modal(original?'Editar ficha':'Alta en la familia demo',personFields(original),(draft,memberId,values)=>{
      const saved = savePerson(draft,Object.fromEntries(values),original);
      return saved.number+' · '+saved.name+' · '+saved.plan+' · '+saved.discount+'% · '+(saved.active?'Activo':'Baja');
    },'Guardar ficha');
  },
  balances: () => download('saldos-demo.csv','text/csv;charset=utf-8',balancesCsv(state)),
  'start-shift': () => modal('Abrir caja demo',
    '<label class="field">Responsable de ejemplo<input name="operator" required maxlength="45" placeholder="Ej. Mostrador 1"></label>'+
    '<label class="field">Fondo inicial en pesos<input name="float" type="number" required min="0" max="999999999" value="0"></label>',
    (draft,member,values)=>{
      openCounter(draft,values.get('operator'),Number(values.get('float')));
      return 'Caja abierta.';
    },'Abrir turno'),
  'end-shift': () => {
    const snapshot = counterTotals(state);
    if (!snapshot) return notify('La caja ya está cerrada.');
    modal('Arqueo de caja','<p>Efectivo esperado · '+currency(snapshot.expected)+'</p>'+
      '<label class="field">Efectivo contado en pesos<input name="counted" type="number" min="0" required></label>'+
      '<p id="difference" aria-live="polite"></p>'+
      '<label class="field">Observación del cierre<input name="note" maxlength="180" placeholder="Obligatoria si hay diferencia"></label>',
      (draft,member,values)=>{
        closeCounter(draft,snapshot,Number(values.get('counted')),values.get('note'));
        return 'Turno cerrado y guardado en el historial.';
      },'Cerrar turno');
    const counter = dialog.querySelector('[name=counted]');
    counter.addEventListener('input',()=>{
      dialog.querySelector('#difference').textContent = counter.value ? 'Diferencia · '+currency(Number(counter.value)-snapshot.expected) : '';
    });
  },

  counter: id => openMember(id,'admin/caja'),
  'open-receipt': value => {
    const [member,id] = value.split('/');
    return openMember(member,'comprobantes/'+id);
  },
  'edit-activity': id => {
    const item = catalog(state).find(activity=>activity.id===id);
    modal(item?'Editar actividad':'Crear actividad',activityFields(item),(draft,memberId,values)=>{
      saveActivity(draft,Object.fromEntries(values),item);
      return 'Catálogo actualizado para socios y empleados.';
    },'Guardar actividad');
  },
  'staff-add': memberId => {
    const available = catalog(state).filter(item => !item.paused && !current(state,memberId).enrollments.includes(item.id) &&
      !(roster(state,item.id).length >= item.capacity));
    if (!available.length) return notify('No hay actividades con vacantes para este socio.');
    modal('Inscribir a '+registry(state).find(person=>person.id===memberId).name,
      '<label class="field">Actividad<select name="activity">'+available.map(item=>'<option value="'+item.id+'">'+escapeHtml(item.title)+' · '+currency(item.fee)+'</option>').join('')+'</select></label>'+
      '<label class="option"><input type="checkbox" name="bill" checked> Cargar el arancel del mes si falta</label>',
      (draft,selected,values)=>{
        const id = values.get('activity');
        if (JSON.stringify(available.find(item=>item.id===id)) !== JSON.stringify(catalog(draft).find(item=>item.id===id))) throw new Error('Cambió la actividad. Revisá el importe.');
        enrollMember(draft,selected,id,false,values.has('bill'));
        return 'Inscripción registrada.';
      },'Confirmar inscripción',memberId);
  },
  'staff-remove': value => staffChange(value,true),
  'staff-charge': value => staffChange(value,false),

  'member-account': id => openMember(id,'cuenta'),
  'member-turns': id => openMember(id,'turnos'),
  'ledger-csv': id => {
    const entries = id ? state.closings.find(batch => String(batch.id) === id).entries : openLedger(state);
    download('tesoreria-demo-'+(id || 'abierto')+'.csv','text/csv;charset=utf-8',ledgerCsv(entries));
  },
  review: key => {
    const entry = openLedger(state).find(item => item.key === key);
    if (!entry) return notify('El movimiento ya está cerrado.');
    const previous = state.reviews?.[key];
    modal('Conciliar cobro demo','<p>'+escapeHtml(entry.member)+' · Bruto '+currency(entry.gross)+'</p>'+
      '<p>Ingresá los importes del resumen simulado en pesos enteros. La diferencia es el bruto menos los descuentos y el neto.</p>'+
      '<label class="field">Descuentos y comisiones<input name="fee" type="number" required min="0" max="'+entry.gross+'" value="'+(entry.fee ?? 0)+'"></label>'+
      '<label class="field">Neto acreditado<input name="net" type="number" required min="0" max="999999999" value="'+(entry.net ?? '')+'"></label>',
      (draft,memberId,values) => reviewReceipt(draft,key,Number(values.get('fee')),Number(values.get('net')),previous)
        ? 'Cobro conciliado.' : 'Diferencia registrada. Revisá los importes antes del cierre.','Guardar revisión');
  },
  'close-batch': () => {
    const entries = openLedger(state);
    modal('Cerrar lote demo','<p>Se archivarán '+entries.length+' cobros conciliados. El detalle quedará disponible en el historial.</p>',
      draft => 'Cierre '+closeBatch(draft,entries).id+' registrado.','Confirmar cierre');
  },
  'issue-dues': period => {
    const dues = previewDues(state);
    modal('Liquidación demo · '+period,dues.items.map(item=>'<p>'+item.member.name+' · '+currency(item.amount)+'</p>').join('')+
      '<p>Vencimiento · '+formatDay(period+'-10')+'</p><p>Los importes de ejemplo se sumarán a las cuentas de la familia.</p>',
      draft => {
        if (JSON.stringify(previewDues(draft)) !== JSON.stringify(dues)) throw new Error('Cambió la liquidación. Revisá los importes.');
        issueDues(draft,period);
        return {message:'Cuotas generadas.',route:'familia'};
      },'Generar cuotas demo');
  },

  'close-dialog': () => dialog.close(),
  install: () => installApp(),
  print: () => window.print(),
  'approve-payment': id => paymentResult(id,'approved'),
  'reject-payment': id => paymentResult(id,'rejected'),
  'cancel-payment': id => paymentResult(id,'cancelled'),
  csv: () => download('comprobantes-demo.csv','text/csv;charset=utf-8',receiptCsv(current(state).receipts)),
  calendar: id => {
    const booking = current(state).reservations.find(item => item.id === id);
    if (booking) download('turno-club-ciudad-demo.ics','text/calendar;charset=utf-8',calendarFile(booking));
  },
  book: id => {
    const slot = makeSlots().find(item => item.id === id);
    if (!slot) return notify('Volvé a consultar la disponibilidad.');
    modal('Reservar turno demo','<p>'+slot.facility+' · '+formatDay(slot.date)+' · '+slot.time+'</p>'+
      '<label class="field">Nombre de invitado de ejemplo (opcional)<input name="guest" maxlength="60"></label>',
    (draft,memberId,values) => {
      reserveDemo(draft,memberId,id,values.get('guest'));
      return 'Reserva demo confirmada.';
    },'Confirmar reserva');
  },
  cancel: id => modal('Cancelar reserva demo','<p>El turno volverá a estar disponible en la demostración.</p>',
    (draft,memberId) => {
      cancelReservation(draft,memberId,id);
      return 'Reserva demo cancelada.';
    },'Cancelar turno'),
  enrollment: id => {
    const enrolled = current(state).enrollments.includes(id);
    modal(enrolled?'Dar de baja':'Confirmar inscripción',enrolled?'<p>Los cargos emitidos se conservan.</p>':'<p>Podés preparar el pago desde Mis inscripciones.</p>',
      (draft,memberId)=>enrollMember(draft,memberId,id,enrolled) ? 'Inscripción registrada.' : 'Baja registrada.');
  },
  'activity-charge': id => modal('Preparar pago de actividad','<p>Se agregará el arancel del mes al saldo de la cuenta demo.</p>',(draft,memberId)=>{
    addActivityCharge(current(draft,memberId),id,today(),catalog(draft));
    return {message:'Arancel demo agregado.',route:'cuenta'};
  },'Agregar a mi cuenta'),
  debit: () => modal('Débito automático','<p>La simulación usa la cuenta de ejemplo.</p>',(draft,memberId)=>{
    const account = current(draft,memberId);
    account.debit = !account.debit;
    return account.debit ? 'Adhesión demo activada.' : 'Adhesión demo dada de baja.';
  }),
  'save-article': async id => {
    if (!news.some(item => item.id === id)) return;
    const selected = state.memberId;
    const saved = await update(draft => {
      const account = current(draft,selected);
      const exists = account.saved.includes(id);
      account.saved = exists ? account.saved.filter(item=>item!==id) : [...account.saved,id];
      return !exists;
    });
    render();
    notify(saved ? 'Noticia guardada.' : 'Noticia quitada de guardados.');
  },
  read: async id => {
    if (!notices.some(item => item.id === id)) return;
    const selected = state.memberId;
    await update(draft => {
      const account = current(draft,selected);
      account.read = [...new Set([...account.read,id])];
    });
    render();
    notify('Aviso marcado como leído.');
  },
  'all-read': async () => {
    const selected = state.memberId;
    await update(draft => {
      const account = current(draft,selected);
      account.read = [...new Set([...account.read,...activeNotices(account).map(item => item.id)])];
    });
    render();
    notify('Bandeja marcada como leída.');
  }
};

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-action]');
  if (!button || !actions[button.dataset.action]) return;
  const key = button.dataset.action;
  if (staffActions.has(key) && !permitted(role,key)) return notify('Este perfil no tiene permiso.');
  operation = key;
  try { await actions[key](button.dataset.value); }
  catch (error) { notify(error.message); }
  finally { operation = ""; }
});

document.addEventListener('submit', async event => {
  const form = event.target;
  const values = new FormData(form);
  const selected = state.memberId;
  event.preventDefault();
  try {
    if (form.id === 'search-form') {
      const query = String(values.get('q') || '').trim();
      if (query) location.hash = '#buscar/'+encodeURIComponent(query);
    }
    if (form.id === 'counter-form') {
      if (!permitted(role,'counter-payment')) return notify('Este perfil no puede cobrar.');
      const ids = values.getAll('charge');
      const items = current(state).charges.filter(charge=>ids.includes(charge.id));
      if (!items.length) return notify('Seleccioná al menos un cargo.');
      const shiftId = state.shift.id;
      const method = values.get('method');
      const reference = values.get('reference').trim();
      if (!reference && method !== 'Efectivo') return notify('Ingresá una referencia ficticia para identificar el cobro.');
      const member = registry(state).find(person=>person.id===selected);
      operation = 'counter-payment';
      modal('Confirmar cobro demo','<p>'+member.name+' · '+escapeHtml(method)+' '+escapeHtml(reference)+'</p>'+
        items.map(item=>'<p>'+escapeHtml(item.label)+' · '+currency(item.amount)+'</p>').join('')+
        '<strong>Total '+currency(total(items))+'</strong>',(draft,memberId)=>{
          const receipt = registerCounterPayment(draft,memberId,ids,method,reference,total(items),shiftId);
          return {message:'Cobro registrado en Caja y Tesorería.',route:'comprobantes/'+receipt.id};
        },'Registrar cobro');
      operation = '';
    }
    if (form.id === 'pay-form') {
      const ids = values.getAll('charge');
      const selectedCharges = current(state).charges.filter(item => ids.includes(item.id));
      if (!selectedCharges.length) return notify('Seleccioná al menos un cargo.');
      modal('Revisar pago demo','<p><strong>'+currency(total(selectedCharges))+'</strong> por '+selectedCharges.length+
        (selectedCharges.length === 1 ? ' cargo seleccionado' : ' cargos seleccionados')+
        '.</p><p>Se generará una orden pendiente de confirmación en la demo.</p>',(draft,memberId)=>{
          const order = startPaymentDemo(draft,memberId,ids);
          return {message:'Orden demo creada.',route:'pagos/'+encodeURIComponent(order.id)};
        },'Iniciar pago demo');
    }
    if (form.id === 'modal-form' && modalSubmit) {
      if (form.dataset.pending) return;
      form.dataset.pending = 'true';
      try {
        const result = await modalSubmit(values);
        dialog.close();
        if (result?.route && selected === state.memberId) location.hash = '#'+result.route;
        else render();
        notify(result?.message || result);
      } finally {
        delete form.dataset.pending;
      }
    }
    if (form.id === 'profile-form') {
      await update(draft=> {
        current(draft,selected).contact = {
          email:String(values.get('email')).trim(),
          phone:String(values.get('phone')).trim()
        };
      });
      render();
      notify('Datos de ejemplo guardados.');
    }
    if (form.id === 'preferences-form') {
      await update(draft=> {
        current(draft,selected).preferences = {news:values.has('news'),account:values.has('account')};
      });
      render();
      notify('Preferencias guardadas.');
    }
  } catch (error) {
    if (dialog.open) {
      let alert = form.querySelector('[role=alert]');
      if (!alert) {
        alert = document.createElement('p');
        alert.setAttribute('role','alert');
        form.querySelector('.actions').before(alert);
      }
      alert.textContent = error.message;
      return;
    }
    notify(error.message);
  }
});

document.addEventListener('input',event=>{
  if (!['find-member','find-status'].includes(event.target.id)) return;
  const query = document.querySelector('#find-member').value;
  const filter = document.querySelector('#find-status').value;
  const cards = [...main.querySelectorAll('[data-search]')];
  for (const card of cards) {
    card.hidden = !matches(query,card.dataset.search) || !card.dataset.balance.includes(filter);
  }
  document.querySelector('#no-results').hidden = cards.some(card=>!card.hidden);
});

document.addEventListener('change', async event => {
  if (event.target.id === 'staff-role') {
    role = event.target.value;
    render();
    notify('Perfil demo · '+employees[role]);
  }
  if (event.target === memberSelect) {
    const id = memberSelect.value;
    if (registry(state).some(member => member.id === id)) await update(draft => {draft.memberId = id;});
    if (dialog.open) dialog.close();
    const [page,detailId] = route();
    if (detailId && ['comprobantes','pagos'].includes(page)) location.hash = '#'+page;
    else render();
  }
  if (event.target.id === 'facility') {
    facility = event.target.value;
    render();
    document.querySelector('#facility')?.focus();
  }
  if (event.target.name === 'charge') {
    const form = event.target.form;
    const ids = new FormData(form).getAll('charge');
    document.querySelector('#selection-total').textContent = currency(total(current(state).charges.filter(item=>ids.includes(item.id))));
  }
});

window.addEventListener('hashchange', () => {
  if (dialog.open) dialog.close();
  render(true);
});
window.addEventListener('storage', event => {
  if (event.key !== STORAGE_KEY) return;
  const previousMember = state.memberId;
  state = readStored(storage) || makeDemo();
  state.memberId = previousMember;
  if (dialog.open) dialog.close();
  render();
});
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});
async function installApp() {
  if (installPrompt) {
    await installPrompt.prompt();
    installPrompt = null;
  } else if (document.documentElement.dataset.portable) {
    modal('Instalar Club Ciudad','<p>Para instalar la app, abrí la versión servida desde el proyecto en localhost o en un sitio HTTPS.</p>');
  } else if (matchMedia('(display-mode: standalone)').matches) {
    notify('El portal ya está abierto como aplicación.');
  } else {
    modal('Instalar Club Ciudad','<p>En iPhone, abrí Compartir en Safari y elegí Agregar a inicio. En Android o computadora, buscá Instalar aplicación en el menú del navegador.</p>');
  }
}
document.querySelector('#install').addEventListener('click', installApp);
setupViews();
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  main.focus();
});
if (!document.documentElement.dataset.portable && 'serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Modo sin conexión no disponible',error));
}
render();
