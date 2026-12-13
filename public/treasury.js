import { categories, csvCell, registry } from './domain.js';
import { current, paymentOrders, today, total } from './domain.js';

export function openLedger(state) {
  const closed = new Set((state.closings || []).flatMap(batch => batch.entries.map(entry => entry.key)));
  return registry(state).flatMap(member => {
    const account = current(state,member.id);
    return account.receipts.map(receipt => {
      const key = member.id + '/' + receipt.id;
      const review = state.reviews?.[key];
      const gross = total(receipt.items);
      const difference = review ? gross - review.fee - review.net : null;
      const shiftId = receipt.counter?.shiftId;
      const shiftOpen = Boolean(shiftId && state.shift?.id === shiftId);
      return {key, member:member.name, receipt:receipt.id, date:receipt.date, gross,
        origin:receipt.counter ? 'Caja' : receipt.debit ? 'Débito' : 'Online', shiftId, shiftOpen,
        method:receipt.counter?.method,reference:receipt.counter?.reference,
        fee:review?.fee, net:review?.net, difference,
        status:!review ? 'Sin revisar' : difference === 0 ? 'Conciliado' : 'Diferencia'};
    });
  }).filter(entry => !closed.has(entry.key));
}

export function reviewReceipt(state,key,fee,net,previous) {
  const entry = openLedger(state).find(item => item.key === key);
  if (!entry || JSON.stringify(state.reviews?.[key]) !== JSON.stringify(previous)) {
    throw new Error('El movimiento cambió. Volvé a abrirlo.');
  }
  if (![fee,net].every(value => Number.isSafeInteger(value) && value >= 0 && value <= 999999999) || fee > entry.gross) {
    throw new Error('Ingresá pesos enteros y verificá el descuento.');
  }
  state.reviews ??= {};
  state.reviews[key] = {fee,net};
  return entry.gross === fee + net;
}

export function closeBatch(state,expected) {
  const entries = openLedger(state);
  if (!entries.length || entries.some(entry => entry.difference !== 0)) {
    throw new Error('Revisá todos los cobros y resolvé las diferencias antes de cerrar.');
  }
  if (JSON.stringify(entries) !== JSON.stringify(expected)) throw new Error('Los cobros cambiaron. Revisá el lote de nuevo.');
  state.closings ??= [];
  const batch = {id:state.closings.length+1,date:today(),entries};
  state.closings.unshift(batch);
  return batch;
}

export function issueDues(state,period) {
  if (!/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(period)) throw new Error('Período inválido.');
  const dues = previewDues(state);
  if (period !== dues.period) throw new Error('El período cambió. Volvé a revisar la liquidación.');
  for (const {member} of dues.items) {
    const account = current(state,member.id);
    const id = 'social-' + member.id + '-' + period;
    if (account.charges.some(item => item.id === id) ||
        account.plans?.some(plan => plan.source.some(item => item.id === id)) ||
        account.receipts.some(receipt => receipt.items.some(item => item.id === id))) {
      throw new Error('Ya existe una cuota para este período.');
    }
  }
  for (const {member,amount} of dues.items) {
    if (amount === 0) continue;
    current(state,member.id).charges.push({id:'social-'+member.id+'-'+period,
      label:'Cuota social · '+period+(member.discount?' · Bonificación '+member.discount+'%':''),amount,due:period+'-10'});
  }
  state.lastPeriod = period;
}

export function previewDues(state) {
  const previous = state.lastPeriod || today().slice(0,7);
  const date = new Date(previous + '-01T12:00:00Z');
  date.setUTCMonth(date.getUTCMonth()+1);
  return {period:date.toISOString().slice(0,7),items:registry(state).filter(member=>member.active).map(member => ({
    member,amount:Math.round(categories[member.plan]*(100-member.discount)/100)
  }))};
}

export function ledgerCsv(entries) {
  const rows = [['Fecha','Socio','Comprobante','Origen','Medio en caja','Referencia','Bruto ARS','Descuentos ARS','Neto ARS','Diferencia ARS','Estado'],
    ...entries.map(item => [item.date,item.member,item.receipt,item.origin || (item.method ? 'Caja' : 'Online'),item.method,item.reference,item.gross,item.fee,item.net,item.difference,item.status])];
  return '\ufeff' + rows.map(row => row.map(csvCell).join(';')).join('\r\n');
}

export const pendingCount = state => registry(state).reduce((sum,member) =>
  sum + paymentOrders(current(state,member.id)).filter(order => order.status === 'pending').length,0);
