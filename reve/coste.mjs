// Coste de una sesión: no equivale al gasto total del viaje ni al precio de una suscripción.
export function cotizarTarifa(t,{kwh,minutos,fecha=Date.now()}={}){
 const no=motivo=>({completa:false,motivo});
 if(!t||t.currency!=='EUR'||!Number.isFinite(kwh)||kwh<0||!Number.isFinite(minutos)||minutos<0)return no('Datos de sesión o moneda sin confirmar');
 for(const [campo,inicio] of [['start_date_time',true],['end_date_time',false]])if(t[campo]){const f=Date.parse(t[campo]);if(!Number.isFinite(f)||(inicio?fecha<f:fecha>=f))return no('Tarifa fuera de vigencia');}
 if(!Array.isArray(t.elements)||!t.elements.length)return no('Faltan componentes');
 let total=0,energia=0;const dimensiones=new Set();
 for(const e of t.elements){
  if(e.restrictions&&Object.keys(e.restrictions).length)return no('Tarifa condicionada; revisar sus restricciones');
  if(!Array.isArray(e.price_components)||!e.price_components.length)return no('Faltan precios');
  for(const c of e.price_components){
   const precio=Number(c.price),iva=c.vat===undefined?0:Number(c.vat),paso=Number(c.step_size);
   if(c.price===null||c.price===''||!Number.isFinite(precio)||precio<0||c.vat===null||c.vat===''||!Number.isFinite(iva)||iva<0||iva>100||!Number.isInteger(paso)||paso<=0)return no('Precio, IVA o bloque de facturación no válido');
   if(dimensiones.has(c.type))return no('Varios componentes de la misma dimensión: tarifa ambigua');dimensiones.add(c.type);
   let unidades;
   if(c.type==='ENERGY'){energia++;unidades=Math.ceil((kwh*1000-1e-7)/paso)*paso/1000;}
   else if(c.type==='FLAT'){if(paso!==1)return no('Bloque de cargo fijo sin interpretar');unidades=1;}
   else if(c.type==='TIME')unidades=Math.ceil((minutos*60-1e-7)/paso)*paso/3600;
   else return no('Cargo de aparcamiento o congestión sin duración conocida');
   total+=unidades*precio*(1+iva/100);
  }
 }
 if(!Number.isFinite(total))return no('Coste fuera de rango');
 if(energia!==1)return no('Falta el precio de energía');
 return {completa:true,coste:Math.round((total+Number.EPSILON)*100)/100,moneda:'EUR'};
}
export function cotizarEstacion(detalle,sesion){
 const resultados=[];
 for(const p of (detalle?.puntos||[]).filter(p=>p.operativa===true))for(const c of p.connectors||[]){
  if(c.standard!=='IEC_62196_T2_COMBO'||c.power_type!=='DC'||c.max_electric_power/1000<(sesion.potenciaMinima||50))continue;
  const tarifas=c.tariffs||[];
  // Varias tarifas pueden depender de tarjeta, abono u horario; no elegir la más barata a ciegas.
  const cotizaciones=tarifas.map(t=>cotizarTarifa(t,sesion));
  const validas=cotizaciones.filter(r=>r.completa);
  if(tarifas.length===1&&validas.length===1)resultados.push({conector:c.id,...validas[0]});
  else return {completa:false,motivo:tarifas.length===1?cotizaciones[0].motivo:tarifas.length?'Hay tarifas múltiples o condicionadas':'Falta tarifa para un conector compatible'};
 }
 if(!resultados.length)return {completa:false,motivo:'Sin tarifa completa para CCS2'};
 const min=Math.min(...resultados.map(r=>r.coste)),max=Math.max(...resultados.map(r=>r.coste));
 return {completa:min===max,min,max,resultados,motivo:min===max?undefined:'El precio depende del conector elegido'};
}
export function compararCostes(opciones){
 const conocidas=opciones.filter(o=>o.costeRecargas?.completa);
 const barata=conocidas.toSorted((a,b)=>a.costeRecargas.total-b.costeRecargas.total||a.tTotal-b.tTotal)[0];
 return {barata,todas:conocidas.length===opciones.length,conocidas:conocidas.length};
}
