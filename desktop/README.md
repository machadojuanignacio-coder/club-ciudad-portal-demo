# Club Ciudad Gestión para Windows · 0.3.0

El escritorio es el punto de entrada administrativo del proyecto. Incluye el portal en el instalador y abre la vista de gestión. Las vistas web y PWA siguen disponibles desde la publicación de GitHub Pages.

## Instalación

En Windows x64, descargá Club-Ciudad-Gestion-0.3.0-Windows-x64.exe desde la sección Releases del repositorio. Ejecutá el asistente, seleccioná la carpeta y abrí Club Ciudad Gestión desde Inicio. La desinstalación se realiza en Aplicaciones instaladas de Windows. Esta compilación de prueba carece de firma digital.

## Padrón de escritorio

Con Ctrl+K buscá por nombre, número, categoría o actividad. Enter abre el primer resultado. Con las flechas recorré las filas y con Enter elegí otra ficha. Podés ordenar por saldo, deuda vencida o fecha. Desde el resumen, hacé clic en los totales para ver los casos correspondientes.

Resumen muestra el último recibo, el saldo disponible para cobrar, los pagos en proceso, la titular, las actividades y el próximo turno. Familia permite cambiar de ficha y ver el saldo del grupo. La demo contiene una única familia ficticia. Todos los integrantes nuevos se agregan a ella. El saldo familiar incluye las bajas con deuda. Para simular un cobro, abrí turno con Ctrl+4, volvé al padrón y elegí Cobrar en la ficha del socio. Revisá titular, conceptos e importe antes de confirmar.

## Operación de prueba

- Ctrl+1 abre el resumen. Ctrl+2 abre el padrón de socios. Ctrl+3 abre actividades.
- Ctrl+4 permite abrir un turno. Ctrl+5 permite registrar el cobro simulado.
- Ctrl+6 abre Tesorería. Ctrl+7 muestra auditoría. Ctrl+8 abre Comisión. Ctrl+9 permite revisar la vista del socio.
- Gestión permite imprimir y exportar los datos locales de la demo en JSON. La exportación es de consulta y no incluye restauración automática.

Usá datos ficticios. Los cambios se guardan por usuario de Windows en el perfil local de la aplicación. Esta versión funciona sin conexión para las operaciones simuladas. Abrir los enlaces externos requiere internet. La web, los celulares y las otras PC tienen almacenamientos independientes. Los perfiles de empleado sirven para demostrar permisos. La operación institucional requiere una base central y autenticación con permisos aplicados en el servidor.

## Compilación

Desde la raíz ejecutá npm test. En desktop ejecutá npm ci y luego npm run dist. El instalador queda en desktop/dist. Para probar el programa antes de empaquetar ejecutá npm start en desktop. El parámetro --verify-install del ejecutable inicia una prueba aislada de nueve vistas y escribe ccba-desktop-verification.json en la carpeta temporal.
