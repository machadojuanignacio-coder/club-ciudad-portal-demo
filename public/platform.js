export const isDesktop = false;

export function createStorage(key, readStored, makeDemo, browser = window) {
  let storage;
  try { storage = browser.localStorage; } catch { storage = null; }
  const state = readStored(storage) || makeDemo();
  return {
    initialState: state,
    read: () => readStored(storage),
    write: draft => {
      if (!storage) throw new Error('El navegador no permite guardar los cambios en este portal.');
      try {
        storage.setItem(key, JSON.stringify(draft));
      } catch (error) {
        if (error.name === 'QuotaExceededError') {
          throw new Error('El navegador no tiene espacio para guardar estos cambios. Probá con menos filas o liberá espacio.');
        }
        throw new Error('No se pudieron guardar los cambios en este navegador.');
      }
    },
    strictPersistence: false
  };
}

export function renderPage(page, id, state, role, defaultPage) {
  return defaultPage();
}

export function afterRender() {}
export function extraActions() { return {}; }
export function personModalExtras() { return ''; }
export function onPersonSaved() {}
export function onMemberEvent() {}
export function onDuesIssued() {}
