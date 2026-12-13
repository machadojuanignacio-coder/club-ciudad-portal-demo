import {current,registry,employees,permitted,today,currency,total} from './domain.js';
import {escapeHtml as e} from './ui.js';
import {holder,fitness,gate,eligible,schedule,refinance,log,capabilities,authorize} from './records.js';
const field=(label,html)=>'<label class="field">'+label+html+'</label>';
const check=(key,label,yes)=>'<label class="option"><input type="checkbox" name="'+key+'" '+(yes?'checked':'')+'>'+e(label)+'</label>';
const pick=(value,label,yes)=>'<option value="'+e(value)+'" '+(yes?'selected':'')+'>'+e(label)+'</option>';
export function familyField(s,original){
  if(original)return '';
  return field('Grupo familiar','<select required name="family">'+pick('new','Crear familia · nuevo titular',true)+registry(s).filter(p=>holder(s,p.id)===p.id&&p.active).map(p=>pick(p.id,'Sumar a '+p.name+' · '+p.number,false)).join('')+'</select>');
}
export function extraActions(get,modal,notify){
  function edit(key,id,html,save,label){
    const [s,role]=get();
    authorize(role,key);
    const p=registry(s).find(x=>x.id===id);
    const stamp=JSON.stringify(current(s,id));
    modal(capabilities[key]+' · '+p.name,html,(draft,member,v,actor)=>{
      authorize(actor,key);
      const account=current(draft,member);
      if(stamp!==JSON.stringify(account))throw Error('Cambió la cuenta. Volvé a abrir la ficha.');
      const message=save(account,v,draft,actor);
      log(draft,member,actor,message);
      return message;
    },label,id);
  }
  return {
    record(id){
      const [s]=get(), a=current(s,id);
      let photo=a.photo||'',pending=false;
      edit('record',id,'<p>Solo datos ficticios. No subas documentos ni fotos reales.</p>'+
        field('Foto de prueba · JPG o PNG','<input type="file" id="avatar" accept="image/jpeg,image/png">')+
        (photo?check('remove','Quitar foto',false):'')+
        field('Referencia de documento ficticio','<input name="doc" maxlength="24" value="'+e(a.doc||'')+'">')+
        field('Vencimiento del apto','<input type="date" name="fit" value="'+e(a.fit||'')+'">')+
        check('docs','Documentación verificada',a.docs)+check('blocked','Bloquear ingreso',a.blocked)+
        field('Agregar observación interna','<textarea name="note" maxlength="350" rows="2"></textarea>'),(b,v,d,actor)=>{
          if(pending)throw Error('Esperá que se procese la foto.');
          const doc=v.get('doc').trim().toUpperCase();
          if(doc&&registry(d).some(p=>p.id!==id&&current(d,p.id).doc===doc))throw Error('Documento ya registrado.');
          const before={fit:b.fit,docs:b.docs,blocked:b.blocked,doc:b.doc,photo:b.photo};
          Object.assign(b,{doc,fit:v.get('fit'),docs:v.has('docs'),blocked:v.has('blocked'),photo:v.has('remove')?'':photo});
          if(!b.blocked)delete b.blockReason;
          const note=v.get('note').trim();
          if(note)(b.notes??=[]).unshift({text:note,actor:employees[actor]||actor,day:today()});
          return 'Legajo · '+fitness(b)+' · '+(b.blocked?'Bloqueado':'Sin bloqueo')+(note?' · Nota agregada':'')+(before.fit!==b.fit?' · Apto actualizado':'');
        },'Guardar legajo');
      const input=document.querySelector('#avatar');
      input.onchange=async()=>{
        const file=input.files[0]; if(!file)return;
        pending=true;input.disabled=true;
        try{
          if(file.size>3000000||!['image/jpeg','image/png'].includes(file.type))throw Error();
          const img=await createImageBitmap(file),c=document.createElement('canvas'),size=Math.min(img.width,img.height);
          c.width=c.height=160;
          c.getContext('2d').drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,160,160);
          img.close();photo=c.toDataURL('image/jpeg',.82);
        }catch{input.value='';notify('Elegí un JPG o PNG válido de hasta 3 MB.');}
        finally{pending=false;input.disabled=false;}
      };
    },
    gate(id){
      const [s]=get(),p=registry(s).find(x=>x.id===id),result=gate(s,p);
      edit('gate',id,'<p>'+e(p.number)+' · '+result+'</p><p>Simulación de acceso deportivo. Sin conexión con molinetes.</p>',(a,v,d)=>{
        if(gate(d,registry(d).find(x=>x.id===id))!==result)throw Error('Revisá la habilitación.');
        const msg=result==='Habilitado'?'Ingreso registrado':'Ingreso observado · '+result;
        (a.visits??=[]).unshift({at:new Date().toISOString(),result});
        return msg;
      },result==='Habilitado'?'Registrar ingreso':'Registrar observación');
    },
    plan(id){
      const a=current(get()[0],id),source=eligible(a);
      edit('plan',id,'<p>Sin interés · '+currency(total(source))+'</p>'+source.map(c=>'<small>'+e(c.label)+' · '+currency(c.amount)+'</small><br>').join('')+
        field('Cuotas mensuales','<input name="parts" type="number" min="2" max="12" value="3" required>')+
        field('Primer vencimiento','<input type="date" name="first" min="'+today()+'" value="'+today()+'" required>')+
        '<div id="terms"></div><p>Reemplaza los cargos listados. Excluye órdenes en proceso y planes previos.</p>',
        (b,v)=>'Plan generado · '+v.get('parts')+' cuotas · '+currency(refinance(b,JSON.stringify(source),Number(v.get('parts')),v.get('first'))),'Confirmar plan');
      const form=document.querySelector('#modal-form');
      const preview=()=>{const t=form.querySelector('#terms');try{t.innerHTML=schedule(a,+form.elements.parts.value,form.elements.first.value).map(x=>'<div>'+x.due.split('-').reverse().join('/')+' · '+currency(x.amount)+'</div>').join('');}catch(err){t.textContent=err.message;}};
      form.oninput=preview;preview();
    },
    team(id){
      const [s,role]=get();authorize(role,'team');
      const selected=s.staff?.[id];
      modal('Permisos de prueba','<p>Perfiles simulados, sin contraseña.</p>'+field('Empleado ficticio','<input name="alias" required maxlength="40" value="'+e(selected?.name||'')+'">')+
        Object.entries(capabilities).map(([key,label])=>check(key,label,selected?.rights.includes(key))).join('')+check('disabled','Deshabilitar perfil',selected?.disabled),
        (d,m,v)=>{
          authorize(role,'team');
          const name=v.get('alias').trim();
          if(!/^[\p{L} .-]{2,40}$/u.test(name))throw Error('Revisá el nombre.');
          const key=selected?id:'emp-'+crypto.randomUUID();
          (d.staff??={})[key]={name,rights:Object.keys(capabilities).filter(k=>v.has(k)),disabled:v.has('disabled')};
          return 'Permisos actualizados · '+name;
        },'Guardar permisos');
    }
  };
}
