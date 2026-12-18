#requires -Version 5.1
[CmdletBinding()]
param(
    [switch]$Apply,
    [string]$CertificatePath = (Join-Path $HOME 'Downloads/prod-ca-2021.crt')
)

$ErrorActionPreference = 'Stop'
if ($PSVersionTable.PSVersion.Major -lt 7) {
    $runtime = Get-Command pwsh.exe -ErrorAction SilentlyContinue
    $runtimePath = if ($runtime) { $runtime.Source } else { $null }
    if (-not $runtimePath) {
        $package = Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' |
            Sort-Object Version -Descending | Select-Object -First 1
        if ($package) { $runtimePath = Join-Path $package.InstallLocation 'dependencies/native/powershell/pwsh.exe' }
    }
    if (-not $runtimePath -or -not (Test-Path -LiteralPath $runtimePath)) {
        throw 'No se encontro PowerShell 7 ni el runtime oficial de Codex Desktop.'
    }
    $forward = @('-NoLogo', '-NoProfile', '-File', $PSCommandPath, '-CertificatePath', $CertificatePath)
    if ($Apply) { $forward += '-Apply' }
    & $runtimePath @forward
    exit $LASTEXITCODE
}

$directory = Join-Path $PSScriptRoot '../supabase/migrations'
$names = @(
    '202611050001_accounts.sql', '202611050002_progress.sql',
    '202611050003_owner_management.sql', '202611050004_account_deletion.sql',
    '202611050005_owner_metrics.sql', '202611070001_registration_gate.sql',
    '202611280001_learning_content.sql', '202611280002_variables_progress.sql',
    '202611290001_console_progress.sql'
)
$parts = foreach ($name in $names) {
    $source = [IO.File]::ReadAllText((Join-Path $directory $name))
    $transaction = [regex]::Match($source, '(?is)\A\s*begin;(?<sql>.*)commit;\s*\z')
    if (-not $transaction.Success) { throw "Transaccion no reconocida: $name" }
    $transaction.Groups['sql'].Value
}
if (-not $Apply) {
    Write-Output "Paquete validado: $($parts.Count) migraciones. No se conecto a Supabase."
    exit
}

$psql = (Get-Command psql.exe -CommandType Application | Select-Object -First 1).Source
if (-not (Test-Path -LiteralPath $CertificatePath -PathType Leaf)) {
    throw "No se encontro el certificado en $CertificatePath."
}
$certificate = (Resolve-Path -LiteralPath $CertificatePath).ProviderPath
$sql = @'
do $$
begin
  if to_regclass('public.student_profiles') is not null
    or to_regclass('public.student_progress') is not null then
    raise exception 'El esquema ya existe; no se reaplicaran migraciones.';
  end if;
end $$;
'@
$sql = "BEGIN;`n$sql`n$($parts -join "`n")`nNOTIFY pgrst, 'reload schema';`nCOMMIT;"
$connection = "host=db.bpkjqxsvvhawfraliooh.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert='$($certificate.Replace('\', '/').Replace("'", "\'"))' connect_timeout=10"
Write-Host 'Destino fijo: chiletedevpath-candidato. psql solicitara la contrasena sin mostrarla.'
& $psql -X -W -v ON_ERROR_STOP=1 --dbname $connection --command $sql
if ($LASTEXITCODE -ne 0) { throw 'No se confirmo la aplicacion del esquema candidato.' }
Write-Output 'Esquema candidato aplicado en una transaccion.'
