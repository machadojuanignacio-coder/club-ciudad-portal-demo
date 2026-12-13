import {
  categories, chargesInPayment, csvCell, current, currency, finishPaymentDemo, memberOverview, nextMemberNumber, normalized,
  paymentOrders, referenceId, registry, shiftDay, startPaymentDemo, today, total
} from './domain.js';
import { holder } from './records.js';
import { monthlyCollections } from './club.js';

/* 0.8.0 · Funciones administrativas: cobranza, recargos por mora, ajustes de cuenta,
   libre deuda, débitos automáticos, egresos e importación del padrón.
   Todo trabaja sobre el estado local y con datos ficticios. */

const adText = value => String(value ?? '').trim().replace(/\s+/g, ' ');
const adStamp = () => new Date().toISOString();
const adIsoDay = value => /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(value)) &&
  new Date(value + 'T12:00:00Z').toISOString().slice(0, 10) === value;
const adDaysBetween = (from, to) => Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 864e5);
const adPersonOf = (state, id) => registry(state).find(person => person.id === id);
const adCsv = (head, rows) => '﻿' + [head, ...rows].map(row => row.map(csvCell).join(';')).join('\r\n');
const adEmail = /^[^\s@<>]{1,64}@[^\s@<>]{1,120}\.[a-z]{2,12}$/i;
const adPhone = /^[0-9 +()-]{6,24}$/;
const adName = /^[\p{L}][\p{L}\p{M} .’'-]{1,79}$/u;

function adAccount(state, memberId) {
  const person = adPersonOf(state, memberId);
  const account = person && current(state, memberId);
  if (!account) throw new Error('El socio ya no está en el padrón.');
  return {person, account};
}

function adNotice(state, memberId, notice) {
  const account = current(state, memberId);
  if (!account) return;
  (account.inbox ??= []).unshift({at: adStamp(), kind: 'cuenta', ...notice});
  account.inbox = account.inbox.slice(0, 80);
}

function adTrack(account, entry) {
  (account.collections ??= []).unshift({id: referenceId('GC-'), at: adStamp(), promise: null, note: '', ...entry});
  account.collections = account.collections.slice(0, 120);
}

/* Cobranza ------------------------------------------------------------------ */

export const collectionChannels = ['Llamado', 'WhatsApp', 'Correo', 'Presencial'];
export const collectionResults = ['Sin respuesta', 'Promesa de pago', 'Pagará en caja', 'Pide plan de pago', 'Datos de contacto incorrectos', 'Otro'];
export const agingStages = ['1 a 30 días', '31 a 60 días', '61 a 90 días', 'Más de 90 días'];
export const collectionLog = account => account.collections ?? [];

export function promiseStatus(account, day = today()) {
  const entry = collectionLog(account).find(item => item.promise);
  if (!entry) return null;
  const overdue = account.charges.some(charge => charge.due < day);
  if (entry.promise.date >= day) return {...entry.promise, state: 'vigente'};
  return overdue ? {...entry.promise, state: 'incumplida'} : null;
}

export function debtorList(state, day = today()) {
  return registry(state).map(person => {
    const account = current(state, person.id);
    const late = account.charges.filter(charge => charge.due < day);
    if (!late.length) return null;
    const oldest = late.map(charge => charge.due).sort()[0];
    const days = adDaysBetween(oldest, day);
    const manual = collectionLog(account).find(item => item.channel !== 'Aviso en el portal');
    return {
      person, account, overdue: total(late), balance: total(account.charges), oldest, days,
      stage: days > 90 ? 3 : days > 60 ? 2 : days > 30 ? 1 : 0,
      last: collectionLog(account)[0] || null, lastManual: manual || null,
      promise: promiseStatus(account, day), blocked: Boolean(account.blocked)
    };
  }).filter(Boolean).sort((a, b) => b.days - a.days || b.overdue - a.overdue || a.person.name.localeCompare(b.person.name, 'es'));
}

export function collectionSummary(state, day = today()) {
  const list = debtorList(state, day);
  const stages = agingStages.map((label, index) => {
    const items = list.filter(item => item.stage === index);
    return {label, count: items.length, amount: items.reduce((sum, item) => sum + item.overdue, 0)};
  });
  return {
    list, stages,
    overdue: list.reduce((sum, item) => sum + item.overdue, 0),
    untouched: filterDebtors(list, 'sin-gestion', day).length,
    promises: list.filter(item => item.promise?.state === 'vigente').length,
    broken: list.filter(item => item.promise?.state === 'incumplida').length,
    blocked: list.filter(item => item.blocked).length
  };
}

const debtorFilters = {
  e1: item => item.stage === 0, e2: item => item.stage === 1, e3: item => item.stage === 2, e4: item => item.stage === 3,
  'sin-gestion': (item, day) => !item.lastManual || item.lastManual.day < shiftDay(day, -30),
  promesas: item => item.promise?.state === 'vigente',
  incumplidas: item => item.promise?.state === 'incumplida',
  suspendidos: item => item.blocked
};
export function filterDebtors(list, filter = '', day = today()) {
  const test = debtorFilters[filter];
  return test ? list.filter(item => test(item, day)) : list;
}

export function logCollection(state, memberId, values, actor, day = today()) {
  const {account} = adAccount(state, memberId);
  const channel = adText(values.channel);
  const result = adText(values.result);
  const note = adText(values.note).slice(0, 300);
  if (!collectionChannels.includes(channel)) throw new Error('Elegí el canal de contacto.');
  if (!collectionResults.includes(result)) throw new Error('Elegí el resultado de la gestión.');
  let promise = null;
  if (result === 'Promesa de pago') {
    const amount = Number(values.promiseAmount);
    if (!adIsoDay(values.promiseDate) || values.promiseDate < day || values.promiseDate > shiftDay(day, 60)) {
      throw new Error('La promesa necesita una fecha entre hoy y los próximos 60 días.');
    }
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > total(account.charges)) throw new Error('Revisá el importe prometido: no puede superar el saldo.');
    promise = {date: values.promiseDate, amount};
  }
  if (result === 'Otro' && note.length < 5) throw new Error('Contá brevemente qué pasó en la gestión.');
  adTrack(account, {day, channel, result, note, promise, by: actor});
  return collectionLog(account)[0];
}

