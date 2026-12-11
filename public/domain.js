import { activities, members } from './data.js';

export const STORAGE_KEY = 'ccba-portal-demo-v1';
export const currency = value => new Intl.NumberFormat('es-AR', {
  style:'currency', currency:'ARS', maximumFractionDigits:0
}).format(value);

const localDay = new Intl.DateTimeFormat('en-CA', {
  timeZone:'America/Argentina/Buenos_Aires', year:'numeric', month:'2-digit', day:'2-digit'
});
const displayDay = new Intl.DateTimeFormat('es-AR', {
  timeZone:'UTC', day:'numeric', month:'long', year:'numeric'
});
export const formatDay = day => displayDay.format(new Date(day + 'T12:00:00Z'));
export const today = () => localDay.format(new Date());
export function shiftDay(day, amount) {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0,10);
}
export function makeSlots(day = today()) {
  return Array.from({length:5}, (_, index) => {
    const date = shiftDay(day, index + 1);
    return [
      {id:date + '-tenis', date, facility:'Cancha de tenis 2', time:'18:00', end:'19:00'},
      {id:date + '-padel', date, facility:'Cancha de pádel 1', time:'19:30', end:'20:30'}
    ];
  }).flat();
}
export function makeDemo(day = today()) {
  const due = shiftDay(day, 8);
  return {
    version:1, memberId:'ana',
    accounts:{
      ana:{
        contact:{email:'ana@example.test', phone:'11 0000-1042'},
        charges:[{id:'ana-cuota', label:'Cuota social', amount:24500, due}, {id:activityChargeId('tenis',day),label:'Tenis recreativo',amount:16000,due}],
        receipts:[{id:'DEMO-H1042', date:shiftDay(day,-24), items:[{label:'Cuota social del período anterior',amount:24500}]}],
        enrollments:['tenis'], reservations:[], debit:false, read:[], saved:[], preferences:{news:true, account:true}
      },
      leo:{
        contact:{email:'familia@example.test', phone:'11 0000-1043'},
        charges:[{id:'leo-cuota',label:'Cuota juvenil',amount:14500,due}],
        receipts:[], enrollments:['voley'], reservations:[], debit:false, read:[], saved:[], preferences:{news:true, account:true}
      }
    }
  };
}
export function readStored(storage) {
  try {
    const state = JSON.parse(storage.getItem(STORAGE_KEY));
    if (state?.version === 1 && members.some(member => member.id === state.memberId) &&
      members.every(({id}) => {
        const account = state.accounts?.[id];
        return account && ['charges','receipts','enrollments','reservations','read','saved'].every(field => Array.isArray(account[field]))
          && typeof account.contact?.email === 'string' && typeof account.contact?.phone === 'string'
          && typeof account.preferences?.news === 'boolean' && typeof account.preferences?.account === 'boolean';
      })) return state;
  } catch { /* Storage can be absent or blocked. */ }
  return null;
}

export const total = entries => entries.reduce((sum, entry) => sum + entry.amount, 0);
export const current = (state, id = state.memberId) => state.accounts[id];

export function payDemo(state, memberId, chargeIds, {day = today(), reference} = {}) {
  const account = current(state, memberId);
  const ids = new Set(chargeIds);
  const items = account.charges.filter(item => ids.has(item.id));
  if (!ids.size || items.length !== ids.size) throw new Error('La selección cambió. Revisá los cargos pendientes.');
  const receipt = {id:reference || 'DEMO-' + Array.from(globalThis.crypto.getRandomValues(new Uint8Array(6)), byte => byte.toString(16).padStart(2,'0')).join('').toUpperCase(), date:day, items};
  account.charges = account.charges.filter(item => !ids.has(item.id));
  account.receipts.unshift(receipt);
  return receipt;
}

export function isSlotOccupied(state, slotId) {
  return Object.values(state.accounts).some(account => account.reservations.some(booking => booking.id === slotId));
}
export function reserveDemo(state, memberId, slotId, guest, day = today()) {
  const slot = makeSlots(day).find(item => item.id === slotId);
  if (!slot || isSlotOccupied(state, slotId)) throw new Error('Ese turno ya no está disponible.');
  const account = current(state, memberId);
  if (account.reservations.some(item => item.date === slot.date && item.time < slot.end && slot.time < item.end)) {
    throw new Error('Ese horario coincide con un turno que ya tenés.');
  }
  const reservation = {...slot, guest:String(guest || '').trim().slice(0,60)};
  account.reservations.push(reservation);
  return reservation;
}
export function cancelReservation(state, memberId, slotId, day = today()) {
  const account = current(state, memberId);
  const found = account.reservations.find(item => item.id === slotId && item.date > day);
  if (!found) throw new Error('Ese turno ya no admite cancelación.');
  account.reservations = account.reservations.filter(item => item.id !== slotId);
}

const activityChargeId = (id, day) => 'actividad-' + id + '-' + day.slice(0,7);

export function activityPaymentStatus(account, id, day = today()) {
  const key = activityChargeId(id,day);
  if (account.charges.some(charge => charge.id === key)) return 'pending';
  if (account.receipts.some(receipt => receipt.items.some(item => item.id === key))) return 'paid';
  return 'new';
}

export function addActivityCharge(account, id, day = today()) {
  const activity = activities.find(item => item.id === id);
  if (!activity || !account.enrollments.includes(id)) throw new Error('La actividad requiere una inscripción activa.');
  if (activityPaymentStatus(account,id,day) !== 'new') throw new Error('El arancel ya está registrado para este período.');
  account.charges.push({id:activityChargeId(id,day),label:activity.title,amount:activity.fee,due:shiftDay(day,8)});
}

export function toggleEnrollment(account, id) {
  if (!activities.some(activity => activity.id === id)) throw new Error('Actividad no disponible.');
  if (account.enrollments.includes(id)) {
    account.enrollments = account.enrollments.filter(value => value !== id);
    return false;
  }
  account.enrollments.push(id);
  return true;
}

export function normalized(text) {
  return String(text).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('es-AR').trim();
}
export function matches(query, ...fields) {
  return normalized(query).split(/\s+/).every(word => normalized(fields.join(' ')).includes(word));
}
const quoteCsv = value => '"' + String(value).replaceAll('"','""') + '"';
export function receiptCsv(receipts) {
  return '\ufeff' + [['Comprobante','Fecha','Concepto','Importe ARS'],
    ...receipts.flatMap(receipt => receipt.items.map(item => [receipt.id,receipt.date,item.label,item.amount]))
  ].map(row => row.map(quoteCsv).join(';')).join('\r\n');
}
export function calendarFile(booking, now = new Date()) {
  const moment = (date, time) => new Date(date + 'T' + time + ':00-03:00').toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  return [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Club Ciudad//Portal Demo//ES',
    'BEGIN:VEVENT','UID:' + booking.id + '@demo.clubciudad',
    'DTSTAMP:' + now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),
    'DTSTART:' + moment(booking.date,booking.time),
    'DTEND:' + moment(booking.date,booking.end),
    'SUMMARY:Turno demo · ' + booking.facility,
    'LOCATION:Club Ciudad de Buenos Aires',
    'DESCRIPTION:Evento de demostración.',
    'END:VEVENT','END:VCALENDAR',''
  ].join('\r\n');
}
