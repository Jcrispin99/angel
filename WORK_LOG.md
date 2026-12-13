# Registro de trabajo

## 2026-12-01 · Alcance y preparación

- Revisada la carpeta vacía y las instrucciones de ub-mode.
- Confirmado: cuentas propias con usuario y contraseña; SQLite; Django y React/Vite.
- Aprobación de trabajadores por el organizador para evitar cuentas duplicadas votando.
- Un evento por instalación. Tres alternativas de regalo; un voto definitivo por categoría.
- Se inicializa un repositorio propio para no mezclar los cambios con otros proyectos del escritorio.
- Se preparan Django, coverage y las herramientas crapper, dryer y mutator en entornos aislados.

## Backend · pruebas primero

- Pruebas del sorteo observadas en rojo antes de crear la función; pasan con un círculo aleatorio.
- Pruebas HTTP observadas en rojo antes de implementar las rutas; cubren credenciales, permisos, CSRF, listas, sorteo privado, nominaciones y voto único.
- SQLite usa transacciones IMMEDIATE para serializar escrituras. Las restricciones únicas refuerzan la asignación y el voto únicos.
- Corregida la causa de categorías duplicadas con acentos: clave Unicode casefold calculada en Python, pues LOWER de SQLite no resuelve ese caso.

## Interfaz y comprobación completa

- Añadida interfaz adaptable en español: registro, inicio, regalos, destinatario, nominaciones/votos y organización.
- Pruebas del formulario observadas en rojo antes de implementar App; se comprobaron registro propio, errores de acceso y guardado de tres deseos.
- Verificado en Chrome aislado el flujo completo con dos trabajadores y un organizador. Las cuentas de prueba viven únicamente en una base temporal.
- Capturas de escritorio y móvil en `artifacts/`. La prueba detecta errores JavaScript y desbordamiento horizontal.
- Actualizado Vitest a 5.1.2 tras las alertas del instalador. La auditoría de npm quedó sin vulnerabilidades conocidas.
- Refactorizadas las pantallas de acceso y el contenedor principal para reducir complejidad; añadidas pruebas de los flujos administrativos y confirmación de votos.

## Revisión de causa raíz y herramientas

- Dryer detectó dos validadores de credenciales duplicados. Se centralizó la normalización y búsqueda de unicidad; la segunda revisión no encontró candidatos con similitud >= 0.8.
- Mutator detectó dos huecos reales de pruebas: sorteo con exactamente dos aprobados y conservación/eliminación de nominaciones al aprobar/retirar aprobación. Se cubrieron ambos; el nuevo análisis mata 33/33 mutantes de dominio y servicios, sin supervivientes ni sitios descubiertos.
- Prueba roja y corrección de acciones JSON inválidas: el campo se valida en el límite HTTP antes de consultar el mapa de acciones.
- Prueba roja y corrección del acceso del organizador creado por terminal con mayúsculas: ahora el modelo normaliza usuario y correo, independientemente del punto de alta.
- La descarga dinámica de analizadores agotó su tiempo. Se usó tree-sitter-language-pack 0.10.0 con analizadores incluidos, adaptando únicamente la carga de parsers; no se alteraron reglas ni puntuaciones de calidad.
- El conector Chrome DevTools no pudo abrir otra instancia de su perfil. La revisión se completó mediante Playwright/Chrome aislado, sin modificar las pestañas del usuario.

## Entrega

- SQLite real limpio, sin usuarios de demostración ni contraseñas predeterminadas.
- Documentadas instalación, creación del organizador, ejecución, reglas, respaldo y límites de publicación.
- No hay remoto Git configurado: los commits permanecen locales; no se ha publicado el proyecto.

### Resultado final de las verificaciones

- Backend: 24 pruebas aprobadas; 99% de cobertura de líneas (414 sentencias, 2 sin cubrir en la respuesta de conflicto de integridad).
- Frontend: 11 pruebas aprobadas; 90.75% de cobertura de líneas y 88.3% de ramas.
- Navegador: 1 recorrido completo aprobado con la compilación final, incluyendo vista de 390 px y cero errores JavaScript capturados.
- Mutaciones: 33/33 eliminadas en `domain.py` y `services.py`; el análisis no se extendió al resto de archivos.
- CRAP: máximo 7.0 en backend y 8.3 en frontend, ambos bajo 10.
- Duplicación: sin candidatos con similitud >= 0.8 en los archivos de producción analizados.
- Compilación Vite, formato Prettier, `git diff --check` y verificación de migraciones aprobados.
- Auditoría npm sin vulnerabilidades conocidas en la instalación final. No se ha realizado prueba de carga ni despliegue externo.

