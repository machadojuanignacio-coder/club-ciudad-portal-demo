import { desktopPage, mountDirectory, resetDirectory } from './workspace.js';
import { extraActions as desktopExtraActions, familyField } from './operations.js';
import { assign, log } from './records.js';

export const isDesktop = true;

export function createStorage(key, readStored, makeDemo) {
  const storage = window.clubStore;
  const saved = storage.getItem(key);
  let legacy = null;
  if (saved === null) {
    try { legacy = localStorage.getItem(key); } catch { legacy = null; }
  }
  const previous = saved === null ? legacy : saved;
  const state = previous === null ? makeDemo() : readStored({getItem: () => previous});
  if (!state) {
    const message = 'La base local está dañada o tiene un formato incompatible. No se modificaron los datos. Podés exportar una copia desde Gestión → Exportar datos locales…';
    storage.reportError?.(message);
    const main = document.querySelector('#contenido');
    if (main) {
      main.innerHTML = '<section class="panel"><h1>No se pudo abrir la base local</h1><p>'+message+'</p></section>';
    }
    throw new Error(message);
  }
  if (saved === null) storage.setItem(key, JSON.stringify(state));
  return {
    initialState: state,
    read: () => readStored(storage),
    write: draft => {
      try {
        storage.setItem(key, JSON.stringify(draft));
      } catch {
        throw new Error('No se pudo guardar en la base local. Operación cancelada.');
      }
    },
    strictPersistence: true
  };
}

export function renderPage(page, id, state, role, defaultPage) {
  return desktopPage(page, id, state, role, defaultPage);
}

export function afterRender(onSelectMember) {
  mountDirectory(onSelectMember);
}

export function extraActions(get, modal, notify) {
  return desktopExtraActions(get, modal, notify);
}

export function personModalExtras(state, original) {
  return familyField(state, original);
}

export function onPersonSaved(draft, saved, original, values, actor) {
  if (!original) assign(draft, saved, values.get('family'));
  log(draft, saved.id, actor, (!original ? 'Alta' : original.active !== saved.active ? (saved.active ? 'Reactivación' : 'Baja') : 'Ficha modificada') + ' · ' + saved.plan + ' · ' + saved.discount + '%');
  draft.memberId = saved.id;
  if (!original) resetDirectory();
}

export function onMemberEvent(draft, memberId, actor, text) {
  log(draft, memberId, actor, text);
}

export function onDuesIssued(draft, dues, period, actor, formatMoney) {
  for (const {member, amount} of dues.items) {
    log(draft, member.id, actor, 'Liquidación ' + period + ' · ' + formatMoney(amount));
  }
}
