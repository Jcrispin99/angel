# IKOO · Navidad

Aplicación interna de intercambio navideño y premios del equipo. Python/Django en el backend, React/Vite en el frontend y SQLite. Cada trabajador se registra con su DNI de 8 dígitos, sus nombres y apellidos, y vuelve a ingresar solo con el DNI. El administrador usa usuario y contraseña.

## Probar localmente

Requisitos: Python 3.12 o posterior y Node.js 22.12 o posterior. Verificado con Python 3.14 y Node 22.

Desde esta carpeta:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python manage.py migrate
npm --prefix frontend ci
npm --prefix frontend run build
.venv/bin/python manage.py createsuperuser
.venv/bin/python manage.py runserver 127.0.0.1:8000
```

Abre http://127.0.0.1:8000. `createsuperuser` te pide el usuario, correo y contraseña del organizador. Inicia sesión con esa cuenta en la misma aplicación: aparecerá **Organizar evento**. No se incluye ninguna contraseña predeterminada en la base real.

La cuenta del organizador administra el evento; los trabajadores se registran desde **Crear mi cuenta**. Los trabajadores no tienen contraseña. La contraseña del administrador se guarda mediante el sistema de hash de Django. Las sesiones usan cookies HTTP-only y las escrituras requieren CSRF.

## Flujo de uso

1. El organizador configura nombre del evento, fecha de intercambio y presupuesto en soles (valor inicial editable: S/ 50).
2. Los trabajadores crean su cuenta con DNI, nombres y apellidos, y pueden empezar con un solo regalo; necesitarán los tres para entrar al sorteo. Cada casilla admite una descripción, un enlace HTTP/HTTPS, un monto en soles y una imagen, todos opcionales. Una casilla a medio llenar (por ejemplo, con enlace pero sin nombre) se rechaza indicando cuál es. A la derecha de **Mis regalos** cada trabajador ve la lista de inscritos (solo nombres; los pendientes aparecen como «Por confirmar»).
3. El organizador (o cualquier cuenta administradora) revisa cada inscripción y la **aprueba** o la **rechaza**. Mientras está pendiente, la persona puede ir subiendo sus regalos. Rechazar elimina la inscripción, sus regalos e imágenes y libera el DNI para registrarse de nuevo; a una persona aprobada primero hay que retirarle la aprobación, y nadie que ya esté en el sorteo puede ser retirado. Solo los aprobados participan del sorteo, proponen categorías y nominan. Un DNI único no verifica identidad: conocerlo permite entrar como ese trabajador. Las cuentas administrativas están excluidas del ingreso por DNI.
4. **Sorteo por rondas, con reglas y borrador.** En **Preparar el sorteo** el organizador puede añadir reglas: «no deben tocarse» (ninguna de las dos personas le regala a la otra) y «debe regalarle a» (una persona le regala obligatoriamente a otra). Luego pulsa **Previsualizar sorteo**: se genera un borrador que solo él ve (las parejas quedan ocultas tras **Ver parejas**, por si también participa), puede **Volver a sortear** cuantas veces quiera y lo **publica** cuando está conforme; solo entonces cada persona ve a su amigo secreto. Cada ronda forma un círculo nuevo solo con los aprobados que tienen sus tres regalos y aún no tienen amigo secreto: cada persona da y recibe exactamente un regalo, nadie se asigna a sí mismo y no hay parejas mutuas (salvo en una ronda de dos). Si las reglas «debe regalarle a» se cierran sobre sí mismas (por ejemplo, A le regala a B y B a A), esas personas juegan aparte en su propio círculo y el resto se sortea entre sí; si al separarlas quedara una sola persona, se explica en lugar de sortear. Las parejas publicadas nunca cambian, por eso las reglas solo pueden incluir a personas que aún no están en el sorteo. Una regla «debe regalarle a» espera a que ambas personas estén listas; cambiar una regla descarta el borrador, y si cambia quién está listo hay que volver a previsualizar. Si las reglas hacen imposible el sorteo, se explica en lugar de incumplirlas. Quien no tiene sus tres regalos queda en espera y entra en una ronda posterior; una sola persona nueva espera a otra, porque incluirla obligaría a cambiar la pareja de alguien. Si quedan aprobados sin sus tres regalos, **Sortear también a los que faltan** arma la ronda con todos los aprobados que aún no tienen amigo secreto, con las mismas reglas, borrador y publicación; el borrador indica que los incluye y **Volver a sortear** conserva esa elección.
5. Cada lista de regalos se puede editar hasta que su dueño entra al sorteo. Después, las casillas llenas quedan fijas porque su amigo secreto las está usando; las vacías (de quien entró sin completar su lista) todavía se pueden llenar. **Cerrar inscripciones** solo impide crear cuentas nuevas y se puede reabrir en cualquier momento. La aprobación no se puede retirar a quien ya está en el sorteo.
6. Cada participante consulta únicamente su destinatario, sus regalos y montos en **Mi amigo secreto**. Si la lista de su destinatario está vacía o incompleta, la página lo avisa. Si aún no tiene uno, la página explica el motivo: aprobación pendiente, regalos incompletos o espera de la próxima ronda. Los participantes no pueden consultar quién les regala. El panel de organización muestra quién está en el sorteo, quién está listo y a quién le faltan regalos, pero no las parejas. El responsable del servidor sí tiene acceso técnico a SQLite.
7. Los participantes proponen categorías y el organizador las aprueba. **Nominar es votar**: cada persona elige a un solo compañero por categoría (nunca a sí misma), y cada elección suma un voto a esa persona. Se puede elegir a alguien ya nominado. La elección es definitiva: repetirla no la duplica y cambiarla se rechaza. Los conteos no se muestran hasta publicar; el organizador ve cuántos votos lleva cada categoría, sin desglose.
8. El organizador publica los resultados: se cierran las nominaciones y aparecen los conteos y ganadores. Los empates comparten el premio; una categoría sin votos no tiene ganador. Retirar la aprobación de alguien antes de publicar elimina los votos que emitió y recibió.

Usa **Actualizar** para consultar cambios de otros participantes. La compra, envío y entrega del regalo se coordinan fuera de la aplicación. No se envían correos ni mensajes automáticos.

Las asignaciones son definitivas: no se admiten bajas de personas ya sorteadas. Para restablecer una contraseña, el organizador puede usar `/admin/`.

## Desarrollo del frontend

Deja Django ejecutándose en el puerto 8000 y, en otra terminal:

```sh
npm --prefix frontend run dev
```

Abre la dirección que indique Vite, normalmente http://127.0.0.1:5173/static/. Vite redirige `/api` y `/admin` a Django. Al terminar, ejecuta `npm --prefix frontend run build` para actualizar la interfaz que sirve Django.

## Datos y publicación

- `db.sqlite3` contiene cuentas, regalos, asignaciones y votos. Está excluido de Git. Conserva copias de respaldo.
- `SQLITE_PATH` permite usar otro archivo SQLite. Las pruebas de navegador usan archivos temporales independientes y no modifican la base real.
- Una instalación gestiona un evento. La base debe vivir en un disco persistente, en una sola instancia del servidor. Las transacciones SQLite IMMEDIATE y restricciones únicas protegen el sorteo y los votos frente a escrituras simultáneas.
- En producción se configura con variables de entorno: `DJANGO_DEBUG=0`, `DJANGO_SECRET_KEY` aleatoria, `DJANGO_ALLOWED_HOSTS` con tu dominio, `DJANGO_TRUST_X_FORWARDED_PROTO=1` solo detrás de un proxy que siempre reescribe esa cabecera, `DJANGO_STATIC_ROOT` y `DJANGO_MEDIA_ROOT` si los estáticos o las imágenes subidas deben quedar en otra carpeta. Un archivo `.env` no se carga automáticamente: lo lee el script de arranque.
- Para acceso público, añade limitación de intentos de inicio de sesión/registro en el servidor de entrada. El alta actual queda pendiente de verificación manual por el organizador.
- Las imágenes de regalo se validan al subirlas (JPG, PNG o WebP; máximo 5 MB y 50 megapíxeles), se enderezan según la cámara, se reducen a 1200 px y se guardan como WebP con nombre aleatorio y sin metadatos (los móviles incluyen la ubicación GPS). Se guardan en `MEDIA_ROOT` (`media/` por defecto o `DJANGO_MEDIA_ROOT`); quien conozca la dirección de una imagen puede verla. Al reemplazarla, quitarla o rechazar a la persona se borra el archivo. Los enlaces abren la página del producto; la aplicación no descarga sus contenidos. Las tipografías usan Google Fonts y cuentan con alternativas locales si no hay conexión.

## Publicación en CloudPanel

En producción en https://angel.ikoodev.com: sitio Python de CloudPanel cuyo Nginx hace de proxy hacia `127.0.0.1:8090`.

| Qué | Dónde (usuario `ikoodev-angel`) |
| --- | --- |
| Código (clon de GitHub) | `~/htdocs/angel.ikoodev.com` |
| Entorno Python | `~/ikoo-venv` |
| Base SQLite, fuera de la carpeta pública | `~/data/ikoo.sqlite3` |
| Imágenes de regalos (las sirve Nginx) | `~/htdocs/angel.ikoodev.com/media` |
| Variables y clave secreta (permiso 600) | `~/.ikoo.env` |
| Arranque y comandos de Django | `~/bin/ikoo-gunicorn`, `~/bin/ikoo-manage` |
| Proceso (supervisor) y registro | `angel-ikoo`, `~/logs/ikoo-gunicorn.log` |

El Nginx de CloudPanel sirve `.js`, `.css` e imágenes directamente desde la carpeta del sitio. Por eso `DJANGO_STATIC_ROOT` y `DJANGO_MEDIA_ROOT` apuntan a `static/` y `media/` dentro de ella (ambas fuera de Git). Haz copia de `media/` junto con la base.

Crear la cuenta del organizador (una vez). Si entraste como root:

```sh
sudo -u ikoodev-angel /home/ikoodev-angel/bin/ikoo-manage createsuperuser
```

Si ya eres `ikoodev-angel` (por ejemplo, después de `su ikoodev-angel`), sin `sudo`: `~/bin/ikoo-manage createsuperuser`. Usa un usuario distinto de tu DNI (por ejemplo `organizador`): el DNI queda libre para inscribirte también como participante desde **Crear mi cuenta**, y así organizas con una cuenta y participas con la otra.

Publicar una versión nueva después de `git push`:

```sh
sudo -u ikoodev-angel -H bash -lc 'cd ~/htdocs/angel.ikoodev.com && git pull --ff-only \
  && ~/ikoo-venv/bin/pip install -q -r requirements.txt \
  && npm --prefix frontend ci --no-audit --no-fund && npm --prefix frontend run build \
  && ~/bin/ikoo-manage migrate --noinput && ~/bin/ikoo-manage collectstatic --noinput'
