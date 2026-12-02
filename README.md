# IKOO · Navidad

Aplicación interna de intercambio navideño y premios del equipo. Python/Django en el backend, React/Vite en el frontend y SQLite. Cada trabajador se registra e ingresa solo con su DNI de 8 dígitos. El administrador usa usuario y contraseña.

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
2. Los trabajadores crean una cuenta solo con su DNI, y guardan sus tres alternativas de regalo. Cada una admite una descripción y un enlace HTTP/HTTPS opcionales.
3. El organizador verifica cada cuenta y aprueba una por trabajador. Solo los aprobados participan del sorteo, proponen categorías, nominan y votan. Un DNI único no verifica identidad: conocerlo permite entrar como ese trabajador. Las cuentas administrativas están excluidas del ingreso por DNI.
4. Antes del sorteo, todos los aprobados deben tener tres regalos. Se cierran inscripciones y se ejecuta el sorteo. Es definitivo: cada persona da y recibe exactamente un regalo; nadie se asigna a sí mismo. Funciona con cantidades pares e impares, desde dos personas.
5. Cada participante consulta únicamente su destinatario y sus regalos en **Mi amigo secreto**. Los participantes no pueden consultar quién les regala. El panel de organización tampoco muestra la lista de asignaciones. El responsable del servidor sí tiene acceso técnico a SQLite.
6. Los participantes proponen categorías; el organizador las aprueba y después se nominan compañeros. Al abrir la votación, las categorías, las nominaciones y la aprobación de participantes quedan bloqueadas.
7. Cada trabajador puede votar una vez por categoría, sin votar por sí mismo. Reintentar el mismo voto no lo duplica; intentar cambiarlo se rechaza. Los votos individuales no se publican.
8. El organizador publica los resultados: se cierran los votos y aparecen los conteos y ganadores. Los empates comparten el premio; una categoría sin votos no tiene ganador.

Usa **Actualizar** para consultar cambios de otros participantes. La compra, envío y entrega del regalo se coordinan fuera de la aplicación. No se envían correos ni mensajes automáticos.

Solo se reabren inscripciones antes de realizar el sorteo. Una vez sorteado, no se admiten bajas ni cambios en la lista. Para restablecer una contraseña, el organizador puede usar `/admin/`.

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
- Esta entrega se ejecuta localmente. Para publicarla se necesita un servidor WSGI, HTTPS y servir los archivos estáticos generados con `collectstatic`. Configura `DJANGO_DEBUG=0`, `DJANGO_SECRET_KEY` aleatoria y `DJANGO_ALLOWED_HOSTS` con tu dominio. Los valores se leen del entorno; un archivo `.env` no se carga automáticamente.
- Para acceso público, añade limitación de intentos de inicio de sesión/registro en el servidor de entrada. El alta actual queda pendiente de verificación manual por el organizador.
- Los enlaces abren la página del producto; la aplicación no descarga sus contenidos. Las tipografías usan Google Fonts y cuentan con alternativas locales si no hay conexión.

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

Playwright levanta un backend temporal en el puerto 8001, crea usuarios de prueba y recorre registro, aprobación, regalos, sorteo, nominaciones, voto, resultados y nuevo inicio de sesión. Guarda capturas en `artifacts/` y comprueba que el contenido no desborde a 390 píxeles. La credencial en la configuración pertenece exclusivamente a esa base temporal.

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

Ejecuta `.venv/bin/python manage.py seed_workers` con inscripciones y nominaciones abiertas. Crea cinco cuentas aprobadas con DNI ficticio `90000001` a `90000005`, nombres de demostración y tres regalos cada una. Los enlaces example.com son ilustrativos. El comando se puede repetir sin duplicar ni sobrescribir regalos editados. Las cuentas normales no piden nombres y aparecen con un identificador «Trabajador NNNN».

## Selección de nominados

El selector de compañeros permite escribir para filtrar (ignorando tildes y mayúsculas), seleccionar con clic o flechas/Enter y limpiar la selección. El componente reutilizable está en `frontend/src/SearchSelect.jsx`. Es necesario seleccionar una opción; escribir texto sin seleccionarla no nomina a nadie.