export function sendPaymentReminders(state, ids, actor, day = today()) {
  let sent = 0, skipped = 0;
  for (const id of new Set(ids)) {
    const account = current(state, id);
    const overdue = account ? account.charges.filter(charge => charge.due < day) : [];
    if (!overdue.length || collectionLog(account).some(item => item.day === day && item.channel === 'Aviso en el portal')) {
      skipped++;
      continue;
    }
    const amount = total(overdue);
    adNotice(state, id, {id: 'recordatorio-' + day + '-' + id, title: 'Recordatorio de pago',
      detail: 'Registramos ' + currency(amount) + ' vencidos. Podés pagarlos desde Mi cuenta o en la caja del club.', route: 'cuenta'});
    adTrack(account, {day, channel: 'Aviso en el portal', result: 'Recordatorio enviado', note: currency(amount) + ' vencidos', by: actor});
    sent++;
  }
  return {sent, skipped};
}

export function suspendAccess(state, memberId, reason, actor, day = today()) {
  const {account} = adAccount(state, memberId);
  const text = adText(reason).slice(0, 200);
  if (account.blocked) throw new Error('El ingreso ya está suspendido.');
  if (text.length < 5) throw new Error('Indicá el motivo de la suspensión.');
  account.blocked = true;
  account.blockReason = text;
  adTrack(account, {day, channel: 'Administración', result: 'Ingreso suspendido', note: text, by: actor});
  adNotice(state, memberId, {id: 'suspension-' + day + '-' + memberId, title: 'Ingreso al club suspendido',
    detail: 'Comunicate con Secretaría para regularizar tu situación.', route: 'cuenta'});
}

export function restoreAccess(state, memberId, actor, day = today()) {
  const {account} = adAccount(state, memberId);
  if (!account.blocked) throw new Error('El ingreso no está suspendido.');
  account.blocked = false;
  delete account.blockReason;
  adTrack(account, {day, channel: 'Administración', result: 'Ingreso rehabilitado', by: actor});
}

/* Recargos por mora --------------------------------------------------------- */

// Valores definidos por el club (13/12/2026): 3% mensual con 15 días de gracia.
// Se cobra el porcentaje por cada mes o fracción de atraso, contado desde que terminan los días de gracia.
export const lateFeeDefaults = {rate: 3, grace: 15};
export const lateFeeSettings = state => ({...lateFeeDefaults, ...(state.settings?.lateFee || {})});
export const lateFeeLabel = rate => String(rate).replace('.', ',') + '%';
export const lateFeeMonths = (due, day, grace) => {
  const late = adDaysBetween(due, day) - grace;
  return late > 0 ? Math.ceil(late / 30) : 0;
};

