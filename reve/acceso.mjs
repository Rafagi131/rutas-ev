const minuto=s=>typeof s==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)?Number(s.slice(0,2))*60+Number(s.slice(3)):s==='24:00'?1440:null;
function local(fecha,zona){const p=new Intl.DateTimeFormat('en-GB',{timeZone:zona,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(fecha));const val=t=>p.find(x=>x.type===t)?.value;return {dia:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(val('weekday'))+1,min:Number(val('hour'))*60+Number(val('minute'))};}
// charging_when_closed informa de continuar una carga; nunca autoriza entrar
// ni salir de un recinto cerrado. Se comprueba toda la estancia en hora local.
export function evaluarAcceso(d,fecha,minutos=0){
 const h=d?.opening_times;const desconocido=motivo=>({admisible:!d?.supermercado,confirmado:false,motivo});
 if(!h)return desconocido('Horario de acceso sin confirmar');
 if(!Number.isFinite(fecha)||!Number.isFinite(minutos)||minutos<0||minutos>1440)return {admisible:false,confirmado:false,motivo:'Hora o duración de la parada no válida'};
 if(h.twentyfourseven!==true&&!(h.regular_hours||[]).length&&!(h.exceptional_openings||[]).length)return desconocido('Horario sin intervalos confirmados');
 const zona=d.time_zone;if(!zona)return desconocido('Zona horaria sin confirmar');
 try{
  const fin=fecha+minutos*60000;
  for(let t=fecha;t<=fin;t=Math.min(fin,t+60000)){
   const cierres=h.exceptional_closings||[],aperturas=h.exceptional_openings||[];
   const dentro=x=>{const a=Date.parse(x.period_begin),b=Date.parse(x.period_end);if(!Number.isFinite(a)||!Number.isFinite(b)||b<=a)throw Error();return t>=a&&t<b;};
   if(cierres.some(dentro))return {admisible:false,confirmado:true,motivo:'Cierre excepcional durante la parada'};
   const l=local(t,zona),regular=h.regular_hours||[];
   const abierto=h.twentyfourseven===true||aperturas.some(dentro)||regular.some(r=>{const a=minuto(r.period_begin),b=minuto(r.period_end);return a!==null&&b!==null&&b>a&&Number(r.weekday)===l.dia&&l.min>=a&&l.min<b;});
   if(!abierto)return {admisible:false,confirmado:true,motivo:'Fuera del horario de acceso durante la parada'};
   if(t===fin)break;
  }
  return {admisible:true,confirmado:true,motivo:'Horario declarado compatible con la llegada y la estancia'};
 }catch{return desconocido('Horario o zona horaria no interpretable');}
}
export function accesoInicial(e){
 if(e.accesoPrivado||e.contrasteOSM?.conflicto)return false;
 if(e.opening_times)return true; // Validación exacta después del trazado y la carga.
 return e.acceso24h!==false&&!e.supermercado;
}
export function validarEstados(puntos,minimo){
 const ids=new Set(),emi3=new Set(),unicos=[];for(const e of puntos){if(!(e.id||e.evse_id)||e.id&&ids.has(e.id)||e.evse_id&&emi3.has(e.evse_id))continue;if(e.id)ids.add(e.id);if(e.evse_id)emi3.add(e.evse_id);unicos.push(e);}
 const compatibles=unicos.filter(e=>e.connectors?.some(c=>c.standard==='IEC_62196_T2_COMBO'&&c.power_type==='DC'&&Number(c.max_electric_power)/1000>=minimo));
 const utiles=compatibles.filter(e=>['AVAILABLE','CHARGING'].includes(e.status));const desconocidos=compatibles.filter(e=>!e.status||e.status==='UNKNOWN');
 if(utiles.length+desconocidos.length<2)return {admisible:false,confirmado:true,motivo:'No quedan dos puntos CCS2 operativos compatibles'};
 return {admisible:true,confirmado:utiles.length>=2,motivo:desconocidos.length?'Estado de algunos cargadores sin confirmar':utiles.some(e=>e.status==='CHARGING')?'Hay cargadores ocupados; espera no estimada':'Dos o más puntos operativos comunicados'};
}
