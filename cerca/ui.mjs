import {coord,clasificar,crearBuscador,tiempoVisita,estadoApertura,ordenar,fichaGoogle} from './motor.mjs?v=4.7';
const $=id=>document.getElementById(id);
const nodo=(tag,texto)=>{const e=document.createElement(tag);e.textContent=texto;return e;};
// Lugares próximos y recorridos públicos; las opiniones se consultan mediante el enlace externo.
const buscar=crearBuscador(),parametros=new URLSearchParams(location.search);
let datos,origen,marcas=[],generacion=0,control,recargaMin=null;
const mapa=new maplibregl.Map({container:'mapa',attributionControl:false,style:'https://tiles.openfreemap.org/styles/bright',center:[-0.298836,39.587391],zoom:14});
mapa.addControl(new maplibregl.NavigationControl());
mapa.addControl(new maplibregl.AttributionControl({customAttribution:'Recorridos: <a href="https://valhalla.openstreetmap.de" target="_blank" rel="noopener">Valhalla / FOSSGIS</a>'}));
const marca=new maplibregl.Marker({color:'#e4ae14'}).setLngLat([-0.298836,39.587391]).addTo(mapa);
let avanceBusqueda=0;
function actualizarAvance(porcentaje,texto){
 avanceBusqueda=Math.max(avanceBusqueda,Math.min(100,Math.max(0,Math.round(Number.isFinite(porcentaje)?porcentaje:avanceBusqueda))));
 $('buscar').style.setProperty('--avance',avanceBusqueda/100);
 $('texto-buscar').textContent='Buscar cerca · '+avanceBusqueda+' %';
 $('buscar').setAttribute('aria-label','Buscar cerca: '+avanceBusqueda+' %');$('buscar').title=texto||'';
}
function reiniciarBoton(){
 avanceBusqueda=0;$('buscar').style.setProperty('--avance',0);$('buscar').classList.remove('cargando','completado');
 $('buscar').removeAttribute('aria-busy');$('buscar').removeAttribute('aria-label');$('buscar').removeAttribute('title');$('texto-buscar').textContent='Buscar cerca';
}
function limpiar(){for(const modo of ['pie','coche'])$(modo).replaceChildren();marcas.forEach(m=>m.remove());marcas=[];if(mapa.getSource('recorrido'))mapa.getSource('recorrido').setData({type:'FeatureCollection',features:[]});}
function situar(p,minutos=null){
 generacion++;control?.abort();reiniciarBoton();origen=p;recargaMin=Number.isFinite(minutos)&&minutos>0?minutos:null;
 $('soloViables').checked=false;$('soloViables').disabled=recargaMin===null;
 $('soloViables').parentElement.title=recargaMin===null?'Tiempo de recarga sin confirmar':'Al menos 15 minutos de visita tras descontar la ida y vuelta';
 marca.setLngLat(p);mapa.flyTo({center:p,zoom:15});datos=null;limpiar();$('estado').textContent='';
}
const presets=await(await fetch('estaciones.json')).json();
const pos=[+parametros.get('lon'),+parametros.get('lat')];
let seleccionado=0;
if(parametros.has('lat')&&parametros.has('lon')&&coord(pos)){
 seleccionado=presets.length;
 presets.push({nombre:parametros.get('nombre')||'Estación seleccionada',pos,recarga:+parametros.get('recarga')});
}
for(const [i,p]of presets.entries()){const o=nodo('option',p.nombre);o.value=i;$('estacion').append(o);}
$('estacion').value=seleccionado;
$('estacion').onchange=()=>{const p=presets[+$('estacion').value];situar(p.pos,p.recarga);};
if(presets[seleccionado])situar(presets[seleccionado].pos,presets[seleccionado].recarga);else{$('estacion').disabled=true;$('buscar').disabled=true;$('soloViables').disabled=true;$('estado').textContent='Abre CERCA desde una parada del viaje.';}
const enlace=(t,u)=>{const a=nodo('a',t);a.href=u;a.target='_blank';a.rel='noopener';return a;};
const metros=m=>m<1000?Math.round(m)+' m':(m/1000).toLocaleString('es-ES',{maximumFractionDigits:1,minimumFractionDigits:1})+' km';
function centrar(p,r){
 const pintarRuta=()=>{const data={type:'Feature',geometry:{type:'LineString',coordinates:r.ida.shape}};if(!mapa.getSource('recorrido'))mapa.addSource('recorrido',{type:'geojson',data});else mapa.getSource('recorrido').setData(data);if(!mapa.getLayer('recorrido'))mapa.addLayer({id:'recorrido',type:'line',source:'recorrido',paint:{'line-color':'#287fc3','line-width':4}});};
 if(mapa.isStyleLoaded())pintarRuta();else mapa.once('load',pintarRuta);
 mapa.flyTo({center:p.pos,zoom:17});$('mapa').scrollIntoView({block:'center',behavior:'smooth'});
}
function pintar(){
 if(!datos)return;limpiar();let numero=0;
 const candidatos=datos.resultados.filter(p=>$('categoria').value==='todos'||p.categoria===$('categoria').value).filter(p=>{const modo=clasificar(p);return modo==='coche'||modo==='pie'&&(!$('soloViables').checked||tiempoVisita(p.pie,recargaMin).estado==='viable');});
 const visibles=candidatos;
 for(const modo of ['pie','coche']){
  const lista=ordenar(visibles.filter(p=>clasificar(p)===modo),modo).slice(0,3);
  if(visibles.length&&!lista.length)$(modo).append(nodo('p',modo==='pie'&&$('soloViables').checked?'Sin lugares que encajen con la recarga.':'Sin lugares en esta selección.'));
  for(const p of lista){
   numero++;const r=p[modo],tarjeta=nodo('article','');tarjeta.className='tarjeta';const titulo=nodo('h3','');const identificador=nodo('button',String(numero));identificador.type='button';identificador.className='numero-ficha';identificador.setAttribute('aria-label','Ver en el mapa '+numero+': '+p.nombre);identificador.onclick=()=>centrar(p,r);titulo.append(identificador,nodo('span',p.nombre+' · '+p.tipo));tarjeta.append(titulo);
   const fila=nodo('div','');fila.className='datos-lugar';const distancia=nodo('span',metros(r.ida.metros));distancia.className='distancia';distancia.title='Distancia de ida por el recorrido calculado';
   const apertura=nodo('span',estadoApertura(p.horario));apertura.className='apertura';fila.append(distancia,apertura);tarjeta.append(fila);
   const acciones=nodo('div','');acciones.className='acciones';acciones.append(enlace('Ficha Google Maps',fichaGoogle(p)));
   const ver=nodo('a','Centrar en mapa');ver.href='#mapa';ver.onclick=e=>{e.preventDefault();centrar(p,r);};acciones.append(ver);tarjeta.append(acciones);$(modo).append(tarjeta);
   const pin=nodo('button',String(numero));pin.className='pin';pin.setAttribute('aria-label',numero+'. '+p.nombre);pin.onclick=()=>{centrar(p,r);tarjeta.scrollIntoView({block:'center',behavior:'smooth'});};
   marcas.push(new maplibregl.Marker({element:pin}).setLngLat(p.pos).addTo(mapa));
  }
 }
 $('estado').textContent=visibles.length?'':$('soloViables').checked?'Sin lugares que encajen con esta selección y el tiempo de recarga.':'Sin lugares con acceso confirmado en esta selección.';
}
$('buscar').onclick=async()=>{
 const turno=++generacion;try{control=new AbortController();reiniciarBoton();$('buscar').classList.add('cargando');$('buscar').setAttribute('aria-busy','true');$('buscar').disabled=true;actualizarAvance(0,'Iniciando búsqueda');datos=null;limpiar();$('estado').textContent='';
 const respuesta=await buscar(origen,{signal:control.signal,progreso:(texto,porcentaje)=>{if(turno===generacion)actualizarAvance(porcentaje,texto);}});
 if(turno!==generacion)return;datos=respuesta;pintar();actualizarAvance(100,'Búsqueda completada');$('buscar').classList.remove('cargando');$('buscar').classList.add('completado');
 }catch(e){if(turno===generacion){reiniciarBoton();$('estado').textContent=e.name==='TimeoutError'?'La búsqueda ha tardado demasiado. Inténtalo más tarde.':e.message;}}
 finally{$('buscar').removeAttribute('aria-busy');$('buscar').disabled=false;}
};
$('categoria').onchange=pintar;$('soloViables').onchange=pintar;

const rutaViaje=/\/cerca\/(?:index\.html)?$/.test(location.pathname)?new URL('../',location.href).href:new URL('/ruta/',location.origin).href;
$('volver').href=rutaViaje;
// CERCA se abre en la misma pestaña: el historial conserva la ruta, no otra búsqueda.
$('volver').onclick=e=>{
 e.preventDefault();
 const desdeLaApp=(()=>{try{const anterior=new URL(document.referrer),ruta=new URL(rutaViaje);return anterior.origin===ruta.origin&&anterior.pathname===ruta.pathname;}catch{return false;}})();
 if(desdeLaApp&&history.length>1){history.back();return;}
 // Safari puede descartar la página: el planificador recupera su copia de esta pestaña.
 location.replace(rutaViaje);
};