export function saveLateFeeSettings(state, values) {
  const raw = String(values.rate ?? '').trim().replace(',', '.');
  const rate = Number(raw);
  const grace = Number(values.grace);
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(raw) || rate <= 0 || rate > 30) {
    throw new Error('El porcentaje tiene que ser mayor a 0 y hasta 30, con hasta dos decimales.');
  }
  if (!Number.isInteger(grace) || grace < 0 || grace > 90) throw new Error('Los días de gracia van de 0 a 90.');
  (state.settings ??= {}).lateFee = {rate, grace};
  return state.settings.lateFee;
}

function adFeeExists(account, id) {
  return account.charges.some(charge => charge.id === id) ||
    account.receipts.some(receipt => receipt.items.some(item => item.id === id)) ||
    (account.plans || []).some(plan => plan.source.some(item => item.id === id)) ||
    (account.adjustments || []).some(item => item.charge === id);
}

// Meses ya recargados de un cargo. Los recargos únicos de la 0.8.0 ('mora-' + cargo) cuentan como el primer mes.
function adFeeMonths(account, charge) {
  const months = account.lateFees?.[charge];
  if (Number.isInteger(months)) return months;
  return adFeeExists(account, 'mora-' + charge) ? 1 : 0;
}

export function previewLateFees(state, day = today()) {
  const settings = lateFeeSettings(state);
  const items = [];
  for (const person of registry(state)) {
    const account = current(state, person.id);
    const locked = chargesInPayment(account);
    for (const charge of account.charges) {
      if (charge.lateFee || charge.installment || locked.has(charge.id)) continue;
      const due = lateFeeMonths(charge.due, day, settings.grace);
      const done = adFeeMonths(account, charge.id);
      const monthly = Math.round(charge.amount * settings.rate / 100);
      if (due <= done || monthly < 1) continue;
      items.push({member: person.id, name: person.name, number: person.number, charge: charge.id, label: charge.label, base: charge.amount, due: charge.due,
        months: due - done, through: due, amount: monthly * (due - done)});
    }
  }
  items.sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name, 'es'));
  return {day, rate: settings.rate, grace: settings.grace, items, total: items.reduce((sum, item) => sum + item.amount, 0)};
}

export function applyLateFees(state, expected, actor, day = today()) {
  const preview = previewLateFees(state, day);
  if (JSON.stringify(preview) !== JSON.stringify(expected)) throw new Error('Cambiaron los saldos. Revisá la vista previa de nuevo.');
  if (!preview.items.length) throw new Error('No hay cargos vencidos para recargar.');
  for (const item of preview.items) {
    const account = current(state, item.member);
    account.charges.push({id: 'mora-' + item.charge + '-m' + item.through,
      label: 'Recargo por mora ' + lateFeeLabel(preview.rate) + ' mensual · ' + item.months + (item.months === 1 ? ' mes' : ' meses') + ' · ' + item.label,
      amount: item.amount, due: shiftDay(day, 7), lateFee: true});
    (account.lateFees ??= {})[item.charge] = item.through;
  }
  state.lateFeeRuns ??= [];
  state.lateFeeRuns.unshift({day, at: adStamp(), rate: preview.rate, grace: preview.grace, count: preview.items.length, total: preview.total, by: actor});
  state.lateFeeRuns = state.lateFeeRuns.slice(0, 36);
  return {count: preview.items.length, total: preview.total};
}

/* Ajustes de cuenta --------------------------------------------------------- */

export const adjustmentKinds = {
  cargo: 'Cargo manual (nota de débito)',
  bonificacion: 'Bonificación parcial (nota de crédito)',
  anulacion: 'Anulación de un cargo'
};

export function adjustableCharges(account) {
  const locked = chargesInPayment(account);
  return account.charges.filter(charge => !locked.has(charge.id) && !charge.installment);
}

