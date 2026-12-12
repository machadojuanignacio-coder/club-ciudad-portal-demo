$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$id = ($env:CCBA_CERT_SHA1 -replace '\s','').ToUpperInvariant()
if ($id -notmatch '^[A-F0-9]{40}$') {throw 'Falta CCBA_CERT_SHA1 con la huella del certificado de firma.'}
$cert = Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert | Where-Object Thumbprint -eq $id
if (!$cert -or !$cert.HasPrivateKey -or $cert.NotBefore -gt (Get-Date) -or $cert.NotAfter -le (Get-Date)) {
  throw 'Certificado no disponible para firmar o fuera de vigencia.'
}
Write-Output $cert.Subject
node prepare.cjs
if ($LASTEXITCODE) {throw 'Error preparando el portal'}
$dest = "dist-signed-" + [guid]::NewGuid().ToString('N')
& .\node_modules\.bin\electron-builder.cmd --win nsis --x64 --publish never "-c.directories.output=$dest" "-c.forceCodeSigning=true" "-c.win.signtoolOptions.certificateSha1=$id"
if ($LASTEXITCODE) {throw 'Error al generar la version firmada'}
$pkg = Get-Content package.json -Raw -Encoding UTF8 | ConvertFrom-Json
$files = @("$dest\win-unpacked\$($pkg.productName).exe","$dest\Club-Ciudad-Gestion-$($pkg.version)-Windows-x64.exe")
foreach ($file in $files) {
  $signature = Get-AuthenticodeSignature -LiteralPath $file
  if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Thumbprint -ne $id -or !$signature.TimeStamperCertificate) {
    throw "No distribuir. Firma o sello de tiempo incorrectos en $file"
  }
}
Get-FileHash -Algorithm SHA256 -LiteralPath $files
Write-Output "Firmas verificadas en $dest"
