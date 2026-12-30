#requires -Version 5.1
[CmdletBinding()]
param(
    [switch]$Apply,
    [string]$CertificatePath = (Join-Path $HOME 'Downloads/prod-ca-2021.crt')
)

$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
Push-Location -LiteralPath $root
try {
    $node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
    & $node scripts/prepare-console-topic.mjs
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo preparar el tema de consola.' }
    & $node scripts/prepare-learning-topic.mjs programming-types
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo preparar el tema de tipos.' }
    & $node scripts/prepare-programming-expansion.mjs
    if ($LASTEXITCODE -ne 0) { throw 'No se pudieron preparar los temas de programacion.' }
    & $node scripts/prepare-excel-content.mjs --check
    if ($LASTEXITCODE -ne 0) { throw 'Los libros Excel no coinciden con el manifiesto revisado.' }

    $names = @('console-import.sql', 'programming-types-import.sql', 'programming-expansion-import.sql', 'excel-import.sql')
    $parts = foreach ($name in $names) {
        $source = [IO.File]::ReadAllText((Join-Path $root ".local-content/$name"))
        $transaction = [regex]::Match($source, '(?is)\A\s*begin;(?<sql>.*)commit;\s*\z')
        if (-not $transaction.Success) { throw "Transaccion no reconocida: $name" }
        $transaction.Groups['sql'].Value
    }
    $guard = @'
do $$
begin
  if (select count(*) from public.learning_activities) <> 3
    or (select count(*) from public.learning_content) <> 2 then
    raise exception 'El inventario cambio; se requiere revisar antes de importar';
  end if;
  if not exists(select 1 from public.learning_content where activity_id='programming-variables' and version=1 and language='en' and enabled)
    or not exists(select 1 from public.learning_content where activity_id='programming-variables' and version=1 and language='es') then
    raise exception 'No se encontro la base de contenidos esperada';
  end if;
end $$;
'@
    $verify = @'
do $$
begin
  if (select count(*) from public.learning_activities where enabled) <> 27
    or (select count(*) from public.learning_content where enabled) <> 27 then
    raise exception 'No se confirmo el inventario completo';
  end if;
  if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname in ('learning_activities','learning_content','student_profiles','student_progress') and not c.relrowsecurity) then
    raise exception 'RLS debe permanecer habilitado';
  end if;
end $$;
'@
    $sql = "SET LOCAL client_encoding = 'UTF8';`nSET LOCAL statement_timeout = '30s';`n$guard`n$($parts -join "`n")`n$verify`nNOTIFY pgrst, 'reload schema';"
    $file = Join-Path $root '.local-content/candidate-content-import.sql'
    [IO.File]::WriteAllText($file, $sql, (New-Object System.Text.UTF8Encoding($false)))
    if (-not $Apply) {
        Write-Output 'Paquete validado: 24 actividades y 25 contenidos nuevos. Sin conexion remota.'
        return
    }
    $psql = (Get-Command psql.exe -CommandType Application | Select-Object -First 1).Source
    if (-not (Test-Path -LiteralPath $CertificatePath -PathType Leaf)) {
        throw "No se encontro el certificado: $CertificatePath"
    }
    $certificate = (Resolve-Path -LiteralPath $CertificatePath).ProviderPath
    $connection = "host=db.bpkjqxsvvhawfraliooh.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert='$($certificate.Replace('\', '/').Replace("'", "\'"))' connect_timeout=10"
    Write-Host 'Destino fijo: chiletedevpath-candidato. No se modifican cuentas, perfiles ni avances.'
    Write-Host 'Introduce la contrasena PostgreSQL del candidato, no la clave sb_secret_ ni la frase del respaldo.'
    & $psql -X -W --single-transaction -v ON_ERROR_STOP=1 --dbname $connection --file $file
    if ($LASTEXITCODE -ne 0) { throw 'Importacion no confirmada; la transaccion se revierte si falla.' }
    Write-Output 'PASS: candidato con 27 actividades y 27 contenidos. RLS conservado.'
} finally {
    Pop-Location
}
