# Club Ciudad Gestión para Windows · 0.1.0

El escritorio es el punto de entrada administrativo del proyecto. Incluye el portal en el instalador y abre la vista de gestión. Las vistas web y PWA siguen disponibles desde la publicación de GitHub Pages.

## Instalación

En Windows x64, descargá Club-Ciudad-Gestion-0.1.0-Windows-x64.exe desde la sección Releases del repositorio. Ejecutá el asistente, seleccioná la carpeta y abrí Club Ciudad Gestión desde Inicio. La desinstalación se realiza en Aplicaciones instaladas de Windows. Esta compilación de prueba carece de firma digital.

## Operación de prueba

- Ctrl+1 abre el resumen. Ctrl+2 abre el padrón familiar. Ctrl+3 abre actividades.
- Ctrl+4 permite abrir un turno. Ctrl+5 permite registrar el cobro simulado.
- Ctrl+6 abre Tesorería. Ctrl+7 muestra auditoría. Ctrl+8 abre Comisión. Ctrl+9 permite revisar la vista del socio.
- Gestión permite imprimir y exportar los datos locales de la demo en JSON. La exportación es de consulta y no incluye restauración automática.

Usá datos ficticios. Los cambios se guardan por usuario de Windows en el perfil local de la aplicación. Esta versión funciona sin conexión para las operaciones simuladas. Abrir los enlaces externos requiere internet. La web, los celulares y las otras PC tienen almacenamientos independientes. Los perfiles de empleado sirven para demostrar permisos. La operación institucional requiere una base central y autenticación con permisos aplicados en el servidor.

## Compilación

Desde la raíz ejecutá npm test. En desktop ejecutá npm ci y luego npm run dist. El instalador queda en desktop/dist. Para probar el programa antes de empaquetar ejecutá npm start en desktop. El parámetro --verify-install del ejecutable inicia una prueba aislada de nueve vistas y escribe ccba-desktop-verification.json en la carpeta temporal.
