export const isDesktop = false;

export function createStorage(key, readStored, makeDemo) {
  let storage;
  try { storage = window.localStorage; } catch { storage = null; }
  const state = readStored(storage) || makeDemo();
  return {
    initialState: state,
    read: () => readStored(storage),
    write: draft => {
      try {
        storage?.setItem(key, JSON.stringify(draft));
      } catch {
        storage = null;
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
