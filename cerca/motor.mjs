export const coord=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
// Solo se interpretan declaraciones inequívocas sin depender de hora o zona horaria.
// Un horario semanal requiere un evaluador completo y no se convierte en estado en directo.
export function estadoApertura(horario){
 const valor=typeof horario==='string'?horario.trim().toLowerCase():'';
 if(valor==='24/7')return 'Abierto según horario';
 if(valor==='off'||valor==='closed')return 'Cerrado según horario';
 return 'Horario sin confirmar';
}
export function tiempoVisita(ruta,recargaMin,modo='pie'){
 if(modo!=='pie')return {estado:'informativo',texto:'Para antes o después de cargar; el coche permanece en el cargador.'};
 if(!ruta?.ida||!ruta?.vuelta)return {estado:'sin-datos',texto:'Recorrido a pie sin confirmar.'};
 if(!Number.isFinite(recargaMin)||recargaMin<=0)return {estado:'sin-tiempo',texto:'Indica los minutos de recarga para valorar la visita.'};
 const trayecto=Math.ceil((ruta.ida.segundos+ruta.vuelta.segundos)/60),disponible=Math.floor(recargaMin-trayecto);
 return {estado:disponible>=15?'viable':'insuficiente',trayecto,disponible,texto:disponible>=15?`Quedan unos ${disponible} min para la visita durante la recarga.`:`No encaja durante la recarga: ${Math.max(0,disponible)} min para la visita; mínimo 15 min.`};
}
const webSegura=valor=>{try{const u=new URL(valor);return ['http:','https:'].includes(u.protocol)?u.href:null;}catch{return null;}};
const texto=valor=>typeof valor==='string'?valor.trim():'';
export function informacionBasica(tags){return {cocina:tags.cuisine||null,web:webSegura(tags['contact:website']||tags.website),telefono:tags['contact:phone']||tags.phone||null,direccion:texto(tags['addr:full'])||[texto(tags['addr:street'])||texto(tags['addr:place']),texto(tags['addr:housenumber'])].filter(Boolean).join(' '),localidad:texto(tags['addr:city'])||texto(tags['addr:town'])||texto(tags['addr:village']),codigoPostal:texto(tags['addr:postcode'])};}
export function contextoAdministrativo(datos){
 const areas=(datos.elements||[]).filter(e=>e.type==='area'&&e.tags?.boundary==='administrative');
 const nombre=nivel=>texto(areas.find(e=>e.tags.admin_level===nivel)?.tags.name);
 return {localidad:nombre('8')||nombre('7'),region:nombre('6')||nombre('4'),pais:nombre('2')};
}
export function fichaGoogle(p){
 if(!coord(p.pos)||!texto(p.nombre))throw Error('Lugar sin identificación válida');
 // Google interpreta nombre + coordenadas como búsqueda genérica; usar nombre y dirección.
 const contexto=[p.direccion,[p.codigoPostal,p.localidad].filter(Boolean).join(' '),p.region,p.pais].map(texto).filter(Boolean);
 const query=contexto.length?[p.nombre,...new Set(contexto)].join(', '):p.pos[1]+','+p.pos[0];
 const params=new URLSearchParams({api:'1',query});
 if(typeof p.googlePlaceId==='string'&&/^[A-Za-z0-9_-]+$/.test(p.googlePlaceId))params.set('query_place_id',p.googlePlaceId);
 return 'https://www.google.com/maps/search/?'+params;
}

