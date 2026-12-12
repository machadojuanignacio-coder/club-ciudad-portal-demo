const token=location.hash.slice(1);
history.replaceState(null,'','/');
const main=document.querySelector('main');
const money=new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:0});
const day=x=>x.split('-').reverse().join('/');
function add(parent,tag,value){
  const el=document.createElement(tag);el.textContent=value;parent.append(el);return el;
}
async function load(){
  try{
    const response=await fetch('/data',{headers:{Authorization:'Bearer '+token}});
    if(!response.ok)throw Error();
    const people=await response.json();
    main.replaceChildren();
    let total=0;
    for(const p of people){
      const card=add(main,'section','');
      add(card,'h2',p.name);
      add(card,'p',p.number+' · '+(p.holder?'Titular':'Integrante')+(p.active?'':' · Baja'));
      const sum=p.charges.reduce((n,x)=>n+x.amount,0);total+=sum;
      add(card,'h3','Saldo pendiente · '+money.format(sum));
      for(const c of p.charges){
        const row=add(card,'article','');add(add(row,'div',c.label),'small','Vence '+day(c.due));add(row,'strong',money.format(c.amount));
      }
      if(p.receipts.length)add(card,'h3','Últimos recibos');
      for(const r of p.receipts){
        const row=add(card,'article','');add(add(row,'div',r.id),'small',day(r.date));add(row,'strong',money.format(r.amount));
      }
    }
    document.querySelector('h1').textContent='Mi familia · '+money.format(total);
  }catch{
    document.querySelector('h1').textContent='Mi familia';
    main.textContent='Vista cerrada. Volvé a abrirla desde la ficha en Windows.';
    clearInterval(timer);
  }
}
const timer=setInterval(load,10000);
document.querySelector('button').onclick=load;load();