param([version]$VersionActual)
$ErrorActionPreference='Stop'
$pin='EC051B7DD51FB748DBCC31F9F90F7A60F90FFC20597AC1F5AA79EE30F3926B3C'
$cer=Join-Path $PSScriptRoot 'ClubCiudad-Piloto.cer'
if((Get-FileHash -LiteralPath $cer).Hash -ne $pin){throw 'Certificado diferente al del piloto'}
$cert=[Security.Cryptography.X509Certificates.X509Certificate2]::new($cer)
if((Get-Date) -lt $cert.NotBefore -or (Get-Date) -gt $cert.NotAfter){throw 'Fuera de vigencia'}
$path=Join-Path $PSScriptRoot 'actualizacion.json'
$body=[IO.File]::ReadAllBytes($path)
$sig=[IO.File]::ReadAllBytes("$path.sig")
$key=[Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPublicKey($cert)
try{
  if(!$key.VerifyData($body,$sig,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)){throw 'Manifiesto no autentico'}
}finally{$key.Dispose()}
$meta=[Text.Encoding]::UTF8.GetString($body)|ConvertFrom-Json
if($meta.version -notmatch '^\d+\.\d+\.\d+$' -or $meta.archivo -ne "Club-Ciudad-Gestion-$($meta.version)-Windows-x64.exe"){throw 'Version incorrecta'}
if($VersionActual -and [version]$meta.version -le $VersionActual){throw 'La version no es mas reciente'}
$exe=Join-Path $PSScriptRoot $meta.archivo
if((Get-FileHash -LiteralPath $exe).Hash -ne $meta.sha256){throw 'Instalador modificado o incompleto'}
$auth=Get-AuthenticodeSignature -LiteralPath $exe
if($auth.SignerCertificate.Thumbprint -ne $cert.Thumbprint -or !$auth.TimeStamperCertificate){throw 'Editor o sello incorrecto'}
Write-Output "Manifiesto e instalador verificados. Version $($meta.version). Confianza de Windows: $($auth.Status). No se instalo nada."
