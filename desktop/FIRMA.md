# Firma interna del piloto

La versión Windows 0.5.0 usa una identidad de prueba autofirmada, sin validación institucional externa. La clave RSA de 3072 bits es no exportable y reside en el almacén personal del usuario de compilación de Juan-M. Su vencimiento es el 12 de diciembre de 2028. La pérdida del perfil exige renovar la identidad. Planificar la rotación antes de esa fecha. La clave no exportable aún puede ser utilizada por procesos del mismo usuario. No ejecutar código ajeno con ese perfil.

## Comprobar el paquete en una PC

1. Descargá el instalador, ClubCiudad-Piloto.cer, actualizacion.json, actualizacion.json.sig y Verificar-Piloto.ps1 de la misma publicación. La versión ZIP los incluye juntos. Extraelos en una carpeta nueva.
2. Antes de ejecutar el verificador, contrastá su contenido y su hash con una copia conocida por otro canal. La huella SHA-256 del certificado público en formato DER debe ser EC051B7DD51FB748DBCC31F9F90F7A60F90FFC20597AC1F5AA79EE30F3926B3C.
3. En PowerShell desde esa carpeta ejecutá .\Verificar-Piloto.ps1 -VersionActual 0.4.0 si venís de esa versión. Usá el número realmente instalado o, para la primera instalación, omití el parámetro. Si las políticas del equipo bloquean scripts, consultá al responsable de sistemas. El verificador no instala, descarga ni cambia permisos. Comprueba la firma RSA del manifiesto, la versión, el hash del instalador y la identidad del firmante.
4. Si el archivo fue alterado o la verificación falla, detené la instalación. Un estado de confianza UnknownError puede aparecer cuando la raíz es desconocida. Consultá Propiedades, Firmas digitales para ver el motivo. El certificado incluido no debe incorporarse automáticamente a las raíces de confianza. El área de sistemas debe evaluar la confianza del editor y autorizar el piloto en los puestos elegidos. SmartScreen puede seguir alertando.

## Compilar

En desktop con Node 24 y Python 3.12 con lief 1.0.0 disponible, ejecutar npm ci, npm test y .\firma.ps1 -Piloto en la PC de desarrollo. El proceso usa Authenticode SHA-256 con sello de tiempo y verifica las firmas de los dos ejecutables con LIEF sin cambiar la confianza de Windows. Solo compartir los cinco archivos indicados. La edición comercial conserva el comando npm run dist:signed con CCBA_CERT_SHA1 configurada y exige confianza válida en Windows. No mezclar la compilación interna con npm run dist, que genera una demo sin firma.

La actualización es manual. Para producción restan el alta del editor institucional, una política de distribución y revocación, la validación del equipo de sistemas y una prueba en un equipo limpio.
