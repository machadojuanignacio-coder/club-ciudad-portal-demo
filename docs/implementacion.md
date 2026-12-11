# Portal de socios propio para Club Ciudad

## Propuesta a la Comisión Directiva

Desarrollar un portal propio con estética Club Ciudad y un piloto de cobranzas acotado. Durante el piloto, Administración conserva una fuente oficial de saldos definida por escrito y controla la imputación de los cobros. La sustitución de CleverSoft se decide después de probar la migración, la conciliación y la continuidad operativa.

En la demo pública, el recorrido es **Mi cuenta → Simular pago → Iniciar pago demo → Aprobar, rechazar o cancelar**. Se pueden mostrar el saldo, el historial y el comprobante de ejemplo. Los datos son ficticios y se conservan en el navegador.

## Cobro real de una cuota

1. El socio ingresa y selecciona los cargos de un integrante que está autorizado a gestionar.
2. El servidor del club consulta el importe, verifica permisos y disponibilidad, y crea una orden interna con un identificador estable. Al reintentar la misma solicitud reutiliza la clave de idempotencia.
3. El servidor crea la orden en Mercado Pago Checkout Pro vía Orders con credenciales institucionales. La web abre el formulario alojado por Mercado Pago. El portal del club no almacena datos de tarjetas.
4. Mercado Pago envía una notificación HTTPS. El servidor valida su autenticidad, consulta la orden al proveedor y verifica la referencia, la moneda, el importe y el estado antes de registrar el cobro. El regreso del socio a la web solo muestra el estado conocido.
5. Una transacción de base de datos registra el cobro una sola vez, aplica la imputación a cargos y habilita la constancia de pago. Administración define qué comprobante fiscal corresponde por concepto.
6. Tesorería compara órdenes, cobros brutos, comisiones, devoluciones, contracargos y acreditaciones. Las diferencias quedan pendientes con motivo, responsable y trazabilidad.

En el piloto conviene cobrar un solo concepto y evitar publicar el mismo cargo por dos canales sin un mecanismo de bloqueo o conciliación acordado. Los débitos y mandatos existentes requieren un análisis aparte con el proveedor y Tesorería.

## Alcance por etapa

| Etapa | Alcance | Condición para pasar |
| --- | --- | --- |
| Relevamiento | Inventario de pantallas y tareas de Administración, Caja y Tesorería. Revisar contrato, exportaciones, facturación, débitos, turnos, accesos y sistemas vinculados. | Confirmar qué módulos usa el club, quién es responsable y qué datos se pueden exportar con historial. |
| Piloto | Ambiente de pruebas y validación con datos de ejemplo. Luego un concepto y un grupo acotado con autorización institucional, control diario y canal de soporte. | Probar aprobado, pendiente, rechazo, devolución, evento duplicado, monto incorrecto y conciliación. |
| Operación paralela | Comparar padrón, grupos familiares, saldos iniciales y cierres. Hacer un ensayo de migración y un cierre completo. | Administración y Tesorería firman la comparación y resuelven las diferencias. |
| Cambio de sistema | Importación final, fecha de corte, comunicación a socios, responsables de soporte y recuperación. | Probar restauración y reversión operativa. Acordar acceso histórico y condiciones de desvinculación. |

Si CleverSoft lleva el padrón o la cuenta corriente, pedir una muestra de exportación de socios, familias, categorías, cargos, ajustes, saldos, recibos y pagos con sus identificadores. Agregar reservas, inscripciones, accesos y otros módulos solo si el relevamiento confirma su uso. Pedir además el formato de movimientos que necesita el sistema contable vigente.

## Infraestructura y responsabilidades

- La PWA puede seguir siendo el frontend. El backend productivo necesita un proyecto separado con autenticación, base de datos, API y un endpoint de notificaciones. El navegador consume datos según los permisos de socio, familia, Caja, Tesorería y Administración.
- El club conserva las cuentas del procesador y del alojamiento, el dominio, el repositorio y el acceso de respaldo. El proyecto puede ser dirigido por UGI con responsables técnicos y administrativos identificados.
- Antes de subir el padrón, validar permisos por grupo familiar, registro de cambios de Caja y Administración, backups restaurables, acceso de emergencia y atención de incidentes.
- Comparar costo actual, comisiones de cobro, plazos de acreditación, alojamiento, soporte, migración y mantenimiento. Usar un volumen mensual real del club y las condiciones de su cuenta institucional.

## Referencias

- [Checkout Pro vía Orders](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/overview)
- [Notificaciones de pago](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/notifications)
- [Costos de Checkout](https://www.mercadopago.com.ar/herramientas-para-vender/check-out)
- [Comprobantes de ARCA](https://www.arca.gob.ar/facturacion/comprobantes/fe-vs-cf.asp)
- [Obligaciones de los responsables de bases de datos personales](https://www.argentina.gob.ar/aaip/datospersonales/responsables/obligaciones)
