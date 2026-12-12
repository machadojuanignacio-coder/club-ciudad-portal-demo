param([switch]$Piloto)
$ErrorActionPreference = 'Stop'
$pin = 'EC051B7DD51FB748DBCC31F9F90F7A60F90FFC20597AC1F5AA79EE30F3926B3C'
$pilotSha1 = 'BE43B32AB2E9957D280C1C0088681551ABA3BABC'
$timestampUrl = 'http://timestamp.digicert.com'

function Get-Sha256Hex([byte[]]$bytes) {
  $sha = [Security.Cryptography.SHA256]::Create()
  try { return [BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-', '') }
  finally { $sha.Dispose() }
}

Set-Location $PSScriptRoot
$rawId = if ($Piloto) { $pilotSha1 } else { $env:CCBA_CERT_SHA1 }
$id = ($rawId -replace '\s', '').ToUpperInvariant()
if ($id -notmatch '^[A-F0-9]{40}$') { throw 'Falta CCBA_CERT_SHA1 con la huella del certificado de firma.' }

$cert = Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert | Where-Object Thumbprint -eq $id
if (!$cert -or !$cert.HasPrivateKey -or $cert.NotBefore -gt (Get-Date) -or $cert.NotAfter -le (Get-Date)) {
  throw 'Certificado no disponible para firmar o fuera de vigencia.'
}
if ($Piloto -and (Get-Sha256Hex $cert.RawData) -ne $pin) { throw 'Certificado del piloto no coincide con el pin SHA-256.' }
Write-Output $cert.Subject

npm --prefix .. test
if ($LASTEXITCODE) { throw 'Fallaron las pruebas del portal antes de compilar.' }
node prepare.cjs
if ($LASTEXITCODE) { throw 'Error preparando el portal.' }
node checks.mjs
if ($LASTEXITCODE) { throw 'Fallaron las pruebas de escritorio antes de compilar.' }

$dest = "dist-signed-" + [guid]::NewGuid().ToString('N')
& .\node_modules\.bin\electron-builder.cmd --win nsis --x64 --publish never "-c.directories.output=$dest" "-c.forceCodeSigning=true" "-c.win.signtoolOptions.certificateSha1=$id"
if ($LASTEXITCODE) { throw 'Error al generar la version firmada.' }

$pkg = Get-Content package.json -Raw -Encoding UTF8 | ConvertFrom-Json
$files = @("$dest\win-unpacked\$($pkg.productName).exe", "$dest\Club-Ciudad-Gestion-$($pkg.version)-Windows-x64.exe")
if ($Piloto) {
  $cer = Join-Path $dest 'ClubCiudad-Piloto.cer'
  Export-Certificate -Cert $cert -FilePath $cer -Type CERT | Out-Null
  if ((Get-FileHash -Algorithm SHA256 -LiteralPath $cer).Hash -ne $pin) { throw 'Certificado exportado incorrecto.' }
  python verify-pe.py @files
  if ($LASTEXITCODE) { throw 'Firma interna no verificada por LIEF.' }
}

foreach ($file in $files) {
  $signature = Get-AuthenticodeSignature -LiteralPath $file
  $allowedStatus = if ($Piloto) { @('Valid', 'UnknownError') } else { @('Valid') }
  if ($signature.Status -notin $allowedStatus -or !$signature.SignerCertificate -or !$signature.TimeStamperCertificate) {
    throw "No distribuir. Estado de firma ($($signature.Status)) o sello de tiempo incorrectos en $file"
  }
  if ($Piloto) {
    if ((Get-Sha256Hex $signature.SignerCertificate.RawData) -ne $pin) {
      throw "No distribuir. Firmante distinto al pin SHA-256 en $file"
    }
  } elseif ($signature.SignerCertificate.Thumbprint -ne $id) {
    throw "No distribuir. Firmante incorrecto en $file"
  }
}

if ($Piloto) {
  $manifest = Join-Path $dest 'actualizacion.json'
  $meta = [ordered]@{
    version = $pkg.version
    appId = $pkg.build.appId
    canal = 'piloto'
    emitido = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
    archivo = (Split-Path $files[1] -Leaf)
    sha256 = (Get-FileHash -Algorithm SHA256 -LiteralPath $files[1]).Hash
  }
  [IO.File]::WriteAllText((Join-Path $PWD $manifest), ($meta | ConvertTo-Json -Compress))
  $key = [Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($cert)
  try {
    $sig = $key.SignData([IO.File]::ReadAllBytes((Join-Path $PWD $manifest)), [Security.Cryptography.HashAlgorithmName]::SHA256, [Security.Cryptography.RSASignaturePadding]::Pkcs1)
    [IO.File]::WriteAllBytes((Join-Path $PWD "$manifest.sig"), $sig)
  } finally { $key.Dispose() }

  $verifier = Join-Path $dest 'Verificar-Piloto.ps1'
  Copy-Item Verificar-Piloto.ps1 $verifier
  $scriptSig = Set-AuthenticodeSignature -FilePath $verifier -Certificate $cert -HashAlgorithm SHA256 -TimestampServer $timestampUrl
  if ($scriptSig.Status -notin @('Valid', 'UnknownError') -or !$scriptSig.TimeStamperCertificate) {
    throw "No se pudo firmar Verificar-Piloto.ps1 ($($scriptSig.Status))"
  }

  & $verifier -PermitirReinstalacion
  $zip = Join-Path $dest "ClubCiudad-Piloto-$($pkg.version).zip"
  Compress-Archive -Path @($files[1], $cer, $manifest, "$manifest.sig", $verifier) -DestinationPath $zip -Force
  Get-FileHash -Algorithm SHA256 -LiteralPath @($files[1], $cer, $manifest, "$manifest.sig", $verifier, $zip)
  Write-Output "Paquete ZIP y firmas verificadas en $dest"
} else {
  Get-FileHash -Algorithm SHA256 -LiteralPath $files
  Write-Output "Firmas comerciales verificadas en $dest"
}
