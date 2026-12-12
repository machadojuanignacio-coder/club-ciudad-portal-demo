const appVersion = document.documentElement.dataset.appVersion || '0.5.0';
document.querySelector('.brand small').textContent = 'Gestión de socios · ' + appVersion;
document.addEventListener('keydown',event=>{
  if (!event.ctrlKey || event.key.toLowerCase()!=='k' || document.querySelector('dialog[open]')) return;
  event.preventDefault();
  const focusSearch = ()=>document.querySelector('#quick-search')?.select();
  if (document.querySelector('#quick-search')) focusSearch();
  else {
    window.addEventListener('hashchange',focusSearch,{once:true});
    location.hash = '#admin';
  }
});
