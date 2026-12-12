# Club Ciudad Gestión 0.5.0 · Demo para Windows x64

Descargá Club-Ciudad-Gestion-0.5.0-Windows-x64.exe en Releases. Ejecutá el asistente y abrí Club Ciudad Gestión desde Inicio. La compilación publicada está autofirmada para el piloto. Preferí ClubCiudad-Piloto-0.5.0.zip, que trae el instalador, el certificado público y la verificación manual. Revisá FIRMA.md antes de ejecutar. No instala certificados de confianza. Windows puede mostrar avisos. SHA-256 del verificador Verificar-Piloto.ps1 en el ZIP: 571FAF864F104410FE78CBB27CE8ACABAD12F2ACEDAE630D27A1E30220EC33F6. Usá solo datos ficticios. El sistema todavía no es apto para operación institucional.

## Selector de vista

Arriba a la derecha elegí Socio, Administración, Caja, Tesorería o Comisión. La pantalla y los enlaces de la derecha cambian juntos. El botón junto al selector pliega el menú y libera espacio. En celular, tocá ese botón para abrirlo sobre la pantalla. El selector organiza las tareas y el perfil de empleado controla los permisos simulados.

## Recorrido de mostrador

1. Con Ctrl+2 abrí Socios. En Nuevo socio elegí crear una familia con titular propio o vincular la ficha a una titularidad existente. Las cuentas anteriores a 0.4 conservan el grupo original. Los titulares quedan activos. Todavía no hay transferencia de titularidad.
2. Ctrl+K busca por nombre, número, referencia documental, categoría o actividad. Usá las flechas y Enter. En Familia revisá el saldo del grupo y abrí otra ficha.
3. En Legajo elegí Editar legajo. Cargá una imagen de prueba JPG o PNG de hasta 3 MB, una referencia ficticia, la verificación documental, el vencimiento del apto o una observación. Se conserva una miniatura. No se almacenan adjuntos documentales. Historial registra las operaciones nuevas.
4. En Legajo, Controlar ingreso simula un control deportivo. Baja, bloqueo, documentación pendiente, apto ausente o vencido y deuda vencida generan observaciones en ese orden. El vencimiento de hoy sigue vigente. Es una propuesta para discutir con el club. No controla molinetes.
5. En Cuenta, Simular plan de pago reparte todos los cargos disponibles en 2 a 12 cuotas sin interés. El primer vencimiento es editable. El resto respeta el día elegido o el último día del mes. Confirmar reemplaza los cargos, conserva sus referencias y excluye planes anteriores y órdenes en curso. No hay reversión automática.
6. En Tesorería revisá la liquidación mensual por grupo antes de emitir para todo el padrón activo. Con Ctrl+4 abrí caja y con Ctrl+5 practicá un cobro. No se mueve dinero real.
7. En Resumen, Dirección puede abrir Empleados, crear un perfil ficticio, marcar operaciones y deshabilitarlo. Seleccionalo en Perfil de prueba. El selector y los permisos simulan puestos de trabajo, sin autenticación real.
8. En Familia, Dirección puede abrir Vista web local. Durante diez minutos el navegador de la misma PC consulta los saldos y últimos cinco recibos de ese grupo cada diez segundos. Otra vista reemplaza la anterior. Recargar requiere abrirla de nuevo. Cerrá la pestaña al terminar.

## Datos y límites

La app guarda el estado en SQLite dentro del perfil de Windows e importa la copia local anterior al primer inicio. Conserva esa copia. La versión vieja no ve los cambios nuevos. Gestión permite exportar el estado en JSON, incluidas notas y miniaturas. No hay restauración automática. El piloto usa un registro JSON en SQLite y requiere ensayos de escala antes de cargar padrones grandes.

La vista local escucha en 127.0.0.1 únicamente mientras está habilitada. La web pública, la PWA, otros equipos y los teléfonos siguen independientes. Para producción restan servidor central con autenticación y permisos efectivos, protección de datos, copias restaurables, pruebas de concurrencia, revisión de las reglas del club e integración de cobros. Ver FIRMA.md antes de distribuir una versión firmada.

## Desarrollo

Con Node 24, ejecutá npm test en la raíz. En desktop ejecutá npm ci, npm test, npm start o npm run dist. El instalador se genera en dist. El ejecutable con --verify-install crea una base de prueba en un perfil temporal y verifica las vistas, el alta familiar, el plan, los accesos y permisos. El reporte ccba-desktop-verification.json queda en la carpeta temporal.