export function adjustAccount(state, memberId, values, actor, day = today()) {
  const {account} = adAccount(state, memberId);
  const kind = String(values.kind || '');
  const reason = adText(values.reason).slice(0, 200);
  if (!Object.hasOwn(adjustmentKinds, kind)) throw new Error('Elegí el tipo de ajuste.');
  if (reason.length < 5) throw new Error('Indicá el motivo del ajuste: queda registrado en la auditoría.');
  const entry = {id: referenceId('AJ-'), at: adStamp(), day, kind, reason, by: actor};
  if (kind === 'cargo') {
    const label = adText(values.label);
    const amount = Number(values.amount);
    if (label.length < 3 || label.length > 80) throw new Error('Escribí el concepto del cargo (3 a 80 caracteres).');
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 99999999) throw new Error('Revisá el importe: pesos enteros mayores a cero.');
    if (!adIsoDay(values.due) || values.due < day || values.due > shiftDay(day, 365)) throw new Error('El vencimiento tiene que ser de hoy en adelante.');
    const charge = {id: entry.id.toLowerCase(), label, amount, due: values.due, manual: true};
    account.charges.push(charge);
    Object.assign(entry, {charge: charge.id, label, amount});
  } else {
    const charge = adjustableCharges(account).find(item => item.id === values.charge);
    if (!charge) throw new Error('Elegí un cargo pendiente que no esté en un pago en proceso.');
    const amount = kind === 'anulacion' ? charge.amount : Number(values.amount);
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > charge.amount) throw new Error('La bonificación tiene que ser mayor a cero y no superar el cargo.');
    charge.amount -= amount;
    if (!charge.amount) account.charges = account.charges.filter(item => item !== charge);
    Object.assign(entry, {charge: charge.id, label: charge.label, amount: -amount});
  }
  (account.adjustments ??= []).unshift(entry);
  return entry;
}

