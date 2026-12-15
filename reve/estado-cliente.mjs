// Solo usa el mismo origen: la sesión privada reside en una cookie HttpOnly.
export async function consultarEstadoREVE(id,{fetcher=fetch,ahora=Date.now}={}){
 const r=await fetcher('/api/reve/estacion?id='+encodeURIComponent(id),{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(60000)});
 if(!r.ok){const mensajes={401:'Sesión caducada. Vuelve a entrar para consultar REVE.',429:'Límite de consultas de la prueba. Reintenta más tarde.'};throw Object.assign(Error(mensajes[r.status]||'REVE no ha confirmado el estado. No se ha actualizado.'),{status:r.status});}
 const datos=await r.json();if(datos.id!==id||!Array.isArray(datos.puntos))throw Error('Identidad REVE no coincidente');
 const tiempos=[datos.consulta,...datos.puntos.map(p=>p.consulta)].map(t=>typeof t==='number'?t:Date.parse(t)).filter(Number.isFinite);
 if(!tiempos.length)throw Error('Fecha de consulta REVE sin confirmar');
 const consulta=Math.min(...tiempos);if(consulta>ahora()+60000||ahora()-consulta>12*60000)throw Error('Estado REVE caducado. Vuelve a consultar.');
 return {...datos,consulta};
}
