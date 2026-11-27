# Gera squarecloud-deploy.zip para a Square Cloud (Linux), com caminhos "/" e pastas registradas.
# Leva o bot pronto (dist/), o site servido pelo bot (web/), package.json, package-lock.json,
# squarecloud.app e, se existir, o .env. Nunca leva data/ (banco de produção).
#
# Uso:
#   .\scripts\build-squarecloud-zip.ps1
# Para atualizar o bot no ar, envie o zip pelo "Commit" do app que já existe (não crie um app novo:
# app novo começa sem data/ e com banco vazio).

$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$zipPath = Join-Path $root "squarecloud-deploy.zip"

if (-not (Test-Path (Join-Path $root "dist\index.js"))) {
  Write-Host "ERRO: dist/index.js nao encontrado." -ForegroundColor Red
  exit 1
}
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }

$itens = @("dist", "web", "package.json", "package-lock.json", "squarecloud.app", "tsconfig.json", ".env") |
  Where-Object { Test-Path (Join-Path $root $_) }

Push-Location $root
& "$env:WINDIR\System32\tar.exe" -a -c -f $zipPath @itens
$codigo = $LASTEXITCODE
Pop-Location
if ($codigo -ne 0) {
  Write-Host "ERRO: falha ao gerar o zip." -ForegroundColor Red
  exit 1
}

if ($itens -notcontains ".env") {
  Write-Host "Aviso: .env nao encontrado; configure as variaveis no painel da Square Cloud." -ForegroundColor Yellow
}
Write-Host "OK: $zipPath" -ForegroundColor Green