export function adjustmentLog(state, limit = 80) {
  return registry(state).flatMap(person => (current(state, person.id).adjustments || []).map(entry => ({...entry, person})))
    .sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

/* Certificado de libre deuda ------------------------------------------------ */

export function freeDebt(state, memberId = state.memberId, day = today()) {
  const {person, account} = adAccount(state, memberId);
  const overdue = account.charges.filter(charge => charge.due < day);
  const upcoming = account.charges.filter(charge => charge.due >= day);
  return {person, day, eligible: person.active && !overdue.length, overdue, upcoming,
    code: 'LD-' + person.number.replace(/^DEMO-/, '') + '-' + day.replaceAll('-', '')};
}

/* Débitos automáticos ------------------------------------------------------- */

export const debitRejectReasons = ['Fondos insuficientes', 'Cuenta cerrada o inexistente', 'Baja de la adhesión en el banco', 'Tarjeta vencida o inhabilitada', 'Otro motivo informado por el banco'];
export const debitBatches = state => state.debitBatches ?? [];
export const debitMembers = state => memberOverview(state).filter(person => person.active && current(state, person.id).debit);

export function previewDebitBatch(state, day = today()) {
  const limit = shiftDay(day, 10);
  const items = [];
  for (const person of registry(state)) {
    const account = current(state, person.id);
    if (!person.active || !account.debit) continue;
    const locked = chargesInPayment(account);
    const charges = account.charges.filter(charge => !locked.has(charge.id) && charge.due <= limit);
    if (!charges.length) continue;
    items.push({member: person.id, name: person.name, number: person.number, charges: charges.map(charge => charge.id), amount: total(charges)});
  }
  return {day, limit, items, total: items.reduce((sum, item) => sum + item.amount, 0)};
}

export function createDebitBatch(state, expected, actor, day = today()) {
  const preview = previewDebitBatch(state, day);
  if (JSON.stringify(preview) !== JSON.stringify(expected)) throw new Error('Cambiaron los saldos. Revisá el lote de nuevo.');
  if (!preview.items.length) throw new Error('No hay socios adheridos con cargos para debitar.');
  if (debitBatches(state).some(batch => batch.status === 'presentado')) throw new Error('Primero registrá la rendición del lote anterior.');
  state.debitBatches ??= [];
  const id = 'DA-' + String(state.debitBatches.length + 1).padStart(3, '0');
  const items = preview.items.map(item => {
    const order = startPaymentDemo(state, item.member, item.charges, {day, reference: id + '-' + item.number.replace(/^DEMO-/, '')});
    order.debit = id;
    return {...item, order: order.id, result: null};
  });
  const batch = {id, day, at: adStamp(), status: 'presentado', by: actor, items, total: preview.total};
  state.debitBatches.unshift(batch);
  return batch;
}

export function settleDebitBatch(state, batchId, rejectedIds, reason, actor, day = today()) {
  const batch = debitBatches(state).find(item => item.id === batchId);
  if (!batch || batch.status !== 'presentado') throw new Error('El lote ya tiene la rendición registrada.');
  const rejected = new Set(rejectedIds);
  if ([...rejected].some(id => !batch.items.some(item => item.member === id))) throw new Error('El rechazo no corresponde a este lote.');
  if (rejected.size && !debitRejectReasons.includes(reason)) throw new Error('Elegí el motivo del rechazo.');
  let approved = 0, amount = 0, failed = 0;
  for (const item of batch.items) {
    const account = current(state, item.member);
    const order = account && paymentOrders(account).find(entry => entry.id === item.order);
    if (!order || order.status !== 'pending') { item.result = 'sin efecto'; continue; }
    if (rejected.has(item.member)) {
      finishPaymentDemo(state, item.member, item.order, 'rejected', {day});
      Object.assign(item, {result: 'rechazado', reason});
      failed++;
      adNotice(state, item.member, {id: 'debito-' + batch.id + '-' + item.member, title: 'No pudimos debitar tu cuota',
        detail: currency(item.amount) + ' · ' + reason + '. Podés pagar desde Mi cuenta o en la caja.', route: 'cuenta'});
      adTrack(account, {day, channel: 'Débito automático', result: 'Débito rechazado', note: reason, by: actor});
    } else {
      const done = finishPaymentDemo(state, item.member, item.order, 'approved', {day, receiptReference: 'REC-' + item.order});
      const receipt = account.receipts.find(entry => entry.id === done.receiptId);
      if (receipt) receipt.debit = batch.id;
      item.result = 'cobrado';
      approved++;
      amount += item.amount;
    }
  }
  Object.assign(batch, {status: 'rendido', settled: day, settledBy: actor});
  return {approved, rejected: failed, amount};
}

export function debitBatchCsv(state, batchId) {
  const batch = debitBatches(state).find(item => item.id === batchId);
  if (!batch) throw new Error('Lote no disponible.');
  return adCsv(['Lote', 'Fecha', 'Socio', 'Nombre', 'Cargos', 'Importe ARS', 'Resultado', 'Motivo'],
    batch.items.map(item => [batch.id, batch.day, item.number, item.name, item.charges.length, item.amount, item.result || 'Pendiente de rendición', item.reason || '']));
}

/* Egresos y resultado ------------------------------------------------------- */

export const expenseCategories = ['Sueldos y honorarios', 'Servicios (luz, gas, agua, internet)', 'Mantenimiento y obras', 'Materiales deportivos',
  'Limpieza', 'Seguros', 'Impuestos y tasas', 'Eventos', 'Otros'];
export const expenseMethods = ['Transferencia', 'Efectivo', 'Cheque', 'Débito en cuenta'];
export const activeExpenses = state => (state.expenses || []).filter(item => !item.annulled);

export function saveExpense(state, values, actor, day = today()) {
  const supplier = adText(values.supplier);
  const concept = adText(values.concept);
  const voucher = adText(values.voucher).toUpperCase();
  const amount = Number(values.amount);
  if (supplier.length < 2 || supplier.length > 80) throw new Error('Escribí el proveedor (2 a 80 caracteres).');
  if (!expenseCategories.includes(values.category)) throw new Error('Elegí la categoría del gasto.');
  if (concept.length < 3 || concept.length > 120) throw new Error('Describí el concepto (3 a 120 caracteres).');
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 999999999) throw new Error('Revisá el importe: pesos enteros mayores a cero.');
  if (!adIsoDay(values.date) || values.date > day || values.date < shiftDay(day, -365)) throw new Error('La fecha tiene que ser de hoy o del último año.');
  if (!expenseMethods.includes(values.method)) throw new Error('Elegí el medio de pago.');
  if (voucher && !/^[A-Z0-9][A-Z0-9 ._/-]{0,39}$/.test(voucher)) throw new Error('Revisá el número de comprobante.');
  if (voucher && activeExpenses(state).some(item => item.voucher === voucher && normalized(item.supplier) === normalized(supplier))) {
    throw new Error('Ese comprobante ya está cargado para ese proveedor.');
  }
  state.expenses ??= [];
  const entry = {id: 'EG-' + String(state.expenses.length + 1).padStart(4, '0'), date: values.date, supplier, category: values.category, concept,
    amount, method: values.method, voucher, by: actor, at: adStamp(), annulled: null};
  state.expenses.unshift(entry);
  return entry;
}

