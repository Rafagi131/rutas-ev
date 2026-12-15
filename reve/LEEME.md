# Información ampliada REVE · prueba local · 19/11/2026

## Sincronización y selección en prueba · 15/12/2026

La prueba `/reve-test/` utiliza ahora su propio catálogo sincronizado. No sustituye los datos de la versión publicada ni cambia automáticamente la web del iPhone.

- `node --env-file=v2/.env scripts/sincronizar-reve.mjs`: sincroniza emplazamientos, estados operacionales y tarifas mediante `date_from`, con una hora de solapamiento. La primera ejecución toma como base las copias históricas existentes. Si el recuento final y las identidades no coinciden, se utilizan ventanas de conciliación sucesivas (hasta ocho), cada vez más recientes, para recuperar las modificaciones producidas durante la descarga. Si la paginación principal está completa, no tiene duplicados y coincide con el recuento final, puede utilizarse sin otra descarga. Una variación pequeña del recuento en una API viva se concilia; una diferencia excesiva detiene la actualización. Esto no constituye una transacción del proveedor ni garantiza ausencia absoluta de cambios entre páginas.
- `node scripts/mantenimiento-reve.mjs`: evita repetir la actualización del día, reanuda descargas pendientes y solicita una revisión completa cada 30 días. Las descargas de más de 24 horas se reinician. Se conserva la última copia válida ante fallos; una caída de cobertura superior al 20 % exige revisión.
- Codex mantiene la tarea de este chat a las 09:00, 10:00 y 11:00, Europe/Madrid. Las dos últimas ejecuciones permiten reanudar; si la actualización del día está completa no consumen consultas REVE. Requiere que este dispositivo y Codex estén operativos; no es una sincronización de servidor en la nube.
- El cliente de sincronización y el servidor local comparten un contador persistente, un máximo propio de 950 reservas por hora para descargas y 980 para consultas interactivas (30 reservas protegidas para el servicio), cinco consultas por URL/hora y una pausa de una hora ante HTTP 429. El límite efectivo del proveedor puede ser menor. El servidor conserva además su límite propio de 400 consultas/hora y caché de 12 minutos. La descarga masiva usa hasta seis consultas simultáneas; los estados por estación, tres.
- Los archivos de cada entrega son independientes. El manifiesto `reve-test/datos/actual.json` solo cambia después de validar los tres recursos y guardar todas las partes. Se cargan detalles por particiones, sin descargar el detalle de todas las estaciones al abrir la app. Se conservan las fechas de sincronización y los últimos cambios comunicados por el proveedor.

### Selección y datos de acceso

Se comprueba el horario declarado en la zona horaria del emplazamiento, incluyendo toda la estancia de recarga y el tiempo extra. Se respetan cierres excepcionales si aparecen en los datos. `charging_when_closed` solo indica continuidad de la carga: no garantiza poder entrar o salir de un recinto cerrado. Un horario desconocido se identifica como tal; los supermercados sin horario interpretable se excluyen.

Antes de aceptar una opción se consultan las estaciones propuestas, con un máximo de diez estaciones nuevas por búsqueda para contener la cuota. Se reutilizan las consultas recientes entre alternativas. Dos mangueras no equivalen a dos EVSE: se comprueban identidades independientes, CCS2 y potencia. Averiado, reservado o bloqueado no cuentan como operativos; ocupado/cargando sí es operativo pero la espera sigue sin poder estimarse. Fallos o datos desconocidos nunca se convierten en «Disponible». Se conserva la reserva mínima de llegada a recarga del 20 % o la superior elegida. Cuando falla una estación o un horario, se prueban otras combinaciones dentro de un límite de doce candidatos por trazado; no es una búsqueda exhaustiva.

La ficha incorpora planta, referencia física, coordenadas e instrucciones del cargador, accesibilidad para personas con discapacidad, horarios, continuidad de carga fuera de horario, tarifas y pago. La accesibilidad para discapacidad no se interpreta como acceso público o privado. Se mantienen los conflictos de acceso OSM ya contrastados cuando la identidad, operador y coordenadas siguen coincidiendo, con su fecha original; no se presenta ese contraste como nuevo. Un cambio de coordenadas del emplazamiento de más de 100 m detectado en la consulta reciente descarta ese plan y exige revisar la ubicación.

