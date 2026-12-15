import {cotizarEstacion,compararCostes} from './coste.mjs';
import {evaluarAcceso,accesoInicial,validarEstados} from './acceso.mjs';
const BASE=new URL('./',import.meta.url),cache=new Map(),evitadas=new Set(),recientes=new Map();let todasTarifas;
const obtenerJSON=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Datos REVE no disponibles');return r.json();};
const idDe=p=>String(p.idREVE||p.id||'').replace(/^reve:/,'');
const nodo=(tag,txt,clase='ayuda')=>{const e=document.createElement(tag);e.textContent=txt;e.className=clase;return e;};
const euros=n=>n.toLocaleString('es-ES',{style:'currency',currency:'EUR'});
let datosPrueba,consultasPrueba=0;const intentadas=new Map(),partesPrueba=new Map(),BASE_PRUEBA=new URL('./datos/',BASE);
async function datosSincronizados(){if(!datosPrueba)datosPrueba=obtenerJSON(new URL('actual.json',BASE_PRUEBA)).then(d=>{if(d.version!==2||!Array.isArray(d.archivos)||d.archivos.length!==4||d.archivos.some(a=>!/^\d+\/catalogo-[0-3]\.json$/.test(a))||!/^\d+\/detalle-$/.test(d.detalles)||!Number.isFinite(Date.parse(d.fecha)))throw Error('Sincronización REVE no válida');return d;}).catch(e=>{datosPrueba=null;throw e;});return datosPrueba;}
async function catalogo(){const d=await datosSincronizados();if(Date.now()-Date.parse(d.fecha)>86400000)throw Error('La sincronización REVE lleva más de 24 h sin completarse');const partes=await Promise.all(d.archivos.map(a=>{if(!partesPrueba.has(a))partesPrueba.set(a,obtenerJSON(new URL(a,BASE_PRUEBA)).catch(e=>{partesPrueba.delete(a);throw e;}));return partesPrueba.get(a);}));const estaciones=partes.flat();if(estaciones.length!==d.revision.estaciones)throw Error('Catálogo REVE incompleto');return estaciones;}
async function consultarEstado(d){if(globalThis.ReveServicio===false)throw Error('Estado en directo no disponible');const r=await fetch('/api/reve/estacion?id='+encodeURIComponent(d.id),{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('No se pudo confirmar el estado reciente');const datos=await r.json();if(datos.id!==d.id||!Array.isArray(datos.puntos))throw Error('Identidad REVE no coincidente');recientes.set(d.id,{consulta:Date.parse(datos.consulta)||Number(datos.consulta)||Date.now(),datos,detalle:d});return datos;}
async function validarOpcion(o,salida,extra=5,minVia=0,potenciaMinima=50,limiteVehiculo=128){let demora=0;for(const p of o.plan.paradas){
 const d=await detalle(p);if(!d){p.revisionREVE='Estación sin detalle REVE: acceso y estado sin confirmar';demora+=p.minutos+extra;continue;}
 const conduccion=o.r.modoTiempo==='media'?p.km/o.r.mediaPrevista*60:(p.minOSRM??p.km/o.r.mediaPrevista*60);
 const llegada=salida+(conduccion+demora+o.vias.filter(v=>v.km<p.km).length*minVia)*60000;
 let actual=recientes.get(d.id);if(!actual||Date.now()-actual.consulta>12*60000){
  if(!intentadas.has(d.id)&&consultasPrueba<10){consultasPrueba++;intentadas.set(d.id,consultarEstado(d).catch(()=>null));}
  await intentadas.get(d.id);actual=recientes.get(d.id);
 }
 const reciente=actual&&Date.now()-actual.consulta<=12*60000?actual:null;
 const acceso=evaluarAcceso({...d,...reciente?.datos.lugar,...(reciente?.datos.lugar?{opening_times:reciente.datos.lugar.opening_times,time_zone:reciente.datos.lugar.time_zone}:{}),supermercado:p.supermercado},llegada,p.minutos+extra);
 if(!acceso.admisible)return {ok:false,idExcluida:p.idREVE||p.id,motivo:p.nombre+': '+acceso.motivo};
 const coordenadas=reciente?.datos.lugar?.coordinates;
 if(coordenadas&&Math.hypot((Number(coordenadas.longitude)-p.pos[0])*Math.cos(p.pos[1]*Math.PI/180),Number(coordenadas.latitude)-p.pos[1])*111195>100)return {ok:false,idExcluida:p.idREVE||p.id,motivo:p.nombre+': las coordenadas actuales difieren del emplazamiento planificado; revisar antes de navegar'};
 const puntosActuales=reciente?.datos.lugar?.evses||d.puntos;
 const estados=reciente?validarEstados(puntosActuales.map(e=>({...e,status:reciente.datos.puntos.find(x=>x.id===e.id)?.status||'UNKNOWN'})),Math.max(potenciaMinima,Math.min(p.kw,limiteVehiculo))):{admisible:true,confirmado:false,motivo:'Estado reciente sin confirmar'};
 if(!estados.admisible)return {ok:false,idExcluida:p.idREVE||p.id,motivo:p.nombre+': '+estados.motivo};
 p.estadoRecienteREVE=reciente?.consulta||null;p.confirmacionREVE=acceso.confirmado&&estados.confirmado;p.revisionREVE=acceso.motivo+' · '+estados.motivo;p.fechaLlegadaREVE=llegada;p.detalleREVE=d;demora+=p.minutos+extra;
 }return {ok:true};}
function iniciarPrueba(){consultasPrueba=0;intentadas.clear();datosPrueba=null;}
async function detalle(p){const id=idDe(p);if(!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id))return null;
 if(globalThis.RevePrueba){const d=await datosSincronizados(),archivo=d.detalles+id[0]+'.json';if(!partesPrueba.has(archivo))partesPrueba.set(archivo,obtenerJSON(new URL(archivo,BASE_PRUEBA)).catch(e=>{partesPrueba.delete(archivo);throw e;}));return (await partesPrueba.get(archivo))[id]||null;}
 const pref=id[0].toLowerCase();if(!cache.has(pref))cache.set(pref,obtenerJSON(new URL('estaciones-'+pref+'.json',BASE)).catch(e=>{cache.delete(pref);throw e;}));
 if(!todasTarifas)todasTarifas=obtenerJSON(new URL('tarifas.json',BASE)).catch(e=>{todasTarifas=null;throw e;});
 const [lugares,tarifas]=await Promise.all([cache.get(pref),todasTarifas]);const l=lugares[id];if(!l||l.id!==id)return null;
 return {...l,fechaTarifas:tarifas.fecha,puntos:l.puntos.map(e=>({...e,connectors:e.connectors.map(c=>({...c,tariffs:(c.tarifas||[]).map(id=>tarifas.tarifas[id]).filter(Boolean)}))}))};}
function tarifaTexto(t){const partes=[];if(t.end_date_time&&Date.parse(t.end_date_time)<Date.now())partes.push('TARIFA CADUCADA · No se utiliza para comparar costes');else if(t.start_date_time&&Date.parse(t.start_date_time)>Date.now())partes.push('TARIFA FUTURA · Todavía no vigente');for(const e of t.elements||[]){for(const c of e.price_components||[]){const moneda=t.currency==='EUR'?'€':t.currency||'moneda sin confirmar';const etiquetas={ENERGY:moneda+'/kWh',TIME:moneda+'/h de carga',FLAT:moneda+' por sesión',PARKING_TIME:moneda+'/h de aparcamiento',CONGESTION_TIME:moneda+'/h de congestión'};const precio=c.price===null||c.price===''?NaN:Number(c.price),iva=c.vat===undefined?0:c.vat===null||c.vat===''?NaN:Number(c.vat);partes.push(Number.isFinite(precio)&&Number.isFinite(iva)?`${(precio*(1+iva/100)).toLocaleString('es-ES',{maximumFractionDigits:4})} ${etiquetas[c.type]||c.type} (IVA aplicado según REVE)`: 'Precio o IVA sin confirmar');if(c.step_size)partes.push('Bloque de facturación: '+c.step_size+(c.type==='ENERGY'?' Wh':['TIME','PARKING_TIME','CONGESTION_TIME'].includes(c.type)?' segundos':''));}if(e.restrictions&&Object.keys(e.restrictions).length){const nombres={start_time:'Desde la hora',end_time:'Hasta la hora',start_date:'Desde el día',end_date:'Hasta el día',min_kwh:'Mínimo kWh',max_kwh:'Máximo kWh',min_duration:'Mínimo segundos',max_duration:'Máximo segundos',day_of_week:'Días',reservation:'Reserva',min_power:'Potencia mínima',max_power:'Potencia máxima',min_current:'Corriente mínima',max_current:'Corriente máxima',min_vehicle_soc:'Batería mínima (%)',max_vehicle_soc:'Batería máxima (%)',min_congestion_threshold:'Ocupación mínima (%)',max_congestion_threshold:'Ocupación máxima (%)'};partes.push('Condiciones: '+Object.entries(e.restrictions).map(([k,v])=>(nombres[k]||'Condición '+k)+': '+(Array.isArray(v)?v.join(', '):v)).join(' · '));}}
 if(t.start_date_time||t.end_date_time)partes.push('Vigencia: '+(t.start_date_time||'sin inicio indicado')+' — '+(t.end_date_time||'sin fin indicado'));return partes.join(' · ');}
const pagos={CREDIT_CARD_PAYABLE:'Tarjeta de crédito',DEBIT_CARD_PAYABLE:'Tarjeta de débito',CONTACTLESS_CARD_SUPPORT:'Contactless',RFID_READER:'Tarjeta RFID de proveedor compatible',CHIP_CARD_SUPPORT:'Tarjeta con chip',PED_TERMINAL:'Terminal de pago'};
const estados={AVAILABLE:'Disponible',CHARGING:'Ocupado · cargando',RESERVED:'Reservado',OUTOFORDER:'Averiado',INOPERATIVE:'Fuera de servicio',BLOCKED:'Bloqueado',PLANNED:'Planificado',REMOVED:'Retirado',UNKNOWN:'Sin confirmar'};
async function prepararOpciones(opciones,salida,potenciaMinima,limiteVehiculo=128,extraParada=5,minVia=0){
 await Promise.all(opciones.map(async o=>{let extra=0,total=0,completa=true;for(const p of o.plan.paradas){try{p.detalleREVE=await detalle(p);const reciente=recientes.get(idDe(p));if(globalThis.RevePrueba&&p.detalleREVE&&reciente&&Date.now()-reciente.consulta<12*60000)p.detalleREVE={...p.detalleREVE,puntos:p.detalleREVE.puntos.map(e=>({...e,operativa:['AVAILABLE','CHARGING'].includes(reciente.datos.puntos.find(x=>x.id===e.id)?.status)}))};const conduccion=o.r.modoTiempo==="media" ? p.km/o.r.mediaPrevista*60 : (p.minOSRM ?? p.km/o.r.mediaPrevista*60 ?? 0);const fecha=salida+(conduccion+extra+o.vias.filter(v=>v.km<p.km).length*minVia)*60000;extra+=p.minutos+extraParada;
 p.costeREVE=p.detalleREVE && Date.now()-Date.parse(p.detalleREVE.fechaTarifas)>86400000 ? {completa:false,motivo:"Copia de tarifas de más de 24 h: actualizar antes de comparar"} : cotizarEstacion(p.detalleREVE,{kwh:p.kwh,minutos:p.minutos,fecha,potenciaMinima:Math.max(potenciaMinima,Math.min(p.kw,limiteVehiculo))});if(p.costeREVE.completa)total+=p.costeREVE.min;else completa=false;}catch{p.costeREVE={completa:false,motivo:'No se pudieron consultar las tarifas'};completa=false;}}o.costeRecargas={completa,total:Math.round(total*100)/100};}));
 return compararCostes(opciones);
}
function resumenEstados(datos){
 const cuenta=new Map(),vistos=new Set();for(const e of datos?.puntos||[]){const id=e.evse_id||e.id;if(!id||vistos.has(id))continue;vistos.add(id);const estado=estados[e.status]?e.status:'UNKNOWN';cuenta.set(estado,(cuenta.get(estado)||0)+1);}
 const etiquetas={AVAILABLE:['libre','libres'],CHARGING:['ocupado','ocupados'],RESERVED:['reservado','reservados'],OUTOFORDER:['averiado','averiados'],INOPERATIVE:['fuera de servicio','fuera de servicio'],BLOCKED:['bloqueado','bloqueados'],PLANNED:['previsto','previstos'],REMOVED:['retirado','retirados'],UNKNOWN:['sin confirmar','sin confirmar']};
 return [...cuenta].map(([e,n])=>n+' '+etiquetas[e][n===1?0:1]).join(' · ')||'Estado sin confirmar';
}
function ficha(p){
 if(!String(p.idREVE||p.id||'').startsWith('reve:'))return null;
 const caja=document.createElement('details');caja.className='detalle-resultados informacion-reve';
 const titulo=nodo('summary','REVE · Estado sin confirmar','');caja.append(titulo);const contenido=document.createElement('div');contenido.className='reve-compacto';caja.append(contenido);
 const d=p.detalleREVE;if(!d){contenido.append(nodo('p','Sin datos REVE.'));return caja;}
 const detalles=document.createElement('details');detalles.className='detalle-resultados';detalles.append(nodo('summary','Detalles de acceso y cargadores',''));
 const potencias=[...new Set(d.puntos.flatMap(e=>(e.connectors||[]).filter(c=>c.standard==='IEC_62196_T2_COMBO'&&c.power_type==='DC').map(c=>Number(c.max_electric_power)/1000)).filter(k=>k>0))].sort((a,b)=>a-b);
 const horario=d.opening_times?.twentyfourseven?'24 h':d.opening_times?.regular_hours?.length?'Horario limitado':'Horario sin confirmar';
 contenido.append(nodo('p',`CCS2 · ${potencias.length?(potencias.length>1?potencias[0]+'–'+potencias.at(-1):potencias[0])+' kW':'Potencia sin confirmar'} · ${horario}`));
 const capacidades=new Set(d.puntos.flatMap(e=>e.capabilities||[]));const pago=[];
 if(['CREDIT_CARD_PAYABLE','DEBIT_CARD_PAYABLE','CHIP_CARD_SUPPORT','PED_TERMINAL'].some(c=>capacidades.has(c)))pago.push('tarjeta');if(capacidades.has('CONTACTLESS_CARD_SUPPORT'))pago.push('contactless');if(capacidades.has('RFID_READER'))pago.push('RFID');
 contenido.append(nodo('p','Pago: '+(pago.length?pago.join(' / ')+' · según cargador':'sin confirmar')));
 const tarifas=[...new Map(d.puntos.flatMap(e=>(e.connectors||[]).filter(c=>c.standard==='IEC_62196_T2_COMBO').flatMap(c=>c.tariffs||[])).map(t=>[JSON.stringify(t),t])).values()];
 const caducadas=tarifas.length&&tarifas.every(t=>t.end_date_time&&Date.parse(t.end_date_time)<Date.now());
 contenido.append(nodo('p',p.costeREVE?.completa?'Recarga estimada: '+euros(p.costeREVE.min)+' · sin pérdidas':caducadas?'Precio sin confirmar · tarifas caducadas':'Precio sin confirmar'));
 const estadoDiv=document.createElement('div'),estadosTecnicos=[];contenido.append(estadoDiv);
 const mostrar=registro=>{const vigente=registro&&Date.now()-registro.consulta<=12*60000;titulo.textContent='REVE · '+(vigente?resumenEstados(registro.datos):'Estado sin confirmar');estadoDiv.replaceChildren(nodo('p',vigente?'Consulta '+new Date(registro.consulta).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'})+' · caché máx. 12 min.':globalThis.ReveServicio===false?'Estado en directo no disponible.':'Disponibilidad sin confirmar.'));if(vigente&&evitada(p))estadoDiv.append(nodo('p','Menos de dos puntos operativos confirmados.'));for(const {e,elemento} of estadosTecnicos){const estado=vigente?registro.datos.puntos.find(x=>x.id===e.id):null;elemento.textContent=estado?(estados[estado.status]||'Sin confirmar')+(estado.actualizado?' · '+new Date(estado.actualizado).toLocaleString('es-ES'):''):'Estado sin confirmar';}};
 mostrar(recientes.get(d.id));
 const acciones=document.createElement('div');acciones.className='acciones-estacion';const boton=nodo('button','Actualizar','mini'),evitar=nodo('button','Buscar otra estación','mini');boton.type=evitar.type='button';if(globalThis.ReveServicio===false){boton.disabled=true;boton.title='Estado en directo no disponible';}acciones.append(boton,evitar);contenido.append(acciones);
 const cargar=async()=>{boton.disabled=true;try{await consultarEstado(d);mostrar(recientes.get(d.id));}catch{titulo.textContent='REVE · Estado sin confirmar';estadoDiv.replaceChildren(nodo('p','No se pudo actualizar el estado.'));}finally{boton.disabled=false;}};
 boton.onclick=cargar;evitar.onclick=()=>{evitadas.add(idDe(p));document.getElementById('calc').click();};
 // Datos extensos solo bajo petición, sin repetir tarifas en cada cargador.
 const fecha=x=>new Date(x).toLocaleString('es-ES');detalles.append(nodo('p','Catálogo: '+fecha(d.fechaEstatica)+' · Tarifas: '+fecha(d.fechaTarifas)));
 if(d.actualizadoProveedor)detalles.append(nodo('p','Cambio del proveedor: '+fecha(d.actualizadoProveedor)));
 const dias=['','L','M','X','J','V','S','D'];if(d.opening_times?.regular_hours?.length&&!d.opening_times.twentyfourseven)detalles.append(nodo('p',(d.opening_times.regular_hours||[]).map(h=>(dias[h.weekday]||'?')+' '+h.period_begin+'–'+h.period_end).join(' · ')+(d.time_zone?' ('+d.time_zone+')':'')));
 for(const h of d.opening_times?.exceptional_closings||[])detalles.append(nodo('p','Cierre: '+fecha(h.period_begin)+' — '+fecha(h.period_end)));
 if(typeof d.charging_when_closed==='boolean'&&!d.opening_times?.twentyfourseven)detalles.append(nodo('p',d.charging_when_closed?'Permite continuar la carga al cerrar; entrada y salida sin confirmar.':'No permite cargar con el recinto cerrado.'));
 for(const i of d.directions||[])if(i.text)detalles.append(nodo('p','Acceso: '+i.text));
 detalles.append(nodo('p','RFID puede requerir contrato. Comprueba condiciones y acceso.'));
 const lista=document.createElement('div');
 for(const e of d.puntos){const punto=document.createElement('details');punto.className='detalle-resultados';const con=(e.connectors||[]).filter(c=>c.standard==='IEC_62196_T2_COMBO');punto.append(nodo('summary',(e.physical_reference||e.evse_id||e.id)+' · CCS2 '+con.map(c=>c.max_electric_power/1000+' kW').join(' / '),''));
 if(e.floor_level!==undefined&&e.floor_level!==null)punto.append(nodo('p','Planta '+e.floor_level));if(e.coordinates)punto.append(nodo('p',e.coordinates.latitude+', '+e.coordinates.longitude));for(const i of e.directions||[])if(i.text)punto.append(nodo('p',i.text));
 const elemento=nodo('p','Estado sin confirmar');punto.append(elemento);estadosTecnicos.push({e,elemento});
 const metodos=[...new Set((e.capabilities||[]).filter(c=>pagos[c]).map(c=>pagos[c]))];if(metodos.length)punto.append(nodo('p','Pago: '+metodos.join(' · ')));
 if(/^(si|sí|1|true|no|0|false)$/i.test(String(e.accessibility)))punto.append(nodo('p','Accesibilidad: '+(/^(si|sí|1|true)$/i.test(String(e.accessibility))?'sí':'no')));
 lista.append(punto);}
 detalles.append(lista);if(tarifas.length){const precios=document.createElement('details');precios.className='detalle-resultados';precios.append(nodo('summary','Tarifas y condiciones',''));for(const t of tarifas)precios.append(nodo('p',tarifaTexto(t)));detalles.append(precios);}
 contenido.append(detalles);mostrar(recientes.get(d.id));let abierto=false;caja.addEventListener('toggle',()=>{if(caja.open&&!abierto){abierto=true;const r=recientes.get(d.id);if(globalThis.ReveServicio!==false&&(!r||Date.now()-r.consulta>12*60000))cargar();}});return caja;
}
function resumenCoste(o){return o.costeRecargas?.completa?`Recargas estimadas: ${euros(o.costeRecargas.total)}`:'Coste de recargas sin confirmar';}
function evitada(p){
 const id=idDe(p);if(evitadas.has(id))return true;
 const r=recientes.get(id);if(!r||Date.now()-r.consulta>12*60000)return false;
 const compatibles=r.detalle.puntos.filter(e=>e.connectors.some(c=>c.standard==='IEC_62196_T2_COMBO'&&c.power_type==='DC'&&c.max_electric_power/1000>=Math.min(p.kw,128)));
 const estados=compatibles.map(e=>r.datos.puntos.find(p=>p.id===e.id)?.status||'UNKNOWN');
 // Lo desconocido no acredita disponibilidad ni provoca un descarte definitivo.
 return estados.length>0 && !estados.includes('UNKNOWN') && estados.filter(s=>['AVAILABLE','CHARGING'].includes(s)).length<2;
}
window.ReveInfo={prepararOpciones,ficha,resumenCoste,evitada,euros,catalogo,validarOpcion,accesoInicial,iniciarPrueba};