## Glosario

- Participante: trabajador registrado, pendiente o aprobado por el organizador.
- Opción de regalo: una de tres casillas fijas (1–3), con descripción, enlace, monto e imagen opcionales. Basta una para participar; el sorteo exige las tres.
- Asignación: relación secreta entre quien regala y quien recibe.
- Categoría: premio propuesto por un participante y aprobado por el organizador.
- Nominación: elección definitiva de un compañero por participante y categoría. Cada nominación es un voto.
- Sortear a los que faltan: ronda con todos los aprobados que aún no tienen amigo secreto, tengan o no sus tres regalos. La elige el organizador; el borrador la recuerda.
- Casilla fija: casilla con regalo de alguien que ya está en el sorteo. No cambia porque su amigo secreto la está usando; las vacías se pueden llenar.
- Ronda de sorteo: círculo nuevo entre los aprobados con tres regalos que aún no tienen amigo secreto.
- En espera: aprobado sin amigo secreto, porque le faltan regalos o porque es la única persona lista.
- Regla de sorteo: «no deben tocarse» (mutua) o «debe regalarle a» (dirigida), aplicable a personas aún no sorteadas.
- Borrador: ronda previsualizada que solo ve el organizador; publicarla la convierte en asignaciones definitivas.

## Acceso por DNI y datos de prueba · actualización solicitada

- Cambiados registro e ingreso de trabajadores a DNI de ocho dígitos, sin nombre, correo ni contraseña. Se conserva login administrativo con contraseña y se excluyen cuentas administrativas/inactivas del ingreso por DNI.
- Pruebas rojas antes de cambiar API, formulario y presentación; 28 pruebas backend y 11 de interfaz aprobadas; recorrido completo en navegador aprobado.
- Seeder repetible: cinco trabajadores ficticios aprobados (90000001–90000005) y quince regalos, sin sobrescribir cambios existentes. Probados conflictos con cuentas reales/administrativas y ejecución repetida.
- Copia SQLite previa en carpeta temporal; aplicada migración de correo opcional, reabiertas inscripciones cerradas antes del sorteo y ejecutado el seeder solicitado.
- Mutator: 17/17 mutantes eliminados en vistas y seeder. Revisiones crapper bajo 10 y dryer sin duplicados.

## 2026-12-02 · Selector con búsqueda

- Pruebas rojas antes de crear SearchSelect. Componente reutilizable con búsqueda sin distinción de tildes/mayúsculas, selección explícita, limpieza, lista vacía, navegación por teclado y atributos ARIA.
- Reemplazado el único selector de la interfaz de participantes (nominaciones). Revisados los demás componentes: no hay otros desplegables de selección en esta interfaz. La administración nativa de Django es independiente.
- Adaptadas pruebas de nominación y recorrido completo para escribir y seleccionar en el buscador. 14 pruebas de interfaz y recorrido Chrome aprobados.
- Se ejecutó mutator para el componente, pero su entorno de archivos enlazados no pudo cargar test-setup.js en Vitest; no se contabilizan mutantes como aprobados. Las pruebas normales sí completan y la compilación es correcta.
- Reiniciado el servidor local para cargar también los cambios de acceso por DNI. Los cinco trabajadores de prueba ya están cargados.
- Crapper final del selector: máximo 8.0. Dryer se invocó pero no descubrió fuentes en esta ejecución; no se declara superada esa comprobación para el selector. Revisión manual sin bloques duplicados añadidos.

## 2026-12-02 · Sorteo por rondas, nominación como voto, monto e inscritos

