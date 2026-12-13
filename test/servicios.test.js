import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog, current, enrollMember, joinWaitlist, leaveWaitlist, makeDemo, registry, roster, saveActivity, seatsLeft, shiftDay, waitlist } from '../public/domain.js';
import { seedSampleRoster } from '../public/club.js';
import {
  GUEST_LIMIT, admitPass, approveApplication, buyTickets, checkPass, debtorsCsv, eventCatalog, eventTickets, guestToken,
  inviteGuest, openRequest, rejectApplication, replyRequest, rosterCsv, seedServiceSamples, servicesSummary, submitApplication, ticketToken
} from '../public/servicios.js';
import { activeNotices, backTarget, pageHtml } from '../public/ui.js';

const day = '2026-12-11';

test('la vacante liberada se ofrece al primero de la lista de espera', () => {
  const state = makeDemo(day);
  const tenis = catalog(state).find(item => item.id === 'tenis');
  saveActivity(state, {...tenis, fee: String(tenis.fee), capacity: '1', paused: ''}, tenis);
  assert.equal(seatsLeft(state, 'tenis', 'leo'), 0);
  assert.throws(() => enrollMember(state, 'leo', 'tenis', false), /sin vacantes/);
  assert.equal(joinWaitlist(state, 'leo', 'tenis', day), 1);
  assert.throws(() => joinWaitlist(state, 'leo', 'tenis', day), /Ya está anotado/);
  enrollMember(state, 'ana', 'tenis', true);
  assert.ok(waitlist(state, 'tenis')[0].offered);
  assert.equal(seatsLeft(state, 'tenis', 'ana'), 0, 'la vacante queda reservada para quien la recibió');
  assert.ok(activeNotices(current(state, 'leo')).some(item => /Se liberó un lugar/.test(item.title)));
  enrollMember(state, 'leo', 'tenis', false);
  assert.deepEqual(roster(state, 'tenis').map(person => person.id), ['leo']);
  assert.equal(waitlist(state, 'tenis').length, 0);
  assert.throws(() => leaveWaitlist(state, 'leo', 'tenis', day), /No figura/);
});

test('una solicitud online se aprueba como socio nuevo o se rechaza con motivo', () => {
  const state = makeDemo(day);
  const request = submitApplication(state, {name: 'Lucía Ejemplo', plan: 'Juvenil', email: 'lucia@example.test', phone: '', activity: 'voley', family: 'on'}, day);
  assert.throws(() => submitApplication(state, {name: 'lucia ejemplo', plan: 'Juvenil', email: 'x@example.test'}, day), /pendiente/);
  assert.throws(() => submitApplication(state, {name: '<b>', plan: 'Juvenil', email: 'x@example.test'}, day), /nombre/);
  const {person, enrolled} = approveApplication(state, request.id, 'Secretaría', structuredClone(request));
  assert.equal(registry(state).length, 3);
  assert.equal(current(state, person.id).holder, 'ana');
  assert.equal(current(state, person.id).contact.email, 'lucia@example.test');
  assert.equal(enrolled, 'Vóley formativo');
  assert.throws(() => approveApplication(state, request.id, 'Secretaría'), /ya fue resuelta/);
  const other = submitApplication(state, {name: 'Otro Ejemplo', plan: 'General', email: 'otro@example.test'}, day);
  assert.throws(() => rejectApplication(state, other.id, 'no', 'Secretaría'), /motivo/);
  assert.equal(rejectApplication(state, other.id, 'Datos incompletos', 'Secretaría').status, 'rechazada');
});

test('los pases de invitado tienen límite mensual y se validan una sola vez', () => {
  const state = makeDemo(day);
  current(state, 'ana').charges = [];
  const pass = inviteGuest(state, 'ana', {name: 'Carla Ejemplo', date: day}, day);
  for (let index = 1; index < GUEST_LIMIT; index++) inviteGuest(state, 'ana', {name: 'Invitado Ejemplo', date: day}, day);
  assert.throws(() => inviteGuest(state, 'leo', {name: 'Otro Ejemplo', date: day}, day), /pases de invitado/);
  assert.throws(() => inviteGuest(state, 'ana', {name: 'Tarde Ejemplo', date: shiftDay(day, 30)}, day), /dos semanas/);
  const reading = checkPass(state, guestToken(pass), day);
  assert.equal(reading.allowed, true);
  admitPass(state, reading, 'Portería', day);
  const again = checkPass(state, guestToken(pass).toLowerCase(), day);
  assert.equal(again.allowed, false);
  assert.match(again.reasons.join(' '), /Ya se registró/);
  assert.equal(checkPass(state, 'DEMO-1042', day), null);
  assert.throws(() => checkPass(state, 'CCBA-INV|NOEXISTE', day), /no corresponde/);
});

test('las entradas respetan el cupo, se cargan a la cuenta y se controlan el día del evento', () => {
  const state = makeDemo(day);
  const event = eventCatalog(state, day)[0];
  const before = current(state, 'ana').charges.length;
  const result = buyTickets(state, 'ana', event.id, {members: '1', guests: '1', guestNames: 'Invitada Ejemplo'}, day);
  assert.equal(result.amount, event.price + event.guestPrice);
  assert.equal(current(state, 'ana').charges.length, before + 1);
  assert.equal(eventTickets(state, event.id).length, 2);
  assert.throws(() => buyTickets(state, 'ana', event.id, {members: '7', guests: '0'}, day), /entre 1 y 6/);
  const early = checkPass(state, ticketToken(result.tickets[0]), day);
  assert.equal(early.allowed, false);
  const onTime = checkPass(state, ticketToken(result.tickets[0]), event.date);
  assert.match(onTime.reasons.join(' '), /pendiente de pago/);
});

