# Portugal · revisión MOBI.E / NAP · 19/11/2026

Integración experimental en Ruta EV. Fuente oficial gratuita, sin clave. Se importa el XML DATEX II y se publica una copia compacta; el iPhone no descarga los XML completos ni consulta estados en directo.

Fuentes originales:
- Catálogo: https://pgm.mobie.pt/integration/nap/evChargingInfra
- Estados: https://pgm.mobie.pt/integration/nap/evActualStatus
- Entidad: https://www.mobie.pt/portal-de-dados-mobi.e/mobi.data
- Publicación de datos abiertos: https://www.mobie.pt/noticias-e-imprensa/primeiros-operadores-nao-ligados-a-mobi.e-passam-a-integrar-a-plataforma-de-dados-da-mobilidade-eletrica
- Acceso nacional y reutilización: https://nap-portugal.imt-ip.pt/

## Comprobaciones de los archivos completos

Catálogo publicado 19/11/2026 03:00:05 UTC; estados publicados 19/11/2026 16:15:04 UTC. 8.890 sitios con ID único y 19.721 puntos. 19.726 estados distintos por pareja (sitio, punto), sin conflictos. Siete estados sin punto en el catálogo y dos puntos sin estado: no se utilizan para acreditar operatividad. Son dos publicaciones de horas distintas, no una instantánea atómica.

Estados: 13.993 disponibles, 2.944 cargando, 1.448 desconocidos, 1.086 averiados, 215 inoperativos, 34 bloqueados y 6 planificados. “Cargando” indica funcionamiento declarado, nunca plaza libre.

1.816 sitios cumplen el filtro inicial de dos puntos independientes CCS2 DC >=50 kW disponibles o cargando en la publicación. Se excluyen 142 sitios sin identidad suficiente y 36 con coordenadas fuera de los ámbitos portugueses comprobados. Los filtros de acceso, operador y potencia del viaje pueden reducir esta cifra.

La unión exige ID de sitio e ID de punto exactos; no se unen estados por proximidad, nombre ni código parecido. Varias mangueras no multiplican el número de puntos. La potencia se convierte de W a kW y la de planificación es la del segundo punto más potente. Potencias sospechosas superiores a 600 kW no se utilizan. El indicador 24 h solo se afirma cuando la fuente declara OpenAllHours.

## Contraste independiente de una muestra

Se han contrastado dos emplazamientos en la lista pública de la asociación UVE: https://www.uve.pt/page/postos-carregamento-rapido-portugal/

- ELV-00016, EDP, McDonald's Elvas: dos puntos CCS2 120 kW en MOBI.E; UVE incluye el emplazamiento y potencia DC 120 kW (su total incluye también AC). Coordenadas separadas unos 13 m.
- LSB-00478, Galp, aeropuerto de Lisboa: dos puntos CCS2 180 kW; emplazamiento y potencia coincidentes en UVE; unos 12 m de separación.
- PRT-00138: localización y potencia 120 kW coinciden con UVE, pero su operador figura allí como Galp frente a Mobiletric en MOBI.E. No se marca como contraste positivo de operador.

Dos consultas a Overpass fallaron con HTTP 502: no se afirma un contraste OSM masivo de Portugal ni se ha usado el nombre comercial como prueba de existencia.

## Límites

La fuente tiene calidad suficiente para incorporarla como catálogo oficial fechado de planificación; no acredita seguridad absoluta, acceso físico ni disponibilidad futura. La publicación del archivo no incluye la hora individual de actualización de estado de cada cargador. Tampoco demuestra que dos puntos alcancen simultáneamente su potencia máxima.

No hay sincronización automática del teléfono. Los estados se muestran con fecha y hora de publicación. Desconocido, ausente, bloqueado, averiado, inoperativo o planificado nunca se convierten en “operativo”. No se incorporan tarifas ni se asegura que todos los medios de pago sean utilizables por el viajero. Los servicios de restauración y aseos no se infieren del nombre.

Se mantiene la reserva mínima estimada del 20 % al llegar a las recargas (o la superior elegida), y la reserva del destino independiente. E Cerca permanece fuera de esta versión.

La muestra no equivale a verificar físicamente los 1.816 emplazamientos. Se conserva MOBI.E como fuente principal portuguesa y Open Charge Map como complemento; una segunda fuente contradictoria no se usa para elevar potencia ni borrar restricciones.

Reproducción: descargar ambos XML completos, ejecutar `python3 scripts/catalogo-mobie.py` y `python3 scripts/contrastar-mobie.py`. El importador rechaza estados publicados hace más de 24 horas y catálogo de más de 48 horas. Resumen y SHA-256 de los XML: `revision-mobie.json`.

## Validación de integración

49 pruebas JavaScript y cuatro pruebas Python correctas. El importador se prueba con una muestra real reducida, con casos de identidad equivocada, mangueras repetidas, averías, estado desconocido, potencia sospechosa y coordenadas inválidas.

Prueba de navegador Lisboa–Oporto, 50 % inicial: ruta recomendada de 313 km, 3 h 54 min, una recarga MOBI.E en BP Santarém S–N; 28 % al llegar a la recarga, 71 % tras cargar, 33 kWh en 22 min; 21 % al destino. Sin clave Open Charge Map y con reconstrucción por carretera pasando por la recarga. Son estimaciones de una simulación, no una prueba física del cargador.

También se comprobó Badajoz–Lisboa: el plan recomendado utiliza REVE en Badajoz; entre las alternativas aparece una recarga MOBI.E en IONITY Estremoz O–L, con mayor recorrido. La integración mantiene la comparación de tiempos y no fuerza una parada portuguesa si penaliza el viaje.

No se ha publicado esta integración; está en la versión local de prueba.