export function annulExpense(state, id, reason, actor) {
  const entry = (state.expenses || []).find(item => item.id === id);
  const text = adText(reason).slice(0, 200);
  if (!entry || entry.annulled) throw new Error('El egreso ya fue anulado o no existe.');
  if (text.length < 5) throw new Error('Indicá el motivo de la anulación.');
  entry.annulled = {reason: text, by: actor, at: adStamp()};
  return entry;
}

export function expenseBreakdown(state, period = today().slice(0, 7)) {
  const items = activeExpenses(state).filter(item => item.date.startsWith(period));
  return expenseCategories.map(category => ({category, amount: items.filter(item => item.category === category).reduce((sum, item) => sum + item.amount, 0)}))
    .filter(item => item.amount).sort((a, b) => b.amount - a.amount);
}

// Un mes sin ningún egreso vigente se informa como "sin cargar": no es lo mismo que gastar cero.
export function monthlyResult(state, months = 6, day = today()) {
  const spent = {};
  for (const item of activeExpenses(state)) spent[item.date.slice(0, 7)] = (spent[item.date.slice(0, 7)] || 0) + item.amount;
  return monthlyCollections(state, months, day).map(({period, amount}) => ({period, income: amount, expenses: spent[period] || 0,
    result: amount - (spent[period] || 0), loaded: period in spent}));
}

/* Importación del padrón ---------------------------------------------------- */

export const importHeader = ['Nombre y apellido', 'Categoría', 'Bonificación %', 'Correo', 'Teléfono', 'Número de socio del titular'];
export const IMPORT_LIMIT = 10000;

export function importTemplate() {
  return adCsv(importHeader, [
    ['Nombre Ejemplo Uno', 'General', 0, 'uno@example.test', '11 0000-0001', ''],
    ['Nombre Ejemplo Dos', 'Juvenil', 10, '', '', 'DEMO-1042']
  ]);
}

export function parseCsvText(text) {
  const source = String(text || '').replace(/^\uFEFF/, '');
  let quoted = false, semicolons = 0, commas = 0;
  for (const letter of source) {
    if (letter === '"') quoted = !quoted;
    else if (!quoted) {
      if ((letter === '\n' || letter === '\r') && (semicolons || commas)) break;
      if (letter === ';') semicolons++;
      if (letter === ',') commas++;
    }
  }
  const separator = semicolons >= commas ? ';' : ',';
  const rows = [];
  let row = [], cell = '', closed = false, line = 1, rowLine = 1;
  quoted = false;
  for (let index = 0; index < source.length; index++) {
    const letter = source[index];
    const newline = letter === '\n' || letter === '\r';
    if (quoted) {
      if (letter === '"' && source[index + 1] === '"') { cell += '"'; index++; }
      else if (letter === '"') { quoted = false; closed = true; }
      else {
        cell += letter;
        if (newline && (letter === '\n' || source[index + 1] !== '\n')) line++;
      }
    } else if (letter === separator || newline) {
      row.push(cell);
      cell = '';
      closed = false;
      if (newline) {
        if (letter === '\r' && source[index + 1] === '\n') index++;
        rows.push(row);
        row = [];
        rowLine = ++line;
      }
    } else if (closed) {
      if (letter !== ' ' && letter !== '\t') throw new Error('Texto después de cerrar las comillas en la fila ' + rowLine + '.');
    } else if (letter === '"') {
      if (cell.trim()) throw new Error('Comillas inesperadas en la fila ' + rowLine + '.');
      cell = '';
      quoted = true;
    } else cell += letter;
  }
  if (quoted) throw new Error('Hay comillas sin cerrar en la fila ' + rowLine + '.');
  if (cell || row.length || closed) { row.push(cell); rows.push(row); }
  return rows.filter(cells => cells.some(value => value.trim()));
}