test('las consultas se responden y el socio recibe el aviso', () => {
  const state = makeDemo(day);
  assert.throws(() => openRequest(state, 'ana', {topic: 'Otro', text: 'corto'}), /10 a 600/);
  const request = openRequest(state, 'ana', {topic: 'Instalaciones', text: 'La luz de la cancha se corta de noche.'});
  replyRequest(state, request.id, {text: 'Ya lo revisamos, gracias.', close: 'on'}, 'Secretaría');
  assert.equal(request.status, 'resuelta');
  assert.ok(activeNotices(current(state, 'ana')).some(item => item.title === 'Respuesta a tu consulta'));
  assert.throws(() => replyRequest(state, request.id, {text: 'Otra respuesta'}, 'Secretaría'), /resuelta/);
});

test('los ejemplos, los reportes y las pantallas nuevas funcionan con el padrón completo', () => {
  const state = makeDemo(day);
  seedSampleRoster(state, day);
  seedServiceSamples(state, day);
  assert.throws(() => seedServiceSamples(state, day), /ya están cargados/);
  const summary = servicesSummary(state, day);
  assert.equal(summary.pendingApplications, 3);
  assert.ok(summary.waiting >= 1 && summary.sold > 0);
  assert.equal(rosterCsv(state).split('\r\n').length, registry(state).length + 1);
  assert.match(debtorsCsv(state, day), /Días de atraso/);
  state.registry[0].name = '=HYPERLINK("x")';
  assert.match(rosterCsv(state), /"'=HYPERLINK/);
  for (const [page, id] of [['eventos', ''], ['invitados', ''], ['consultas', ''], ['asociarse', ''], ['admin', 'solicitudes'], ['admin', 'consultas/abierta'],
    ['admin', 'eventos'], ['admin', 'reportes'], ['comision', '']]) {
    assert.ok(pageHtml(page, id, state, '', 'direccion').length > 200, page + '/' + id);
  }
  state.requests[0].text = '<img src=x onerror=alert(1)>';
  assert.doesNotMatch(pageHtml('admin', 'consultas', state, '', 'direccion'), /<img src=x/);
});

test('todas las pantallas que no son portada tienen un destino para volver', () => {
  assert.equal(backTarget('comprobantes', 'DEMO-1'), 'comprobantes');
  assert.equal(backTarget('beneficios'), 'carnet');
  assert.equal(backTarget('invitados'), 'carnet');
  assert.equal(backTarget('comprobantes'), 'cuenta');
  assert.equal(backTarget('libredeuda'), 'cuenta');
  for (const page of ['cuenta', 'carnet', 'turnos', 'actividades', 'eventos', 'noticias', 'consultas', 'asociarse', 'perfil', 'avisos', 'familia', 'buscar']) {
    assert.equal(backTarget(page), 'inicio', page);
  }
  assert.equal(backTarget('inicio'), '');
  for (const id of ['', 'cobranza', 'cobranza/e2', 'solicitudes', 'consultas/abierta', 'comunicados', 'ingreso', 'actividades', 'eventos', 'reportes', 'auditoria']) {
    assert.equal(backTarget('admin', id), 'admin/panel', 'admin/' + id);
  }
  assert.equal(backTarget('admin', 'panel'), '');
  assert.equal(backTarget('admin', 'turno'), '');
  assert.equal(backTarget('admin', 'caja'), 'admin/turno');
  assert.equal(backTarget('admin', 'recibos'), 'admin/turno');
  assert.equal(backTarget('admin', 'importar'), 'admin');
  assert.equal(backTarget('tesoreria'), '');
  for (const id of ['conciliar', 'cuotas', 'cierres', 'debitos', 'ajustes', 'egresos']) assert.equal(backTarget('tesoreria', id), 'tesoreria', id);
  assert.equal(backTarget('tesoreria', '7'), 'tesoreria/cierres');
  assert.equal(backTarget('comision'), '');
  assert.equal(backTarget('comision', 'resultado'), 'comision');
});

test('el padrón en lista filtra en memoria y muestra de a 50 socios', async () => {
  const { memberDirectory } = await import('../public/ui.js');
  const state = makeDemo(day);
  const base = registry(state);
  const people = [...base];
  for (let index = 0; index < 120; index++) {
    const id = 'lista-' + index;
    people.push({...base[0], id, number: 'DEMO-' + (3000 + index), name: 'Socio Ejemplo ' + index});
    state.accounts[id] = structuredClone(state.accounts.ana);
    state.accounts[id].holder = id;
  }
  state.registry = people;
  const html = memberDirectory(state, 'direccion', {query: '', filter: '', sort: 'name', limit: 50});
  assert.equal((html.match(/class="m-row/g) || []).length, 50);
  assert.match(html, /Mostrar 50 más/);
  const found = memberDirectory(state, 'direccion', {query: 'socio ejemplo 119', filter: '', sort: 'number', limit: 50});
  assert.match(found, /1 de 122 socios/);
  assert.match(memberDirectory(state, 'consulta', {query: 'Leo', filter: '', sort: 'name', limit: 50}), /disabled title="Sin saldo disponible o sin permiso de caja"/);
});
