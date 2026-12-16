import {crearConexion} from './conexion-cliente.mjs?v=4.6-sesion';
let storage;try{storage=localStorage;}catch{}
export const conexion=crearConexion({storage});
let dialogo,promesa,resolver;
const pintar=()=>{const estado=document.getElementById('conexion-reve-estado'),boton=document.getElementById('conexion-reve-abrir'),salir=document.getElementById('conexion-reve-salir');if(estado)estado.textContent=conexion.conectada()?'Conectado · conexión recordada':'Sin conectar · estados sin confirmar';if(boton)boton.textContent=conexion.conectada()?'Volver a conectar':'Conectar REVE';if(salir)salir.hidden=!conexion.conectada();};
export function abrirConexion(){
 if(promesa)return promesa;
 if(!dialogo){dialogo=document.createElement('dialog');dialogo.className='conexion-reve-dialogo';dialogo.setAttribute('aria-labelledby','titulo-conexion-reve');dialogo.innerHTML=`<form><h3 id="titulo-conexion-reve">Conectar REVE</h3><p class="ayuda">Introduce el código privado de acceso a los estados. No es la clave de REVE.</p><label class="campo"><span>Código de acceso</span><input id="codigo-conexion-reve" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" required maxlength="128"></label><p class="ayuda" id="conexion-reve-error" role="status"></p><div class="acciones-estacion"><button type="submit" class="mini">Conectar</button><button type="button" class="mini" id="cancelar-conexion-reve">Cancelar</button></div></form>`;document.body.append(dialogo);
  dialogo.querySelector('#cancelar-conexion-reve').onclick=()=>dialogo.close();
  dialogo.addEventListener('close',()=>{dialogo.querySelector('input').value='';pintar();resolver?.(conexion.conectada());resolver=null;promesa=null;});
  dialogo.querySelector('form').onsubmit=async e=>{e.preventDefault();const boton=dialogo.querySelector('[type=submit]'),input=dialogo.querySelector('input'),mensaje=dialogo.querySelector('[role=status]');boton.disabled=true;mensaje.textContent='Conectando…';try{await conexion.conectar(input.value);dialogo.close();}catch(e){mensaje.textContent=e.name==='TimeoutError'?'La conexión ha tardado demasiado. Reintenta.':e.message;}finally{input.value='';boton.disabled=false;}};
 }
 dialogo.querySelector('[role=status]').textContent='';promesa=new Promise(r=>{resolver=r;});dialogo.showModal();return promesa;
}
const boton=document.getElementById('conexion-reve-abrir'),salir=document.getElementById('conexion-reve-salir');if(boton)boton.onclick=abrirConexion;if(salir)salir.onclick=()=>{conexion.desconectar();pintar();};pintar();const recordar=async()=>{try{await conexion.renovar();}catch{}pintar();};recordar();window.addEventListener('focus',recordar);