- Diagnóstico de «cerré inscripciones y no veo a mi amigo secreto»: el evento estaba cerrado pero sin sorteo (0 asignaciones). Cerrar y sortear eran dos pasos, y el sorteo exigía tres regalos a todos los aprobados; la cuenta del organizador, también participante, tenía 0, así que el sorteo habría fallado de todas formas.
- Copia de la base real en la carpeta temporal de la sesión antes de cualquier cambio.
- Rediseño del sorteo por rondas (pruebas rojas primero). Cada ronda forma un círculo nuevo entre los listos y no toca las parejas anteriores. Una sola persona nueva no puede entrar sin modificar a alguien (todos ya dan y reciben), así que espera a otra. Se eliminó el estado «sorteado»: cerrar inscripciones solo impide cuentas nuevas. La lista de regalos se fija por persona al entrar al sorteo y la aprobación se desacopla del cierre.
- Nominación como voto (pruebas rojas primero): la nominación guarda quién nomina y a quién, con restricción única por categoría y sin autonominación en la base. Se eliminaron Vote, /api/vote y la fase «votación abierta». La migración descarta las nominaciones anteriores, que no registraban quién nominó (eran 3 de prueba), y se probó sobre una copia de la base real.
- Monto opcional por regalo, validado en la API (no negativo, dos decimales) y visible para quien regala.
- Lista de inscritos a la derecha de Mis regalos. La API expone solo id, nombre y aprobación, nunca el DNI. Capturas de escritorio y 390 px revisadas.
- Calidad: 35 pruebas backend, 18 de interfaz y recorrido Chrome aprobados. Cobertura backend 99 % y frontend 92 %. CRAP máximo 8.3, sin duplicados ≥ 0.8. Mutator: dominio y servicios 100 %. En presentación el informe listó 6 supervivientes; reproducidos a mano, 4 morían con las pruebas existentes y 2 eran huecos reales (visibilidad de categorías pendientes y nombre del organizador), cubiertos con pruebas nuevas.

## 2026-12-02 · Publicación en el VPS (angel.ikoodev.com)

- Inspección de solo lectura: CloudPanel con Ubuntu 24.04, Python 3.12, Node 22.23, supervisor y Nginx como proxy hacia 127.0.0.1:8090 con `X-Forwarded-Proto`. Nginx sirve los estáticos desde la carpeta del sitio, así que se recopilan en `<sitio>/static`.
- Prueba roja y cambio en la configuración: `DJANGO_TRUST_X_FORWARDED_PROTO` y `DJANGO_STATIC_ROOT`; gunicorn como servidor WSGI. Prueba de humo local con DEBUG=0: redirección 301, registro con CSRF válido 201 y Origin falso 403.
- Push a GitHub y `git pull` en el VPS. Instalado `python3.12-venv` (faltaba en el sistema). Entorno Python fuera de la carpeta pública, interfaz compilada en el servidor, clave secreta generada en el VPS sin mostrarla, base nueva en `~/data`, migraciones y collectstatic.
- Proceso `angel-ikoo` en supervisor. Comprobado desde fuera: http→https 301, página/JS/CSS 200, POST con CSRF llega a validación (400) y sin CSRF 403, `.git` y código fuente 404, Chrome sin errores de JavaScript.
- Base de producción vacía: sin trabajadores de demostración. La cuenta del organizador la crea el responsable con `createsuperuser` para que solo él conozca la contraseña. HSTS sin activar a propósito.
- No se pudo migrar la base local ni reiniciar el servidor local (8000): el permiso fue denegado. Queda pendiente para el responsable.

## 2026-12-02 · Nombres, rechazo, regalos parciales e imágenes

- Registro con DNI, nombres y apellidos (pruebas rojas primero). Se normalizan los espacios; el nombre completo reemplaza a «Trabajador NNNN» en toda la app. Volver a ingresar sigue pidiendo solo el DNI.
- Rechazo de inscripciones pendientes: elimina participación, regalos y cuenta, y libera el DNI. Se protege a los aprobados (antes hay que retirar la aprobación), a quienes ya están en el sorteo, a las cuentas administrativas (se conserva el usuario) y a quienes propusieron categorías.
- Regalos parciales: tres casillas fijas, basta una para guardar y el sorteo sigue exigiendo tres. Las casillas a medio llenar se rechazan indicando cuál. Los regalos se actualizan en su sitio en vez de borrarse y recrearse (necesario para conservar imágenes). Durante el cambio el decorador atómico quedó sobre la función equivocada; se detectó al revisar y se corrigió antes del commit.
- Imágenes por regalo: validadas una sola vez al entrar (formato, 5 MB, 50 MP), enderezadas, reducidas a 1200 px y recodificadas a WebP sin metadatos ni GPS, con nombre aleatorio. Viajan en el mismo envío multipart que los regalos, así el guardado sigue siendo atómico. Los archivos reemplazados o eliminados se borran tras confirmar la transacción. Permisos explícitos 755/644: una prueba con umask 0 mostró carpetas 777.
- Calidad: 49 pruebas backend, 22 de interfaz y recorrido Chrome con imágenes aprobados. Cobertura backend 99 %, CRAP máximo 8.3. Mutator: servicios y http 100 %; los 2 supervivientes de frontera en images.py se eliminaron con una prueba de límites inclusivos, reproducidos a mano.

