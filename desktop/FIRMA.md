# Firma de Club Ciudad Gestión en Windows

La demo 0.3.0 se distribuye sin firma. El proceso firmado es independiente y requiere validar la identidad del editor. Elegir al responsable del software antes de comprar. Para publicar a nombre del club se necesita su autorización y un certificado de firma de código para organización. Para publicar como persona, usar uno individual. Confirmar con el proveedor si valida al solicitante en Argentina y qué documentación exige.

1. Configurar el dispositivo o proveedor de claves de Windows con el certificado de firma de código. Para SSL.com eSigner, revisar eSigner CKA en https://www.ssl.com/downloads/ y comprobar que el certificado aparece en el almacén personal del usuario que compila.
2. En PowerShell, desde desktop, ejecutar npm.cmd ci. Revisar los certificados disponibles con Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert y verificar entidad y vigencia. La huella SHA1 identifica el certificado en el almacén.
3. Asignar la huella pública a $env:CCBA_CERT_SHA1 en esa sesión y ejecutar npm.cmd run dist:signed. Autorizar la operación con el proveedor. Nunca copiar claves privadas, PIN ni códigos de verificación al repositorio.
4. Exigir salida 0 y verificación de ambas firmas con sello de tiempo. Si falla, descartar la carpeta dist-signed correspondiente. Conservar los hashes. Probar el instalador firmado en una máquina limpia y comprobar en Propiedades el editor antes de publicar. Usar solo el instalador de esa carpeta verificada.

La ruta sin credenciales se probó para confirmar que se interrumpe. La emisión, integración con el proveedor y verificación positiva quedan pendientes. No hay publicación automática. Microsoft SmartScreen puede seguir mostrando advertencias con archivos nuevos.

Referencias

- https://www.ssl.com/es/products/software-integrity/signing-service/
- https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation
