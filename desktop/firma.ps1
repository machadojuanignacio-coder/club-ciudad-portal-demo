param([switch]$Piloto)
$ErrorActionPreference = 'Stop'
$pin='EC051B7DD51FB748DBCC31F9F90F7A60F90FFC20597AC1F5AA79EE30F3926B3C'
if($Piloto){$env:CCBA_CERT_SHA1='BE43B32AB2E9957D280C1C0088681551ABA3BABC'}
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
if($Piloto){
  $cer=Join-Path $dest 'ClubCiudad-Piloto.cer'
  Export-Certificate -Cert $cert -FilePath $cer -Type CERT | Out-Null
  if((Get-FileHash $cer).Hash -ne $pin){throw 'Certificado incorrecto'}
  python verify-pe.py @files
  if($LASTEXITCODE){throw 'Firma interna no verificada'}
}
foreach ($file in $files) {
  $signature = Get-AuthenticodeSignature -LiteralPath $file
  if ((!$Piloto -and $signature.Status -ne 'Valid') -or $signature.SignerCertificate.Thumbprint -ne $id -or !$signature.TimeStamperCertificate) {
    throw "No distribuir. Firma o sello de tiempo incorrectos en $file"
  }
}
if($Piloto){
  $manifest=Join-Path $dest 'actualizacion.json'
  $meta=[ordered]@{version=$pkg.version;archivo=(Split-Path $files[1] -Leaf);sha256=(Get-FileHash $files[1]).Hash}
  [IO.File]::WriteAllText((Join-Path $PWD $manifest),($meta|ConvertTo-Json -Compress))
  $key=[Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($cert)
  try{
    $sig=$key.SignData([IO.File]::ReadAllBytes((Join-Path $PWD $manifest)),[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
    [IO.File]::WriteAllBytes((Join-Path $PWD "$manifest.sig"),$sig)
  }finally{$key.Dispose()}
  Copy-Item Verificar-Piloto.ps1 $dest
  & "$dest\Verificar-Piloto.ps1"
}
Get-FileHash -Algorithm SHA256 -LiteralPath $files
Write-Output "Firmas verificadas en $dest"