## 2026-12-02 · Reglas del sorteo, borrador y publicación

- Dominio (pruebas rojas primero): el sorteo sigue siendo un único círculo (sin parejas mutuas) y ahora respeta pares a evitar y enlaces obligatorios. Los enlaces se encadenan y una búsqueda aleatoria en profundidad ordena las cadenas. Las reglas contradictorias o imposibles dan un error legible. Un tope de 200 000 pasos evita búsquedas de horas: se comprobó que con 12 personas la búsqueda completa terminaba sola en 0,7 s, así que la prueba se llevó a 16 personas, donde sin tope no terminaría. 150 personas con 30 exclusiones y 10 enlaces: menos de 1 ms por sorteo.
- Backend: DrawRule y DraftPair, separado de Assignment para que lo publicado siga siendo siempre definitivo. Previsualizar y publicar sustituyen a /api/draw. Las reglas se validan al crearlas y cualquier cambio de regla descarta el borrador. Un borrador queda desactualizado si cambia quién está listo. Los ayudantes de prueba se movieron a una base ApiCase porque heredar ApiTests duplicaba sus pruebas.
- Interfaz: tarjeta «Preparar el sorteo» con formularios de reglas, lista en palabras, borrador con parejas ocultas por defecto, volver a sortear y publicar con confirmación. Recorrido Chrome: regla forzada, previsualización, el trabajador sigue en espera y se publica.
- Calidad: 62 pruebas backend, 26 de interfaz y recorrido Chrome aprobados. CRAP máximo 8.3 (se dividió forced_chains, que estaba en 9.0). Sin duplicados. Mutator: dominio, servicios y presentación al 100 % tras reproducir a mano los supervivientes. Dos eran desfases del contador de búsqueda (cubiertos con una prueba de límite exacto) y tres eran guardas muertas en resultados de votación desde que todo nominado tiene al menos un voto (eliminadas).

## 2026-12-12 · Sortear a los que faltan

- Análisis de solo lectura en el VPS (solo conteos, sin DNI ni nombres): 23 aprobados, 15 ya sorteados en dos círculos (11 y 4) y 8 sin pareja, de los cuales 6 no tienen ningún regalo, 1 tiene uno y 1 tiene dos. Nadie cumplía «tres regalos», así que el sorteo estaba bloqueado. La regla «debe regalarle a» une a dos de esos 8; la de «no deben tocarse» ya no influye porque una de sus personas está sorteada.
- Decisiones del responsable: entran también quienes tienen 0 regalos; las parejas ya publicadas no se tocan; después del sorteo se pueden llenar las casillas vacías pero no editar las llenas; las inscripciones siguen abiertas por si acaso.
- Backend (pruebas rojas primero): `draw-preview` acepta `everyone`. `ready_ids` es el único lugar que decide quién entra. El borrador guarda la elección en `Event.draft_everyone` (migración 0010) para que publicar compare con el mismo grupo; sin eso, un borrador con los que faltan siempre parecería desactualizado. El motor de reglas no cambió.
- Lista tras el sorteo (pruebas rojas primero): `fixed_slots` deja intactas las casillas llenas de quien ya está en el sorteo; lo que llegue para ellas se ignora y nunca se borran. Las vacías se llenan, con imagen incluida. Una lista completa sigue cerrada.
- Interfaz (pruebas rojas primero): botón «Sortear también a los que faltan» con el número de aprobados sin sus tres regalos; el borrador avisa que los incluye y «Volver a sortear» conserva la elección. En «Mis regalos» cada casilla es un fieldset que se desactiva entero cuando está fija. «Tu amigo secreto» avisa si la lista está vacía o incompleta. La vista previa normal ahora envía `{everyone: false}`; se actualizaron las dos pruebas que fijaban `{}`.
- Un commit salió diciendo «Prettier limpio» cuando Admin.jsx tenía un aviso; se formateó y se corrigió ese commit antes de publicarlo.
- Calidad: 66 pruebas backend, 30 de interfaz y 2 recorridos Chrome (uno nuevo para este flujo, sin desborde a 390 px ni errores de JavaScript). Cobertura backend 99 % y frontend 94 %. CRAP máximo 8.0 en backend y 8.3 en frontend (`App`, igual que antes; `Draft` sube a 8.0). Sin duplicados ≥ 0.8. Mutator: dominio 100 %; en servicios sobrevivían los valores por defecto de `ready_ids` y `preview_draw`, código muerto porque todos los llamados pasan el valor. Se quitaron y servicios quedó en 53/53.
- Publicado en angel.ikoodev.com: copia previa de la base en `~/backups/ikoo-2026-12-13-0105-antes-sortear-faltan.sqlite3` (integridad ok, permiso 600), pull, build, migración 0010 y reinicio. Comprobado desde fuera: inicio 200, http→https 301, la interfaz servida trae el botón nuevo y `draw-preview` sin sesión da 403. Datos intactos: 23 participantes, 15 parejas y 48 regalos, sin borrador. El sorteo lo hará el organizador.