export function distancia(a,b){const r=x=>x*Math.PI/180,dlat=r(b[1]-a[1]),dlon=r(b[0]-a[0]);return 6371000*2*Math.asin(Math.min(1,Math.sqrt(Math.sin(dlat/2)**2+Math.cos(r(a[1]))*Math.cos(r(b[1]))*Math.sin(dlon/2)**2)));}
export function seleccionarCandidatos(candidatos){
 const cerca=candidatos.slice(0,4), entorno=candidatos.filter(p=>p.aire>=1200&&!cerca.includes(p));
 const intereses=entorno.filter(p=>p.categoria==='interes').slice(0,2), comida=entorno.filter(p=>p.categoria==='comer').slice(0,2);
 return [...cerca,...intereses,...comida,...entorno].filter((p,i,a)=>a.findIndex(x=>x.id===p.id)===i).slice(0,8);
}
export function nombreIdentificable(tags){
 const normalizar=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ');
 const genericos=new Set(['bar','pub','restaurante','restaurant','cafe','cafeteria','parque','park','museo','museum','mirador','viewpoint','arte publico','artwork','memorial','monumento','monument','castillo','castle','ruinas','ruins','cueva','cave entrance','cumbre','peak','lugar de interes','attraction','comida rapida','fast food','area de picnic','picnic site','sin nombre','unnamed','no name','bar restaurante']);
 for(const nombre of [tags.name,tags.brand])if(typeof nombre==='string'&&nombre.trim()&&!genericos.has(normalizar(nombre)))return nombre.trim();
 return null;
}
// Solo recibe valoraciones contrastadas por un proveedor; nunca usa etiquetas OSM "rating".
export function seleccionarValorados(lista){
 return lista.filter(p=>{const v=p.valoracion;return nombreIdentificable({name:p.nombre})&&v?.verificada===true&&Number.isFinite(v.puntuacion)&&v.puntuacion>=0&&v.puntuacion<=5&&Number.isInteger(v.opiniones)&&v.opiniones>0&&typeof v.fuente==='string'&&v.fuente.trim()&&webSegura(v.url)&&Number.isFinite(Date.parse(v.fecha));})
  .sort((a,b)=>b.valoracion.puntuacion-a.valoracion.puntuacion||b.valoracion.opiniones-a.valoracion.opiniones||a.aire-b.aire).slice(0,3);
}
export function lugaresOSM(datos,centro,radio=3000){
 if(!coord(centro)||!Array.isArray(datos.elements))throw Error('Datos de lugares no válidos');
 const tipos={restaurant:'Restaurante',cafe:'Cafetería',bar:'Bar',pub:'Pub',fast_food:'Comida rápida',museum:'Museo',attraction:'Lugar de interés',viewpoint:'Mirador',park:'Parque',artwork:'Arte público',picnic_site:'Área de pícnic',castle:'Castillo',ruins:'Ruinas',monument:'Monumento',memorial:'Memorial',archaeological_site:'Yacimiento arqueológico',manor:'Casa histórica',fort:'Fortificación',city_gate:'Puerta histórica',wayside_shrine:'Santuario',peak:'Cumbre',cave_entrance:'Cueva'};const lista=[],contexto=contextoAdministrativo(datos);
 for(const e of datos.elements){const t=e.tags||{},pos=[Number(e.lon??e.center?.lon),Number(e.lat??e.center?.lat)],tipo=tipos[t.amenity]||tipos[t.tourism]||tipos[t.leisure]||tipos[t.historic]||tipos[t.natural];if(!tipo||!coord(pos)||['private','no'].includes(t.access)||t.disused==='yes'||t.abandoned==='yes'||t['disused:amenity'])continue;const metros=distancia(centro,pos);if(metros>radio)continue;const nombre=nombreIdentificable(t);if(!nombre)continue;if(lista.some(p=>p.nombre.toLowerCase()===nombre.toLowerCase()&&distancia(p.pos,pos)<50))continue;const info=informacionBasica(t);lista.push({id:e.type+'/'+e.id,nombre,tipo,categoria:tipos[t.amenity]?'comer':'interes',pos,aire:metros,horario:t.opening_hours||null,acceso:t.access||null,...contexto,...info,localidad:info.localidad||contexto.localidad});}
 return lista.sort((a,b)=>a.aire-b.aire);
}
export function decodificar(s){if(typeof s!=='string')throw Error('Trazado no válido');let i=0,lat=0,lon=0,out=[];while(i<s.length){const leer=()=>{let b,v=0,k=0;do{if(i>=s.length||k>30)throw Error('Trazado incompleto');b=s.charCodeAt(i++)-63;v|=(b&31)<<k;k+=5;}while(b>=32);return v&1?~(v>>1):v>>1;};lat+=leer();lon+=leer();out.push([lon/1e6,lat/1e6]);}return out;}
export function interpretarRuta(d,origen,destino){
 const trip=d?.trip;if(trip?.status!==0||trip.units!=='kilometers'||trip.legs?.length!==2)throw Error('Recorrido de ida y vuelta sin confirmar');
 const legs=trip.legs.map((l,i)=>{const s=l.summary;if(!s||!Number.isFinite(s.length)||s.length<0||!Number.isFinite(s.time)||s.time<0||s.has_ferry||l.maneuvers?.some(m=>/ferry|transbordador/i.test([m.travel_type,m.instruction].join(' '))))throw Error('Acceso terrestre sin confirmar');const shape=decodificar(l.shape),a=i?destino:origen,b=i?origen:destino;if(!shape.length||distancia(shape[0],a)>80||distancia(shape.at(-1),b)>80)throw Error('Acceso al punto exacto sin confirmar');if(s.length*1000+100<distancia(a,b))throw Error('Distancia incoherente');return {metros:s.length*1000,segundos:s.time,shape};});
 return {ida:legs[0],vuelta:legs[1]};
}
export function clasificar(p,{pieMetros=1000,pieMin=15,cocheMetros=5000,cocheMin=10}={}){
 const cabe=(r,m,t)=>r&&r.ida.metros<=m&&r.vuelta.metros<=m&&r.ida.segundos<=t*60&&r.vuelta.segundos<=t*60;
 return cabe(p.pie,pieMetros,pieMin)?'pie':cabe(p.coche,cocheMetros,cocheMin)?'coche':p.pie||p.coche?'fuera':'sin-confirmar';
}
export function ordenar(lista,modo){return [...lista].sort((a,b)=>a[modo].ida.metros-b[modo].ida.metros||a[modo].ida.segundos-b[modo].ida.segundos);}
export function google(origen,p,modo){const u=new URL('https://www.google.com/maps/dir/');u.search=new URLSearchParams({api:'1',origin:origen[1]+','+origen[0],destination:p.pos[1]+','+p.pos[0],travelmode:modo==='pie'?'walking':'driving'});return u.href;}
export function crearBuscador({fetcher=(...a)=>fetch(...a),esperar=ms=>new Promise(r=>setTimeout(r,ms)),ahora=Date.now}={}){
 const cache=new Map();let proxima=0;
 const json=async(url,o={})=>{const r=await fetcher(url,{...o,signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Servicio cartográfico temporalmente no disponible ('+r.status+')');return r.json();};
 return async function buscar(centro,{progreso=()=>{},signal}={}){if(!coord(centro))throw Error('Coordenadas no válidas');const key=centro.join(','),prev=cache.get(key);if(prev&&ahora()-prev.fecha<15*60000){progreso('Resultados en memoria',95);return prev.datos;}
  const query=`[out:json][timeout:20];(nwr(around:3000,${centro[1]},${centro[0]})[amenity~"^(restaurant|cafe|bar|pub|fast_food)$"];nwr(around:3000,${centro[1]},${centro[0]})[tourism~"^(museum|attraction|viewpoint|artwork|picnic_site)$"];nwr(around:3000,${centro[1]},${centro[0]})[leisure=park];nwr(around:3000,${centro[1]},${centro[0]})[historic~"^(castle|ruins|monument|memorial|archaeological_site|manor|fort|city_gate|wayside_shrine)$"];nwr(around:3000,${centro[1]},${centro[0]})[natural~"^(peak|cave_entrance)$"];);out center tags;is_in(${centro[1]},${centro[0]})->.zonas;area.zonas[boundary=administrative][admin_level~"^(2|4|6|7|8)$"];out tags;`;
  progreso('Buscando lugares cartografiados…',0);const candidatos=lugaresOSM(await json('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({data:query})}),centro),seleccion=seleccionarCandidatos(candidatos),resultados=[];let completadas=0;progreso('Lugares localizados',10);
  for(const [i,p]of seleccion.entries()){if(signal?.aborted)throw Error('Búsqueda cancelada');const dato={...p};for(const modo of ['pie','coche']){progreso(`Comprobando recorridos ${i+1}/${seleccion.length} · ${modo==='pie'?'a pie':'en coche'}…`,10+80*completadas/(seleccion.length*2));await esperar(Math.max(0,proxima-ahora()));proxima=ahora()+1200;if(signal?.aborted)throw Error('Búsqueda cancelada');const costing=modo==='pie'?'pedestrian':'auto',body={locations:[centro,p.pos,centro].map(pos=>({lat:pos[1],lon:pos[0],type:'break',search_cutoff:80})),costing,units:'kilometers',costing_options:{[costing]:{use_ferry:0}},directions_options:{language:'es-ES'}};
    try{dato[modo]=interpretarRuta(await json('https://valhalla1.openstreetmap.de/route?json='+encodeURIComponent(JSON.stringify(body)),{headers:{'X-Client-Id':'rutas-ev-prototipo-local'}}),centro,p.pos);}catch(e){dato[modo]=null;dato[modo+'Error']=e.message;}completadas++;progreso('Recorridos comprobados '+completadas+'/'+(seleccion.length*2),10+80*completadas/(seleccion.length*2));}
   resultados.push(dato);
  }
  const datos={resultados,total:candidatos.length,limite:8,fecha:ahora()};cache.set(key,{fecha:ahora(),datos});progreso('Preparando resultados',95);return datos;
 };
}
