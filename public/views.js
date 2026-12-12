import {icon} from './ui.js';

export function setupViews(){
  const catalog=[
    ['Socio',['inicio','Inicio','inicio'],['familia','Mi familia','perfil'],['cuenta','Mi cuenta','cuenta'],['carnet','Mi carné','carnet'],['pagos','Pagos','debito'],['comprobantes','Comprobantes','comprobantes'],['actividades','Actividades','actividades'],['inscripciones','Inscripciones','turnos'],['turnos','Turnos','turnos'],['beneficios','Beneficios','beneficios'],['noticias','Noticias','noticias'],['perfil','Mi perfil','perfil'],['avisos','Avisos','avisos']],
    ['Administración',['admin/panel','Resumen','inicio'],['admin','Socios','perfil'],['admin/comunicados','Comunicados','comunicados'],['admin/ingreso','Control de ingreso','ingreso'],['admin/actividades','Actividades','actividades'],['admin/auditoria','Auditoría','comprobantes']],
    ['Caja',['admin/turno','Turno y arqueo','turnos'],['admin/caja','Cobrar','cuenta'],['admin/recibos','Cobros','comprobantes']],
    ['Tesorería',['tesoreria','Resumen','inicio'],['tesoreria/conciliar','Conciliación','cuenta'],['tesoreria/cuotas','Cuotas','debito'],['tesoreria/cierres','Cierres','comprobantes']],
    ['Comisión',['comision','Indicadores','inicio'],['comision/categorias','Categorías','perfil'],['comision/proyeccion','Proyección','turnos'],['comision/saldos','Saldos','cuenta'],['comision/deportes','Deportes','actividades']]
  ];
  const find=s=>document.querySelector(s);
  const root=document.documentElement, rail=find('.rail'), compact=matchMedia('(max-width:850px)');
  root.classList.add('workbench');
  rail.id='views-rail';
  const tools=document.createElement('div');
  tools.className='view-tools';
  tools.innerHTML='<select id="workspace-view" aria-label="Cambiar vista">'+catalog.map(([label],i)=>'<option value="'+i+'">'+label+'</option>').join('')+'</select><button type="button" id="toggle-view" aria-controls="views-rail"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></svg></button>';
  find('.toolbar').after(tools);
  const picker=find('#workspace-view'),toggle=find('#toggle-view');
  const panel=document.createElement('nav');
  panel.id='management';
  rail.prepend(panel);
  const backdrop=document.createElement('button');
  backdrop.type='button';backdrop.className='view-backdrop';backdrop.tabIndex=-1;backdrop.setAttribute('aria-label','Cerrar menú');
  document.body.append(backdrop);
  let wide=true;
  try{wide=localStorage.getItem('ccba-panel')!=='closed';}catch{}
  function expand(open,remember=false){
    root.classList.toggle('rail-open',open);
    rail.inert=!open;
    toggle.setAttribute('aria-expanded',String(open));
    toggle.title=open?'Plegar menú':'Desplegar menú';
    toggle.setAttribute('aria-label',toggle.title);
    if(!compact.matches&&remember){
      wide=open;
      try{localStorage.setItem('ccba-panel',open?'open':'closed');}catch{}
    }
    if(compact.matches&&open)find('#management button')?.focus();
  }
  const close=()=>{expand(false,true);toggle.focus()};
  toggle.onclick=()=>expand(rail.inert,true);
  backdrop.onclick=close;
  compact.addEventListener('change',()=>expand(!compact.matches&&wide));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&compact.matches&&!rail.inert&&!find('dialog[open]')&&!event.target?.closest?.('input,textarea,select'))close();
    if(event.key==='Tab'&&compact.matches&&!rail.inert){
      const nodes=rail.querySelectorAll('button,a');
      if(nodes.length){
        if(event.shiftKey&&document.activeElement===nodes[0]){event.preventDefault();nodes[nodes.length-1].focus();}
        else if(!event.shiftKey&&document.activeElement===nodes[nodes.length-1]){event.preventDefault();nodes[0].focus();}
      }
    }
  });
  picker.onchange=()=>{
    location.hash=catalog[Number(picker.value)][1][0];
    expand(compact.matches?false:wide);
  };
  panel.onclick=event=>{
    if(event.target.closest('button'))close();
    else if(event.target.closest('a')&&compact.matches)close();
  };
  function draw(){
    const path=location.hash.slice(1).replace(/\/$/,'')||'inicio';
    const [page,detail]=path.split('/');
    let active=path;
    if(page==='tesoreria'&&detail&&!catalog[3].slice(1).some(([key])=>key===path))active='tesoreria/cierres';
    if(page==='admin'&&detail&&!catalog[1].slice(1).concat(catalog[2].slice(1)).some(([key])=>key===path)){
      active=detail==='recibos'?'admin/recibos':'admin';
    }
    if(page==='comision'&&detail&&!catalog[4].slice(1).some(([key])=>key===path))active='comision';
    if(!['admin','tesoreria','comision'].includes(page))active=({buscar:'inicio',debito:'cuenta',contenido:'inicio'}[page]||page);
    const index=Math.max(0,catalog.findIndex(row=>row.slice(1).some(([key])=>key===active)));
    const [title,...links]=catalog[index];
    picker.value=String(index);
    root.dataset.area=String(index);
    panel.setAttribute('aria-label',title);
    panel.innerHTML='<div class="rail-heading"><span>'+title+'</span><button type="button" aria-label="Plegar menú">×</button></div>'+
      links.map(([key,label,symbol])=>'<a href="#'+key+'" '+(key===active?'aria-current="page"':'')+'>'+icon(symbol)+label+'</a>').join('')+
      '<small class="rail-caption">Modo de prueba</small>';
    find('.brand').href='#'+links[0][0];
    if(compact.matches)expand(false);
  }
  window.addEventListener('hashchange',draw);
  draw();expand(!compact.matches&&wide);
}