## 2026-12-12 · Dos personas que solo se regalan entre ellas

- Al previsualizar salía «Las reglas «debe regalarle a» forman un círculo cerrado que deja fuera a otras personas». En la base (solo lectura): además de «María Olivia debe regalarle a Lorena», a las 20:12 se agregó la inversa. El sorteo armaba un único círculo y un círculo de dos cerrado por reglas no cabía dentro. La app aceptaba la segunda regla sin avisar.
- Decisión del responsable: esas dos juegan solo entre ellas, «como si las quitáramos», y el resto se sortea normal.
- Dominio (pruebas rojas primero, con el mismo mensaje): cada circulito cerrado por reglas juega aparte y el resto forma un solo círculo al azar que respeta las reglas y no tiene parejas mutuas. Si al separarlos queda una sola persona, se explica. Se quitaron `forced_chains` y `whole_loop`; las reemplazan `closed_loops`, `loop_from` y `random_circle`.
- Mutator: sobrevivió `loops[-1] → loops[0]`, que duplicaba un circulito por dentro sin cambiar el resultado; se nombró el circulito encontrado. Sobrevivió también, en código previo, cerrar el círculo desde la cabeza de la última cadena en vez de su cola: antes solo se detectaba si el orden al azar ponía una cadena forzada al final. Se fijó con una prueba sin barajar; falla con el mutante aplicado a mano.
- Interfaz: la ayuda de «Debe regalarle a» dice que dos personas que deben regalarse entre ellas juegan aparte. README actualizado.
- Calidad: 70 pruebas backend, 30 de interfaz y 2 recorridos Chrome aprobados. Cobertura backend 99 %. CRAP máximo 8.0 en backend. Sin duplicados. Mutator en dominio 43/43 en dos corridas.
- Publicado en angel.ikoodev.com: copia previa en `~/backups/ikoo-2026-12-13-0128-antes-circulos-aparte.sqlite3` (integridad ok, 600), pull, build, sin migraciones, reinicio. Comprobado desde fuera: inicio 200, http→https 301, la interfaz servida trae la nueva ayuda. Ensayo en el servidor sin guardar ni mostrar parejas, con los 8 que faltan y las reglas reales: 200 sorteos con las dos forzadas juntas y los otros 6 en un solo círculo sin parejas mutuas. Borrador 0 y 15 parejas publicadas, sin cambios. El sorteo lo hará el organizador.

## 2026-12-12 · Eliminación de una inscripción a pedido del responsable

- Copia previa en `~/backups/ikoo-2026-12-13-0137-antes-eliminar-inscripcion.sqlite3` (integridad ok, 600).
- La persona no tenía pareja publicada, regalos, votos ni reglas, pero había propuesto 2 categorías aprobadas con 4 votos ajenos. Para no perder esos votos, las categorías pasaron a la cuenta del organizador y luego se usó `reject_participant` de la app, en una sola transacción con comprobaciones previas.
- El borrador bajó de 8 a 6 parejas: la persona estaba aprobada cuando se previsualizó y luego se le retiró la aprobación. Sus filas del borrador se borraron en cascada. Publicar ese borrador ya era imposible (el grupo listo cambió) y sigue siéndolo; hay que volver a previsualizar.
- Hueco detectado: retirar la aprobación no descarta el borrador, a diferencia de cambiar una regla. Publicar lo protege, pero el borrador queda incoherente a la vista. Pendiente de decidir.