supervisorctl restart angel-ikoo
```

Copia de seguridad de la base: `sudo -u ikoodev-angel sqlite3 /home/ikoodev-angel/data/ikoo.sqlite3 ".backup '/home/ikoodev-angel/backups/ikoo-$(date +%F).sqlite3'"`.

## Verificación

```sh
.venv/bin/python manage.py test
npm --prefix frontend test
npm --prefix frontend run build
```

Prueba completa de navegador (requiere Google Chrome):

```sh
cd frontend
npx playwright test
```

Playwright levanta un backend temporal en el puerto 8001, con base e imágenes en carpetas temporales, crea usuarios de prueba y recorre registro con nombres, lista de inscritos, aprobación, regalos con monto e imagen, sorteo, nominación como voto, resultados y nuevo inicio de sesión. Guarda capturas del inicio y de **Mis regalos** en `artifacts/` y comprueba que el contenido no desborde a 390 píxeles. La credencial en la configuración pertenece exclusivamente a esa base temporal.

## Calidad · ub-mode

Se aplicaron pruebas antes de implementar, refactorización, crapper, dryer y mutator. El registro y los límites de la validación están en [WORK_LOG.md](WORK_LOG.md).

Instala opcionalmente las herramientas:

```sh
.venv/bin/python -m pip install -r requirements-quality.txt
.venv/bin/python -m coverage run --source=exchange --omit='*/migrations/*,*/tests/*' manage.py test
.venv/bin/python -m coverage lcov -o target/coverage/python/lcov.info
.venv/bin/python scripts/quality.py crapper --use-existing-coverage --threshold 9 exchange/domain.py exchange/services.py exchange/forms.py exchange/http.py exchange/presentation.py exchange/views.py exchange/models.py
.venv/bin/python scripts/quality.py dryer --threshold 0.8 exchange/domain.py exchange/services.py exchange/forms.py exchange/http.py exchange/presentation.py exchange/views.py frontend/src
.venv/bin/python scripts/quality.py mutator --use-existing-coverage --test-command "'$(pwd)/.venv/bin/python' -m django test --settings=config.settings --verbosity=0" --max-workers 3 exchange/domain.py exchange/services.py
```

Para el frontend, desde `frontend/`:

```sh
npm run coverage
../.venv/bin/python ../scripts/quality.py crapper --use-existing-coverage --threshold 9 src
npm run format:check
```

`scripts/quality.py` adapta únicamente la carga de los analizadores empaquetados de tree-sitter para usarlos sin descargas adicionales. Mantiene intactos los cálculos de las tres herramientas. Los informes se guardan en `.metrics/` y `frontend/.metrics/`.

## Trabajadores de prueba

Ejecuta `.venv/bin/python manage.py seed_workers` con inscripciones y nominaciones abiertas, solo en bases de prueba. Crea cinco cuentas aprobadas con DNI ficticio `90000001` a `90000005`, nombres de demostración y tres regalos cada una. Los enlaces example.com son ilustrativos. El comando se puede repetir sin duplicar ni sobrescribir regalos editados. Las cuentas antiguas creadas sin nombre aparecen como «Trabajador NNNN».

## Selección de nominados

El selector de compañeros permite escribir para filtrar (ignorando tildes y mayúsculas), seleccionar con clic o flechas/Enter y limpiar la selección. El componente reutilizable está en `frontend/src/SearchSelect.jsx`. Es necesario seleccionar una opción; escribir texto sin seleccionarla no nomina a nadie.
