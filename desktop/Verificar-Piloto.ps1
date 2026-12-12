param(
  [string]$VersionActual,
  [switch]$PermitirReinstalacion
)
$ErrorActionPreference = 'Stop'
$pin = 'EC051B7DD51FB748DBCC31F9F90F7A60F90FFC20597AC1F5AA79EE30F3926B3C'
$expectedAppId = 'ar.clubciudad.demo.gestion'

function Get-Sha256Hex([byte[]]$bytes) {
  $sha = [Security.Cryptography.SHA256]::Create()
  try { return [BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-', '') }
  finally { $sha.Dispose() }
}

function Parse-SemVer([string]$text) {
  $clean = $text.Trim()
  if ($clean -match '^\d+\.\d+$') { $clean = "$clean.0" }
  if ($clean -notmatch '^\d+\.\d+\.\d+$') { throw "Formato de version invalido: $text (usa X.Y.Z)" }
  return [version]$clean
}

function Get-InstalledVersion {
  $paths = @(
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
  )
  foreach ($p in $paths) {
    $item = Get-ItemProperty -Path $p -ErrorAction SilentlyContinue |
      Where-Object { $_.DisplayName -like 'Club Ciudad Gesti*n*' -and $_.DisplayVersion -match '^(\d+\.\d+\.\d+)' } |
      Select-Object -First 1
    if ($item -and $item.DisplayVersion -match '^(\d+\.\d+\.\d+)') {
      return [version]$Matches[1]
    }
  }
  return $null
}

$cer = Join-Path $PSScriptRoot 'ClubCiudad-Piloto.cer'
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $cer).Hash -ne $pin) { throw 'Certificado diferente al del piloto' }
$cert = [Security.Cryptography.X509Certificates.X509Certificate2]::new($cer)

$path = Join-Path $PSScriptRoot 'actualizacion.json'
$body = [IO.File]::ReadAllBytes($path)
$sig = [IO.File]::ReadAllBytes("$path.sig")
$key = [Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPublicKey($cert)
try {
  if (!$key.VerifyData($body, $sig, [Security.Cryptography.HashAlgorithmName]::SHA256, [Security.Cryptography.RSASignaturePadding]::Pkcs1)) {
    throw 'Manifiesto no autentico'
  }
} finally { $key.Dispose() }

$meta = [Text.Encoding]::UTF8.GetString($body) | ConvertFrom-Json
if ($meta.version -notmatch '^\d+\.\d+\.\d+$' -or $meta.archivo -ne "Club-Ciudad-Gestion-$($meta.version)-Windows-x64.exe") {
  throw 'Version o nombre de instalador incorrectos en el manifiesto'
}
if ($meta.appId -and $meta.appId -ne $expectedAppId) { throw 'Identificador de aplicacion incorrecto en el manifiesto' }
if ($meta.canal -and $meta.canal -ne 'piloto') { throw 'Canal de distribucion inesperado en el manifiesto' }

$installed = if ($VersionActual) { Parse-SemVer $VersionActual } else { Get-InstalledVersion }
$targetVersion = [version]$meta.version
if ($installed) {
  if ($targetVersion -lt $installed) { throw "Downgrade bloqueado: instalada $installed, paquete $targetVersion" }
  if (-not $PermitirReinstalacion -and $targetVersion -eq $installed) {
    throw "La version $targetVersion ya esta instalada. Usa -PermitirReinstalacion para validar el mismo paquete."
  }
}

$exe = Join-Path $PSScriptRoot $meta.archivo
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $exe).Hash -ne $meta.sha256) {
  throw 'Instalador modificado o incompleto'
}

$auth = Get-AuthenticodeSignature -LiteralPath $exe
if ($auth.Status -notin @('Valid', 'UnknownError')) {
  throw "Firma Authenticode rechazada ($($auth.Status)): $($auth.StatusMessage)"
}
if (!$auth.SignerCertificate -or !$auth.TimeStamperCertificate) {
  throw 'Falta el firmante o el sello de tiempo en el instalador'
}
$signerPin = Get-Sha256Hex $auth.SignerCertificate.RawData
if ($signerPin -ne $pin) { throw 'El firmante del instalador no coincide con el certificado del piloto' }
if ((Get-Date) -lt $cert.NotBefore -or ((Get-Date) -gt $cert.NotAfter -and !$auth.TimeStamperCertificate)) {
  throw 'Certificado fuera de vigencia'
}

$origen = if ($VersionActual) { "VersionActual=$installed" } elseif ($installed) { "detectada=$installed" } else { 'primera instalacion' }
Write-Output "Manifiesto e instalador verificados. Version $($meta.version) ($origen). Confianza de Windows: $($auth.Status). No se instalo nada."