Las instrucciones de acceso en texto libre requieren comprobación del conductor: no se interpretan todas las restricciones de clientes, barreras o condiciones contractuales de todos los operadores. No hay historial de averías, fotos, tiempos de cola ni garantía de disponibilidad futura. La consulta reciente no demuestra una comunicación reciente del equipo; `last_status_updated` indica un cambio de estado, no un latido de conexión.

Para revisar: `python3 scripts/preparar-reve-prueba.py`, iniciar `node --env-file=v2/.env scripts/servidor-reve.mjs` y abrir `http://127.0.0.1:8880/reve-test/`. La información histórica que sigue documenta el estado de noviembre, no el catálogo sincronizado de diciembre.

## Datos incorporados

Fuente: [API oficial de REVE](https://www.mapareve.es/docs/api/external/v1). Se han descargado 467 páginas del catálogo de tarifas del 19/11/2026, 46.623 conectores, asociadas por ID exacto a los datos estáticos utilizados por Ruta EV. Para las 3.520 estaciones del catálogo de planificación: 10.794 puntos, 10.825 conectores CCS2 (10.280 con tarifas), 8.690 puntos con capacidades de pago reconocidas. Las tarifas idénticas se almacenan una sola vez (696 variantes), evitando duplicaciones. Cifras antes de los filtros del viaje.

Conserva capacidades de pago por punto, identificadores EVSE, referencias físicas, conectores y potencia, instrucciones y ubicación/aparcamiento cuando están declarados. No se infiere Apple Pay, aceptación de cualquier tarjeta RFID ni compatibilidad con cualquier aplicación. Fotografías: no se han encontrado campos o recursos documentados para obtener las aportadas por usuarios.

Las fechas del catálogo estático y las tarifas se muestran separadamente. La fecha de consulta del catálogo de tarifas es la de la primera página; la paginación de datos vivos no es una instantánea atómica. La copia no se actualiza automáticamente desde el teléfono. Tras 24 h no se utiliza para la comparación automática de precios, aunque se puede consultar como referencia fechada.

## Estados recientes

Servidor local `scripts/servidor-reve.mjs`, clave solo en `v2/.env` y archivos de caché privados. El navegador consulta una ubicación permitida del catálogo, el servidor comprueba su ID y consulta `/evses/{evse_id}/status` mediante el identificador eMI3 (no el UUID interno). La respuesta se valida por el UUID interno antes de asociarla a un punto.

Muestra disponible, ocupado/cargando, reservado, averiado, bloqueado, fuera de servicio, planificado, retirado o desconocido. Conserva hora de consulta y `last_status_updated` de REVE; esta última no demuestra una comunicación reciente del equipo. Un fallo de consulta nunca se transforma en disponible. Caché de 12 min, máximo 5 consultas por URL/hora; límite local conservador de 400 consultas totales/hora para dejar margen respecto de la cuota oficial normal (1.000). HTTP 429 suspende consultas una hora. Máximo tres estados en paralelo, peticiones pendientes compartidas y persistencia de cuota.

La consulta se realiza al abrir la ficha y existe un botón para actualizar. La ocupación actual no predice la de la llegada. Ocupado/cargando cuenta como equipo operativo, no plaza libre. Si una consulta reciente no confirma dos puntos operativos y todos sus estados son conocidos, la estación se evita en el siguiente recálculo. Reservado o bloqueado no se presentan como disponibles. Existe además “Evitar esta estación y recalcular”. Los descartes manuales duran la sesión de la página.

Sin servidor configurado (por ejemplo, GitHub Pages solo estático) se muestra que no se puede confirmar el estado reciente. No hay llamada directa desde el navegador a REVE ni clave incrustada. No se ha desplegado un servicio público y esta funcionalidad de estado aún no está disponible en el iPhone publicado.

## Comparación de costes

Se calculan las recargas de cada plan viable, sin cambiar la recomendación por tiempo. La lista de alternativas destaca el menor coste entre las tarifas conocidas; no declara el plan más barato de toda la red. No se eliminan planes sin precios ni se consideran gratuitos. Se conservan reservas, recargas por carretera y mínimo del 20 % de llegada.

Tarifas EUR completas, IVA explícito o no aplicado según el campo opcional documentado, redondeo por bloques de Wh y segundos, cargo fijo y tiempo estimado de carga. El precio se estima para la energía añadida a batería: no incluye pérdidas de carga, energía inicial ni valoración de la batería final. Por eso el resultado es un coste base orientativo de recargas, no el gasto energético completo del viaje ni una factura garantizada.

Solo se comparan conectores operacionales en la copia que permiten alcanzar la potencia de planificación, limitada por vehículo y potencia mínima del usuario. No se asigna el precio de un cargador lento a una carga calculada con uno rápido. Si precios varían entre los conectores adecuados, se indica que depende del conector y no se toma el más barato a ciegas.

Las tarifas múltiples (posibles tarjetas, contratos o abonos), restricciones sin interpretar y aparcamiento/congestión de duración desconocida se muestran pero no producen una cotización completa. La vigencia se comprueba para la llegada estimada, sumando conducción, cargas anteriores y estancias elegidas. No se inventan descuentos ni recargos de aplicaciones externas.

## Comprobaciones

- Consultas reales a REVE: dos puntos de Repsol CRED Lopidana devuelven AVAILABLE, asociados al sitio y EVSE correctos. También tres puntos de Galp La Plana devolvieron AVAILABLE con sus fechas individuales.
- Vilanova–El Campello: comparación real de diez planes, tres con coste interpretable; costes base 17,79 €, 17,85 € y 16,83 € en esa simulación. La opción de menor coste conocido requiere más tiempo y no sustituye automáticamente a la recomendada por tiempo. Las cifras dependen del origen, condiciones y tarifas fechadas.
- Pruebas de cálculo: IVA, energía/sesión/tiempo, bloques, ausencia de tarifas, restricciones, tarifas múltiples, potencia compatible y planes sin precio; servidor con clave de prueba, identidad, caché, fallo de proveedor, CORS/origen y bloqueo de cuota.

## Reproducción local

1. `node --env-file=v2/.env scripts/descargar-tarifas-reve.mjs`
2. `node scripts/exportar-reve-ampliado.mjs`
3. `python3 scripts/preparar-maplibre.py --operativa`
4. `python3 scripts/preparar-reve-prueba.py`
5. `node --env-file=v2/.env scripts/servidor-reve.mjs`
6. Abrir `http://127.0.0.1:8880/reve-test/`.

La descarga completa debe revisarse antes de volver a solicitar cientos de páginas; el script reutiliza páginas de menos de una hora y se detiene ante errores o un tamaño fuera del presupuesto. No implica publicación remota. La prueba separa historial, preferencias y clave OCM.

Comprobación final: 57 pruebas JavaScript y cuatro Python correctas (61). Archivos públicos revisados para comprobar que no contienen la clave privada REVE.

## Corrección posterior: sentido de La Plana

Se detectó un fallo en las alternativas anteriores que seleccionaban la estación de dirección Tarragona para ir al sur. Los importes 17,85 € y 16,83 € de esas alternativas dejan de ser referencias válidas para ese trayecto. Se ha añadido un filtro de sentido para los dos emplazamientos verificados de La Plana, antes de planificar y al reconstruir accesos, incluyendo visitas separadas en ida y vuelta. No se generaliza una interpretación de sentidos por nombre a otras estaciones sin verificar.

La estación dirección Valencia se ha consultado directamente el 19/11/2026 y se reincorpora como emplazamiento independiente: dos puntos utilizables (50 y 150,4 kW), uno de 150,4 kW averiado. La potencia de planificación es 50 kW. Su identidad, sus coordenadas y sus tarifas se mantienen propias. El catálogo local pasa a 3.521 estaciones; solo este registro se ha renovado con esa verificación.
