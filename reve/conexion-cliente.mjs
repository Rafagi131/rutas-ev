import {consultarEstadoREVE} from './estado-cliente.mjs?v=4.6-sesion';
export const BASE_REVE='https://rutaev-reve-prueba.rafagi.workers.dev';
export const DURACION_RECORDADA=30*86400000;
export function crearConexion({storage,fetcher=(...a)=>fetch(...a),ahora=Date.now,base=BASE_REVE}={}){
 const clave='rutaev:reve:sesion';let memoria,renovando;
 const leer=()=>{try{const d=memoria||JSON.parse(storage?.getItem(clave)||'null');return d&&typeof d.token==='string'&&d.caduca>ahora()&&d.caduca<=ahora()+DURACION_RECORDADA?d:null;}catch{return null;}};
 const desconectar=()=>{memoria=null;try{storage?.removeItem(clave);}catch{}};
 const guardar=d=>{if(typeof d.token!=='string'||!/^\d{13}\.[a-f0-9]{64}$/.test(d.token)||!Number.isFinite(d.caduca)||Number(d.token.split('.')[0])!==d.caduca||d.caduca<=ahora()||d.caduca>ahora()+DURACION_RECORDADA)throw Error('Sesión REVE no válida.');memoria={token:d.token,caduca:d.caduca};try{storage?.setItem(clave,JSON.stringify(memoria));}catch{}return d.caduca;};
 const renovar=async()=>{const sesion=leer();if(!sesion||sesion.caduca-ahora()>7*86400000)return !!sesion;if(renovando)return renovando;
  renovando=(async()=>{const r=await fetcher(base+'/api/reve/renovar',{method:'POST',credentials:'omit',headers:{Authorization:'Bearer '+sesion.token},signal:AbortSignal.timeout(15000),redirect:'error'});if(r.status===401){desconectar();return false;}if(!r.ok)return true;const d=await r.json();if(leer()?.token===sesion.token)guardar(d);return true;})();try{return await renovando;}finally{renovando=null;}
 };
 return {conectada:()=>!!leer(),desconectar,renovar,async conectar(codigo){
  const r=await fetcher(base+'/api/reve/sesion',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({codigo,recordar:true}),signal:AbortSignal.timeout(20000),redirect:'error'});
  if(!r.ok)throw Error(r.status===401?'Código incorrecto.':r.status===429?'Demasiados intentos. Espera 15 minutos.':'No se pudo conectar con REVE.');
  return guardar(await r.json());
 },async consultar(id){
  // Un fallo de renovación no impide usar la sesión mientras siga vigente.
  try{await renovar();}catch{}
  const sesion=leer();if(!sesion){desconectar();throw Object.assign(Error('Conecta REVE para consultar los estados.'),{status:401});}
  try{return await consultarEstadoREVE(id,{fetcher:(u,o)=>fetcher(base+u,{...o,credentials:'omit',headers:{Authorization:'Bearer '+sesion.token},redirect:'error'}),ahora});}catch(e){if(e.status===401)desconectar();throw e;}
 }};
}