export function reviewImport(state, text) {
  if (String(text || '').length > 3e6) throw new Error('El archivo es demasiado grande para esta demostración (máximo 3 MB).');
  const rows = parseCsvText(text);
  const header = rows[0] && ['nombre', normalized(importHeader[0])].includes(normalized(rows[0][0])) &&
    normalized(rows[0][1]) === normalized(importHeader[1]);
  const data = header ? rows.slice(1) : rows;
  if (!data.length) throw new Error('El archivo no tiene filas con socios.');
  if (data.length > IMPORT_LIMIT) throw new Error('Importá de a ' + IMPORT_LIMIT.toLocaleString('es-AR') + ' filas como máximo.');
  const people = registry(state);
  const names = new Set(people.map(person => normalized(person.name)));
  const numbers = new Map(people.map(person => [person.number.toUpperCase(), person]));
  const plans = new Map(Object.keys(categories).map(plan => [normalized(plan), plan]));
  const seen = new Set();
  const lines = data.map((cells, index) => {
    const [name, plan = '', discount = '', email = '', phone = '', head = ''] = cells.map(adText);
    const errors = [];
    const line = {line: index + (header ? 2 : 1), name, plan: plans.get(normalized(plan)) || plan, discount: discount === '' ? 0 : Number(discount),
      email: email.toLowerCase(), phone, head: head.toUpperCase(), errors};
    if (!adName.test(name)) errors.push('Nombre inválido');
    else if (names.has(normalized(name))) errors.push('Ya existe un socio con ese nombre');
    else if (seen.has(normalized(name))) errors.push('Nombre repetido en el archivo');
    if (cells.slice(importHeader.length).some(adText)) errors.push('Sobran columnas en esta fila');
    if (!plans.has(normalized(plan))) errors.push('Categoría desconocida (usá ' + Object.keys(categories).join(', ') + ')');
    if (!Number.isInteger(line.discount) || line.discount < 0 || line.discount > 100) errors.push('Bonificación entre 0 y 100');
    if (email && !adEmail.test(email)) errors.push('Correo inválido');
    if (phone && !adPhone.test(phone)) errors.push('Teléfono inválido');
    if (line.head) {
      const titular = numbers.get(line.head);
      if (!titular || !titular.active || holder(state, titular.id) !== titular.id) errors.push('El titular indicado no es un titular activo');
    }
    if (!errors.length) seen.add(normalized(name));
    return line;
  });
  return {lines, valid: lines.filter(line => !line.errors.length).length, invalid: lines.filter(line => line.errors.length).length};
}

export function importMembers(state, text, actor) {
  const review = reviewImport(state, text);
  const valid = review.lines.filter(line => !line.errors.length);
  if (!valid.length) throw new Error('No hay filas válidas para importar.');
  const people = registry(state).slice();
  const numbers = new Map(people.map(person => [person.number.toUpperCase(), person.id]));
  let next = nextMemberNumber(people);
  const at = adStamp();
  for (const line of valid) {
    const id = referenceId('socio-');
    people.push({id, name: line.name, plan: line.plan, category: line.plan, number: 'DEMO-' + next++, discount: line.discount, active: true});
    state.accounts[id] = {contact: {email: line.email, phone: line.phone}, charges: [], receipts: [], enrollments: [], reservations: [], debit: false,
      read: [], saved: [], preferences: {news: true, account: true}, holder: line.head ? numbers.get(line.head) : id,
      history: [{at, who: actor, text: 'Alta por importación de padrón · ' + line.plan}]};
  }
  state.registry = people;
  state.imports ??= [];
  state.imports.unshift({at, by: actor, count: valid.length, skipped: review.invalid});
  state.imports = state.imports.slice(0, 20);
  return {count: valid.length, skipped: review.invalid, first: 'DEMO-' + (next - valid.length), last: 'DEMO-' + (next - 1)};
}

/* Reportes ------------------------------------------------------------------ */

export function collectionsCsv(state) {
  const rows = registry(state).flatMap(person => collectionLog(current(state, person.id)).map(item => [item.day, person.number, person.name, item.channel,
    item.result, item.promise ? item.promise.date : '', item.promise ? item.promise.amount : '', item.note, item.by]));
  rows.sort((a, b) => String(b[0]).localeCompare(String(a[0])));
  return adCsv(['Fecha', 'Socio', 'Nombre', 'Canal', 'Resultado', 'Promesa (fecha)', 'Promesa ARS', 'Observación', 'Registró'], rows);
}

