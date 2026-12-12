# Club Ciudad · Portal de socios

Primera versión funcional para navegador y como aplicación web instalable (PWA). Usa el escudo C.C.B.A. recortado del archivo compartido «Escudo C.C.B.A. y Muni360.png». El diseño toma de Muni360 el celeste claro, las superficies redondeadas y la navegación adaptada al dispositivo.

## Carpeta de trabajo

Abrí Gestion Muni en VS Code o Antigravity. El código del Portal de socios está en `public/` y la aplicación Club Ciudad Gestión para Windows se prepara en `desktop/`.

- Windows 0.5.1. El instalador firmado del piloto y sus archivos de verificación están en `entregables/Windows/`.
- Portal de socios 0.5.1. Abrí `entregables/Web/Portal-Socios-0.5.1.html` para ver la demo. El ZIP web contiene los archivos para servir el portal. Para probar el modo instalable de navegador, ejecutá `npm start` en la raíz.
- Datos locales de Windows. Las copias del perfil están en `respaldos/`. Los entregables y las copias del perfil quedan fuera de Git.

## Abrir y probar

Requiere Node.js 20 o superior. El proyecto funciona sin instalar paquetes.

```sh
npm start
npm test
```

Abrí <http://127.0.0.1:4173>. Para servirlo en un alojamiento estático, la raíz publicable es `public/`. La instalación y la caché offline requieren HTTPS o localhost. En computadoras y Android, usá la opción de instalación del navegador. En iPhone, usá Safari y «Agregar a inicio». La carcasa queda disponible sin conexión luego de una primera carga completa. El portal oficial requiere conexión.

Para generar una versión de consulta que se abre como archivo HTML, ejecutá `node scripts/build-preview.mjs`. La instalación y el modo offline por caché se comprueban con la versión servida.

## Funciones disponibles

| Sección | Demostración incluida |
| --- | --- |
| Mi cuenta | Cuotas, saldo, vencimientos, selección de cargos y simulación de pago total o parcial |
| Comprobantes | Historial, detalle imprimible y exportación CSV |
| Pagos online | Consulta de operaciones registradas en la demo |
| Actividades | Catálogo, horarios, arancel mensual y preparación del pago de una actividad inscripta |
| Mis inscripciones | Altas y bajas de ejemplo por integrante |
| Turnos e invitados | Filtro por instalación, reserva, invitado opcional, cancelación y exportación a calendario |
| Débito automático | Consulta del estado y simulación de adhesión o baja |
| Noticias | Listado, detalle y favoritos por integrante |
| Avisos | Bandeja, contador de pendientes y preferencias |
| Perfil | Cambio local de datos de ejemplo y enlace oficial para la contraseña |
| Inicio | Selector de integrantes, estado de cuenta, próximo turno, búsqueda y accesos rápidos |

## Código e integración

- `public/data.js` reúne datos ficticios, novedades de muestra y rutas verificadas del portal vigente.
- `public/domain.js` contiene reglas de demostración para pagos, aranceles, turnos, búsquedas y exportaciones.
- `public/ui.js` renderiza las secciones y sus accesos al portal oficial.
- `public/app.js` maneja navegación, diálogos, almacenamiento local e instalación.
- `public/sw.js` cachea únicamente archivos propios de la aplicación. Al actualizar la lista de archivos o el contenido de una publicación, incrementá su versión de caché.

La demo mantiene los datos de ejemplo en el navegador y no solicita contraseña, medio de pago ni credenciales de socio. Los enlaces al portal vigente abren la gestión real en otra pestaña. El sistema vigente y el sitio del club quedan fuera de este proyecto.

Para operar con datos reales hace falta documentación y acceso autorizado de CleverSoft para autenticación, socios y grupo familiar, movimientos y pagos, turnos e inscripciones. La integración debe resolverse del lado del servidor con sesiones y permisos por integrante. El servidor integrador debe aplicar idempotencia a pagos y reservas y registrar el resultado que confirma el proveedor. El almacenamiento del navegador de esta demo solo sirve para los ejemplos locales.

## Pruebas

`npm test` cubre aislamiento entre integrantes, selección inconsistente y duplicación de pagos, disponibilidad y cancelación de turnos, aranceles mensuales, formatos de fecha, búsqueda y accesos verificados. `server.mjs` está pensado para abrir el proyecto localmente. La app puede alojarse como archivos estáticos.

## Publicación de la demo

GitHub Pages publica la carpeta public/ cuando un push llega a main y pasan las pruebas. En VS Code se puede editar el proyecto, ejecutar npm test en la terminal y usar Control de código fuente para confirmar y subir los cambios. La página de Actions muestra el estado de cada publicación.
