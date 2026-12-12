module.exports=async function verifyOperations(win,home){
  const result=await win.webContents.executeJavaScript(`(async()=>{
    const q=s=>document.querySelector(s);
    const click=s=>{if(!q(s)||q(s).disabled)throw Error('Falta '+s);q(s).click()};
    const tab=name=>click('[data-file-tab="'+name+'"]');
    const action=name=>click('[data-action="'+name+'"]');
    const submit=async fields=>{
      const form=q('#modal-form');
      for(const [key,value] of Object.entries(fields)){
        const field=form.elements.namedItem(key);
        if(typeof value==='boolean')field.checked=value;else field.value=value;
      }
      form.requestSubmit();
      for(let i=0;i<50&&q('dialog[open]');i++)await new Promise(r=>setTimeout(r,20));
      if(q('dialog[open]'))throw Error('Formulario: '+q('#toast').textContent);
    };
    const state=()=>JSON.parse(window.clubStore.getItem());
    tab('Cuenta');action('plan');await submit({parts:'7'});
    const charges=state().accounts.ana.charges;
    if(charges.length!==7||charges.reduce((n,c)=>n+c.amount,0)!==40500)throw Error('Plan');
    click('.office-heading [data-action="person"]');
    await submit({name:'Iris Prueba',family:'new'});
    const id=state().memberId;
    tab('Familia');
    if(q('.owner strong').textContent!=='Iris Prueba'||q('#member-file').textContent.includes('Torres'))throw Error('Familia');
    tab('Legajo');action('record');await submit({doc:'TEST-1',fit:'2099-12-01',docs:true,note:'Interna'});
    action('gate');await submit({});
    if(state().accounts[id].visits[0].result!=='Habilitado')throw Error('Acceso');
    action('team');await submit({alias:'Puerta Prueba',gate:true});
    const role=q('#staff-role');role.value=Object.keys(state().staff)[0];role.dispatchEvent(new Event('change',{bubbles:true}));
    tab('Legajo');
    if(q('[data-action="record"]')||!q('[data-action="gate"]')||q('#member-file').textContent.includes('Interna')||!q('.office-heading [data-action="person"]').disabled)throw Error('Permisos');
    const select=q('#staff-role');select.value='direccion';select.dispatchEvent(new Event('change',{bubbles:true}));
    return id;
  })()`);
  await win.loadURL(home+'#familia');
  const valid=await win.webContents.executeJavaScript("document.querySelector('main').textContent.includes('Iris Prueba')&&!document.querySelector('main').textContent.includes('Torres')");
  if(!valid||!result)throw Error('Persistencia familiar');
  await win.webContents.executeJavaScript("const pickerTest=document.querySelector('#member');pickerTest.value='ana';pickerTest.dispatchEvent(new Event('change',{bubbles:true}));");
  await new Promise(resolve=>setTimeout(resolve,250));
};