export function expensesCsv(state) {
  return adCsv(['Egreso', 'Fecha', 'Proveedor', 'Categoría', 'Concepto', 'Importe ARS', 'Medio', 'Comprobante', 'Estado', 'Registró'],
    (state.expenses || []).map(item => [item.id, item.date, item.supplier, item.category, item.concept, item.amount, item.method, item.voucher,
      item.annulled ? 'Anulado: ' + item.annulled.reason : 'Vigente', item.by]));
}

export function adjustmentsCsv(state) {
  return adCsv(['Ajuste', 'Fecha', 'Socio', 'Nombre', 'Tipo', 'Concepto', 'Importe ARS', 'Motivo', 'Registró'],
    adjustmentLog(state, Infinity).map(item => [item.id, item.day, item.person.number, item.person.name, adjustmentKinds[item.kind], item.label, item.amount, item.reason, item.by]));
}

/* Ejemplos para la demo ----------------------------------------------------- */

export function seedAdminSamples(state, day = today()) {
  if (state.sampleAdmin) throw new Error('Los ejemplos administrativos ya están cargados.');
  let seed = 8090;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const month = day.slice(0, 7);
  const periods = [-5, -4, -3, -2, -1, 0].map(offset => {
    const date = new Date(month + '-15T12:00:00Z');
    date.setUTCMonth(date.getUTCMonth() + offset);
    return date.toISOString().slice(0, 7);
  });
  // Montos de ejemplo proporcionales a lo que recauda el padrón cargado (no son datos del club).
  const collected = monthlyCollections(state, 3, day).slice(0, 2).reduce((sum, item) => sum + item.amount, 0) / 2;
  const budget = Math.max(400000, collected * .78);
  const plan = [
    ['Sueldos y honorarios', 'Honorarios de profes (ejemplo)', 'Profes de ejemplo', .52, 'Transferencia'],
    ['Servicios (luz, gas, agua, internet)', 'Factura de energía (ejemplo)', 'Proveedor de energía de ejemplo', .12, 'Débito en cuenta'],
    ['Servicios (luz, gas, agua, internet)', 'Agua y gas (ejemplo)', 'Proveedor de servicios de ejemplo', .05, 'Débito en cuenta'],
    ['Mantenimiento y obras', 'Reparación de iluminación de canchas', 'Electricidad Ejemplo SRL', .1, 'Transferencia'],
    ['Materiales deportivos', 'Pelotas y redes', 'Deportes Ejemplo', .08, 'Transferencia'],
    ['Limpieza', 'Insumos de limpieza', 'Limpieza Ejemplo', .05, 'Efectivo'],
    ['Seguros', 'Póliza de responsabilidad civil (ejemplo)', 'Aseguradora de ejemplo', .08, 'Transferencia']
  ];
  state.expenses ??= [];
  let serial = state.expenses.length;
  for (const period of periods) {
    for (const [category, concept, supplier, share, method] of plan) {
      const date = period + '-' + String(4 + Math.floor(rand() * 20)).padStart(2, '0');
      if (date > day) continue;
      serial++;
      state.expenses.unshift({id: 'EG-' + String(serial).padStart(4, '0'), date, supplier, category, concept,
        amount: Math.round(budget * share * (.85 + rand() * .3) / 100) * 100, method, voucher: 'EJ-' + period.replace('-', '') + '-' + serial,
        by: 'Tesorería · Pablo', at: new Date(date + 'T15:00:00Z').toISOString(), annulled: null});
    }
  }
  state.expenses.sort((a, b) => b.date.localeCompare(a.date));
  // Gestiones de cobranza de ejemplo sobre los deudores más antiguos.
  const debtors = debtorList(state, day).slice(0, 6);
  debtors.forEach((item, index) => {
    const when = shiftDay(day, -(index + 2) * 3);
    const entry = index % 3 === 0
      ? {channel: 'Llamado', result: 'Promesa de pago', promise: {date: shiftDay(day, index ? -2 : 4), amount: Math.min(item.overdue, 30000)}, note: 'Paga la semana próxima.'}
      : index % 3 === 1
        ? {channel: 'WhatsApp', result: 'Sin respuesta', note: ''}
        : {channel: 'Correo', result: 'Pide plan de pago', note: 'Solicita financiar en cuotas.'};
    adTrack(item.account, {...entry, day: when, at: new Date(when + 'T14:00:00Z').toISOString(), by: 'Secretaría · Martín'});
  });
  state.sampleAdmin = {loaded: day, expenses: state.expenses.length, collections: debtors.length};
  return state.sampleAdmin;
}
