import {consultarEstadoREVE} from './estado-cliente.mjs';
export const BASE_REVE='https://rutaev-reve-prueba.rafagi.workers.dev';
export function crearConexion({storage,fetcher=(...a)=>fetch(...a),ahora=Date.now,base=BASE_REVE}={}){
 const clave='rutaev:reve:sesion';let memoria;
 const leer=()=>{try{const d=memoria||JSON.parse(storage?.getItem(clave)||'null');return d&&typeof d.token==='string'&&d.caduca>ahora()&&d.caduca<=ahora()+7200000?d:null;}catch{return null;}};
 const desconectar=()=>{memoria=null;try{storage?.removeItem(clave);}catch{}};
 return {conectada:()=>!!leer(),desconectar,async conectar(codigo){
  const r=await fetcher(base+'/api/reve/sesion',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({codigo}),signal:AbortSignal.timeout(20000),redirect:'error'});
  if(!r.ok)throw Error(r.status===401?'Código incorrecto.':r.status===429?'Demasiados intentos. Espera 15 minutos.':'No se pudo conectar con REVE.');
  const d=await r.json();if(typeof d.token!=='string'||!/^\d{13}\.[a-f0-9]{64}$/.test(d.token)||!Number.isFinite(d.caduca)||d.caduca<=ahora()||d.caduca>ahora()+7200000)throw Error('Sesión REVE no válida.');
  memoria={token:d.token,caduca:d.caduca};try{storage?.setItem(clave,JSON.stringify(memoria));}catch{}return d.caduca;
 },async consultar(id){const sesion=leer();if(!sesion){desconectar();throw Object.assign(Error('Conecta REVE para consultar los estados.'),{status:401});}
  try{return await consultarEstadoREVE(id,{fetcher:(u,o)=>fetcher(base+u,{...o,credentials:'omit',headers:{Authorization:'Bearer '+sesion.token},redirect:'error'}),ahora});}catch(e){if(e.status===401)desconectar();throw e;}
 }};
}
