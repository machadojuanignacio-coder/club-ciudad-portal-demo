# Portal de socios · Piloto de cobranzas

## Decisión que se propone al club

Autorizar un relevamiento con Administración, Tesorería y Sistemas, y una prueba con datos ficticios. Elegir un concepto de cobro de bajo volumen. Para habilitar dinero real, exigir una prueba contra el entorno de pruebas del proveedor, una conciliación supervisada y un responsable de soporte designado.

## Recorrido de cinco minutos

Usá una ventana privada nueva para empezar con los importes base. Las tres vistas comparten datos dentro del mismo navegador. Las operaciones del recorrido son simuladas.

1. Abrí [Mi familia](https://machadojuanignacio-coder.github.io/club-ciudad-portal-demo/#familia). Ana debe $40.500 y Leo $14.500. La deuda total es $55.000.
2. Abrí la cuenta de Leo, elegí Simular pago e iniciá la orden. Mostrá que sigue pendiente y que ese cargo queda bloqueado para un segundo intento.
3. Aprobá la orden demo. Mostrá el comprobante. La deuda familiar baja a $40.500.
4. Abrí [Tesorería demo](https://machadojuanignacio-coder.github.io/club-ciudad-portal-demo/#tesoreria). Hay dos recibos por $39.000 brutos, incluido un cobro anterior de Ana por $24.500.
5. Para Ana ingresá $500 de descuentos y $24.000 netos. Para Leo ingresá $300 y $14.100. Queda una diferencia de $100. Mostrá que el cierre está bloqueado.
6. Corregí el neto de Leo a $14.200. Cerrá el lote y descargá el CSV. El total es $39.000 brutos, $800 de descuentos y $38.200 netos. Los descuentos son ficticios.
7. En Revisar liquidación, generá las cuotas del mes siguiente. La familia recibe dos cargos por $39.000 y la deuda total pasa a $79.500.

## Información para pedir en la reunión

| Responsable | Material para el relevamiento | Decisión que habilita |
| --- | --- | --- |
| Administración | Exportación anonimizada con identificadores de socios, vínculos, categorías, bonificaciones, moras y saldos | Reproducir una liquidación y comparar importes por socio |
| Tesorería | Resumen anonimizado del procesador, extracto de acreditaciones, pagos de caja y modelo de cierre | Validar comisiones, diferencias, plazos y devoluciones |
| Sistemas | Inventario de accesos, integraciones, lectores, débitos y servicios de CleverSoft | Determinar qué se migra, qué se conserva y en qué orden |
| Contaduría | Circuito de comprobantes y asientos por concepto | Definir el tratamiento de pagos, ajustes y anulaciones |
| Comisión Directiva | Contrato, costos y condiciones de exportación y salida | Comparar costos de operación y acordar la continuidad del servicio |

## Criterios del piloto

- Confirmar la titularidad institucional de las cuentas y definir permisos de socio, familia, Caja, Tesorería y auditoría.
- Probar que cada adulto habilitado acceda solo a los integrantes autorizados. Registrar altas, bajas y cambios de vínculos.
- Validar pago aprobado, rechazo, demora, duplicado, devolución y contracargo. Verificar el saldo tras cada caso y conservar la trazabilidad de las correcciones.
- Conciliar por identificador y por importe el reporte del proveedor, los movimientos bancarios y los asientos. Resolver todas las diferencias y obtener la conformidad de Tesorería.
- Ensayar restauración y vuelta al sistema anterior con movimientos posteriores al corte. Definir quién atiende incidentes y quién lo reemplaza.

El cierre local agrupa comprobantes abiertos. La versión productiva requiere persistencia central, controles por rol, conciliación con registros externos y auditoría. Los reportes y archivos reales quedan en el entorno institucional privado.
