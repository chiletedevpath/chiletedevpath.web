#requires -Version 5.1
[CmdletBinding()]
param(
    [switch]$SelfTest,
    [switch]$Candidate,
    [switch]$InspectArchive,
    [switch]$RestoreTest,
    [switch]$RestorePreflight,
    [switch]$SchemaOnly,
    [switch]$AuthTest,
    [string]$VerifyPath,
    [string]$CertificatePath = (Join-Path ([Environment]::GetFolderPath('UserProfile')) 'Downloads/prod-ca-2021.crt')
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
        throw 'Se necesita PowerShell 7 instalado o el runtime oficial de Codex Desktop.'
    }
    $forward = @('-NoLogo', '-NoProfile', '-File', $PSCommandPath)
    if ($SelfTest) { $forward += '-SelfTest' }
    if ($Candidate) { $forward += '-Candidate' }
    if ($InspectArchive) { $forward += '-InspectArchive' }
    if ($RestoreTest) { $forward += '-RestoreTest' }
    if ($RestorePreflight) { $forward += '-RestorePreflight' }
    if ($SchemaOnly) { $forward += '-SchemaOnly' }
    if ($AuthTest) { $forward += '-AuthTest' }
    if ($VerifyPath) { $forward += @('-VerifyPath', $VerifyPath) }
    $forward += @('-CertificatePath', $CertificatePath)
    & $runtimePath @forward
    exit $LASTEXITCODE
}
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$destination = Join-Path $root '.private-backups'
$project = if ($Candidate) { 'bpkjqxsvvhawfraliooh' } else { 'znsuiyxhsfiknzieevmy' }
$extension = if ($Candidate) { '.cdpbak' } else { '.dpapi' }
$format = if ($Candidate) { 'cdp-pgdump-aesgcm-v1' } else { 'cdp-pgdump-dpapi-v1' }
$server = "db.$project.supabase.co"
$scope = [Security.Cryptography.DataProtectionScope]::CurrentUser
Add-Type -AssemblyName System.Security

function Assert-PrivateDirectory {
    $item = Get-Item -LiteralPath $destination -Force
    if (-not $item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'La carpeta de respaldo no es un directorio local seguro.'
    }
    $acl = Get-Acl -LiteralPath $destination
    $owner = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    $allowed = @($owner, 'S-1-5-18')
    if (-not $acl.AreAccessRulesProtected -or @($acl.Access).Count -ne 2) {
        throw 'Los permisos de la carpeta no coinciden con la custodia aprobada.'
    }
    foreach ($entry in $acl.Access) {
        $sid = $entry.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value
        if ($sid -notin $allowed -or $entry.AccessControlType -ne 'Allow') {
            throw 'La carpeta permite acceso a una identidad no autorizada.'
        }
    }
    $ignored = & git -C $root check-ignore --quiet -- ".private-backups/backup$extension"
    if ($LASTEXITCODE -ne 0) { throw 'La carpeta no esta excluida de Git.' }
    $tracked = & git -C $root ls-files -- '.private-backups'
    if ($LASTEXITCODE -ne 0 -or $tracked) { throw 'Hay respaldos rastreados por Git.' }
}

function Get-Digest([byte[]]$Bytes) {
    return [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($Bytes)).ToLowerInvariant()
}

function Get-PortableKey([Security.SecureString]$Phrase, [byte[]]$Salt) {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Phrase)
    $bytes = $null
    try {
        $bytes = [Text.Encoding]::UTF8.GetBytes([Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer))
        return ,[Security.Cryptography.Rfc2898DeriveBytes]::Pbkdf2(
            $bytes, $Salt, 600000, [Security.Cryptography.HashAlgorithmName]::SHA256, 32)
    } finally {
        if ($bytes) { [Array]::Clear($bytes, 0, $bytes.Length) }
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    }
}

function Convert-PortableBackup([byte[]]$Bytes, [bool]$Decrypt) {
    # Format v1: magic(8), salt(16), nonce(12), tag(16), ciphertext.
    $magic = [Text.Encoding]::ASCII.GetBytes('CDPBAK01')
    $salt = [byte[]]::new(16)
    $nonce = [byte[]]::new(12)
    $tag = [byte[]]::new(16)
    if ($Decrypt) {
        if ($Bytes.Length -le 52 -or [Text.Encoding]::ASCII.GetString($Bytes, 0, 8) -cne 'CDPBAK01') {
            throw 'Formato de copia portable no admitido.'
        }
        [Buffer]::BlockCopy($Bytes, 8, $salt, 0, 16)
        [Buffer]::BlockCopy($Bytes, 24, $nonce, 0, 12)
        [Buffer]::BlockCopy($Bytes, 36, $tag, 0, 16)
        $payload = [byte[]]::new($Bytes.Length - 52)
        [Buffer]::BlockCopy($Bytes, 52, $payload, 0, $payload.Length)
    } else {
        [Security.Cryptography.RandomNumberGenerator]::Fill($salt)
        [Security.Cryptography.RandomNumberGenerator]::Fill($nonce)
        $payload = $Bytes
    }
    $key = Get-PortableKey $portablePhrase $salt
    $cipher = $null
    try {
        $cipher = [Security.Cryptography.AesGcm]::new($key, 16)
        $output = [byte[]]::new($payload.Length)
        if ($Decrypt) {
            try { $cipher.Decrypt($nonce, $payload, $tag, $output, $magic) }
            catch {
                [Array]::Clear($output, 0, $output.Length)
                throw 'Frase incorrecta o copia portable alterada.'
            }
            return ,$output
        }
        $cipher.Encrypt($nonce, $payload, $output, $tag, $magic)
        $file = [byte[]]::new(52 + $output.Length)
        [Buffer]::BlockCopy($magic, 0, $file, 0, 8)
        [Buffer]::BlockCopy($salt, 0, $file, 8, 16)
        [Buffer]::BlockCopy($nonce, 0, $file, 24, 12)
        [Buffer]::BlockCopy($tag, 0, $file, 36, 16)
        [Buffer]::BlockCopy($output, 0, $file, 52, $output.Length)
        return ,$file
    } finally {
        if ($cipher) { $cipher.Dispose() }
        [Array]::Clear($key, 0, $key.Length)
    }
}

function Read-ProtectedBackup([string]$Path) {
    $full = [IO.Path]::GetFullPath($Path)
    if ([IO.Path]::GetDirectoryName($full) -ne $destination -or [IO.Path]::GetExtension($full) -ne $extension) {
        throw "Solo se verifican archivos $extension dentro de la carpeta autorizada."
    }
    $item = Get-Item -LiteralPath $full -Force
    if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $item.Length -gt 200MB) {
        throw 'Archivo de respaldo no admitido.'
    }
    $plain = $null
    $archive = $null
    try {
        if ($Candidate) { $plain = Convert-PortableBackup ([IO.File]::ReadAllBytes($full)) $true }
        else { $plain = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($full), $null, $scope) }
        $record = [Text.Encoding]::UTF8.GetString($plain) | ConvertFrom-Json
        if ($record.format -ne $format -or $record.project -ne $project) {
            throw 'Formato o proyecto de respaldo inesperado.'
        }
        $archive = [Convert]::FromBase64String($record.archive)
        if ($archive.Length -ne $record.bytes -or (Get-Digest $archive) -ne $record.sha256) {
            throw 'La integridad del respaldo no coincide.'
        }
        if ($InspectArchive -or $SchemaOnly) {
            if ($record.synthetic) { throw 'La inspeccion requiere un volcado real.' }
            $tool = Get-Command pg_restore.exe -CommandType Application -ErrorAction Stop
            $info = [Diagnostics.ProcessStartInfo]::new($tool.Source)
            $info.UseShellExecute = $false
            $info.CreateNoWindow = $true
            $info.RedirectStandardInput = $true
            $info.RedirectStandardOutput = $true
            $info.RedirectStandardError = $true
            $info.ArgumentList.Add('--list')
            $process = [Diagnostics.Process]::new()
            try {
                $process.StartInfo = $info
                [void]$process.Start()
                $output = $process.StandardOutput.ReadToEndAsync()
                $errors = $process.StandardError.ReadToEndAsync()
                $write = $process.StandardInput.BaseStream.WriteAsync($archive, 0, $archive.Length)
                # --list may close stdin once the archive index has been read.
                try {
                    if (-not $write.Wait(30000)) { throw 'La inspeccion excedio el tiempo permitido.' }
                } catch [AggregateException] {
                    if ($_.Exception.GetBaseException() -isnot [IO.IOException]) { throw }
                }
                $process.StandardInput.Close()
                if (-not $process.WaitForExit(30000)) { throw 'La inspeccion excedio el tiempo permitido.' }
                if ($process.ExitCode -ne 0) { throw 'PostgreSQL no pudo leer el indice del respaldo.' }
                $index = $output.GetAwaiter().GetResult()
                $null = $errors.GetAwaiter().GetResult()
                $entries = @($index -split '\r?\n' | Where-Object { $_ -match '^\d+;' })
                Write-Host "Indice PostgreSQL legible. Objetos: $($entries.Count). Tablas con datos: $(@($entries | Where-Object { $_ -match ' TABLE DATA ' }).Count)."
                $versions = @($index -split '\r?\n' | Where-Object { $_ -match '^;\s+Dumped (from database|by pg_dump) version: [0-9][0-9.+ a-z()-]*$' })
                foreach ($version in $versions) { Write-Host $version.TrimStart(';').Trim() }
                $schemaNames = @($entries | ForEach-Object {
                    if ($_ -match '\sSCHEMA - ([a-z_][a-z0-9_]{0,62})(?:\s|$)') { $Matches[1] }
                })
                $extensionNames = @($entries | ForEach-Object {
                    if ($_ -match '\sEXTENSION - ([a-z_][a-z0-9_-]{0,62})(?:\s|$)') { $Matches[1] }
                })
                Write-Host "Esquemas declarados: $($schemaNames -join ', ')."
                if ($extensionNames.Count) { Write-Host "Extensiones declaradas: $($extensionNames -join ', ')." }
                else { Write-Host 'Sin extensiones declaradas en el indice; puede haber dependencias externas.' }
                Write-Host 'Solo inspeccion del indice; sin restauracion ni conexion remota.'
            } finally {
                if ($process.Id -and -not $process.HasExited) { $process.Kill($true); $process.WaitForExit() }
                $process.Dispose()
            }
        }
        if ($RestoreTest) {
            if ($record.synthetic) { throw 'La restauracion requiere un volcado real.' }
            Test-IsolatedRestore $archive
        }
        return [pscustomobject]@{ CreatedUtc = $record.createdUtc; Bytes = $archive.Length; Synthetic = $record.synthetic }
    } finally {
        if ($plain) { [Array]::Clear($plain, 0, $plain.Length) }
        if ($archive) { [Array]::Clear($archive, 0, $archive.Length) }
    }
}

function Test-IsolatedAuth([string]$Database, [bool]$Preflight) {
    $auth = "$Database-auth"
    $image = 'public.ecr.aws/supabase/gotrue:v2.199.0'
    $null = & docker image inspect $image 2>&1
    if ($LASTEXITCODE -ne 0) { throw 'Falta la imagen local de Auth; no se descargara automaticamente.' }
    $jwt = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
    $argsAuth = @('run','-d','--pull','never','--name',$auth,'--network',"container:$Database",
        '--read-only','--tmpfs','/tmp','--memory','256m','--memory-swap','256m','--pids-limit','128',
        '-e','GOTRUE_API_HOST=127.0.0.1','-e','GOTRUE_API_PORT=9999',
        '-e','API_EXTERNAL_URL=http://127.0.0.1:9999','-e','GOTRUE_SITE_URL=http://127.0.0.1:9999',
        '-e','GOTRUE_DB_DRIVER=postgres','-e','GOTRUE_DB_DATABASE_URL=postgres://postgres@127.0.0.1:5432/postgres?sslmode=disable&search_path=auth',
        '-e','DB_NAMESPACE=auth','-e',"GOTRUE_JWT_SECRET=$jwt",'-e','GOTRUE_JWT_AUD=authenticated',
        '-e','GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated','-e','GOTRUE_DISABLE_SIGNUP=true',
        '-e','GOTRUE_EXTERNAL_EMAIL_ENABLED=true','-e','LOG_LEVEL=error',$image)
    $createdAuth = $false
    try {
        if ($Preflight) {
            $null = & docker exec $Database psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 -c 'CREATE SCHEMA auth;' 2>&1
            if ($LASTEXITCODE -ne 0) { throw 'No se pudo preparar el esquema Auth ficticio.' }
        }
        $null = & docker @argsAuth 2>&1
        if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar Auth dentro de la red aislada.' }
        $createdAuth = $true
        $ready = $false
        for ($attempt = 0; $attempt -lt 40; $attempt++) {
            $null = & docker exec $Database curl -fsS --max-time 2 http://127.0.0.1:9999/health 2>&1
            if ($LASTEXITCODE -eq 0) { $ready = $true; break }
            if ((& docker inspect --format '{{.State.Running}}' $auth) -ne 'true') { break }
            Start-Sleep -Milliseconds 500
        }
        if (-not $ready) {
            if ($Preflight) { & docker logs --tail 8 $auth }
            throw 'Auth no quedo operativo en el destino aislado.'
        }
        $password = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24))
        $email = 'cdp-borrado-1eeca7f8f2a2493aac32354256dd2c5c-b@example.invalid'
        if ($Preflight) {
            $seed = @"
CREATE TABLE public.student_profiles (user_id uuid PRIMARY KEY REFERENCES auth.users(id));
CREATE TABLE public.student_progress (user_id uuid PRIMARY KEY REFERENCES auth.users(id));
INSERT INTO auth.users (instance_id,id,email,aud,role,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,
  confirmation_token,recovery_token,email_change,email_change_token_new,email_change_token_current,reauthentication_token,phone_change,phone_change_token)
VALUES ('00000000-0000-0000-0000-000000000000','00000000-0000-4000-8000-000000000001','$email','authenticated','authenticated',now(),'{"provider":"email","providers":["email"]}','{}',now(),now(),
  '','','','','','','','');
INSERT INTO auth.identities (id,provider_id,user_id,identity_data,provider,created_at,updated_at)
VALUES (gen_random_uuid(),'00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001',
  jsonb_build_object('sub','00000000-0000-4000-8000-000000000001','email','$email'),'email',now(),now());
INSERT INTO public.student_profiles VALUES ('00000000-0000-4000-8000-000000000001');
INSERT INTO public.student_progress VALUES ('00000000-0000-4000-8000-000000000001');
"@
            $null = $seed | & docker exec -i $Database psql -X -qAt -U postgres -d postgres -v ON_ERROR_STOP=1 2>&1
            if ($LASTEXITCODE -ne 0) { throw 'No se pudo sembrar la cuenta ficticia del preflight.' }
        }
        # Only the known disposable account restored from the deletion test.
        $sql = @"
BEGIN;
CREATE SCHEMA IF NOT EXISTS cdp_auth_probe;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA cdp_auth_probe;
SET LOCAL search_path = cdp_auth_probe, public, extensions, pg_catalog;
UPDATE auth.users AS u SET encrypted_password = crypt('$password', gen_salt('bf'))
WHERE u.email = '$email' AND u.email_confirmed_at IS NOT NULL
  AND EXISTS (SELECT 1 FROM public.student_profiles p WHERE p.user_id = u.id)
  AND EXISTS (SELECT 1 FROM public.student_progress p WHERE p.user_id = u.id)
RETURNING u.id;
COMMIT;
"@
        $fixture = @($sql | & docker exec -i $Database psql -X -qAt -U postgres -d postgres -v ON_ERROR_STOP=1 2>&1)
        if ($LASTEXITCODE -ne 0 -or $fixture.Count -ne 1 -or
            $fixture[0] -notmatch '^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$') {
            throw 'No se pudo preparar la cuenta ficticia restaurada. No se usara otra cuenta.'
        }
        $body = @{ email = $email; password = $password } | ConvertTo-Json -Compress
        $raw = $body | & docker exec -i $Database curl --fail-with-body -s --max-time 10 -H 'Content-Type: application/json' --data-binary '@-' 'http://127.0.0.1:9999/token?grant_type=password' 2>&1
        if ($LASTEXITCODE -ne 0) {
            if ($Preflight) {
                $log = @(& docker logs --tail 12 $auth 2>&1) -join ' '
                $states = [regex]::Matches($log, 'SQLSTATE ([0-9A-Z]{5})')
                foreach ($state in $states) { Write-Host "Auth preflight SQLSTATE: $($state.Groups[1].Value)" }
                if ($log -match 'column (?:\\?")?([a-z_][a-z0-9_]{0,62})(?:\\?")?') { Write-Host "Columna Auth: $($Matches[1])" }
                if ($log -match 'relation (?:\\?")?([a-z_][a-z0-9_.]{0,62})(?:\\?")?') { Write-Host "Relacion Auth: $($Matches[1])" }
            }
            $resultCode = try { ($raw | ConvertFrom-Json).error_code } catch { '' }
            if ($resultCode -notmatch '^[a-z_]{1,60}$') { $resultCode = 'sin_codigo' }
            throw "Auth rechazo el inicio de sesion de la cuenta ficticia ($resultCode)."
        }
        $session = $raw | ConvertFrom-Json
        if ($session.user.id -cne $fixture[0] -or
            $session.access_token -notmatch '^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$') {
            throw 'Auth no devolvio la sesion de la cuenta ficticia esperada.'
        }
        $config = 'header = "Authorization: Bearer ' + $session.access_token + '"'
        $rawUser = $config | & docker exec -i $Database curl -fsS --max-time 10 --config - http://127.0.0.1:9999/user 2>&1
        if ($LASTEXITCODE -ne 0 -or ($rawUser | ConvertFrom-Json).id -cne $fixture[0]) {
            throw 'La API de Auth no confirmo la sesion emitida.'
        }
        if ($Preflight) { Write-Host 'PASS: Auth local inicio sesion y verifico la identidad en el preflight ficticio.' }
        else { Write-Host 'PASS: Auth local inicio sesion y verifico la identidad de la cuenta ficticia restaurada.' }
    } finally {
        if ($createdAuth) {
            $null = & docker rm -f -v $auth 2>&1
            if ($LASTEXITCODE -ne 0) { throw "No se confirmo la retirada del contenedor Auth $auth." }
        }
    }
}

function Test-IsolatedRestore([byte[]]$Archive) {
    $name = 'cdp-real-restore-' + [guid]::NewGuid().ToString('N')
    $created = $false
    $process = $null
    $restoreStarted = $false
    try {
        $image = 'public.ecr.aws/supabase/postgres:17.12.0.006'
        $null = & docker image inspect $image 2>&1
        if ($LASTEXITCODE -ne 0) { throw 'Falta la imagen local de Supabase PostgreSQL 17.12; no se descargara automaticamente.' }
        $startup = 'initdb -D /tmp/cdp-pg -U postgres -A trust --no-locale --encoding=UTF8 && exec postgres -D /tmp/cdp-pg -k /tmp -h 127.0.0.1'
        $null = & docker run -d --pull never --name $name --network none --read-only --memory 512m --memory-swap 512m --pids-limit 128 --tmpfs /tmp:rw,size=268435456 --user postgres --entrypoint /bin/sh -e PGHOST=/tmp $image -c $startup 2>&1
        if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear el destino aislado.' }
        $created = $true
        $ready = $false
        for ($attempt = 0; $attempt -lt 30; $attempt++) {
            $null = & docker exec $name pg_isready -U postgres 2>&1
            if ($LASTEXITCODE -eq 0) { $ready = $true; break }
            Start-Sleep -Milliseconds 500
        }
        if (-not $ready) { throw 'El destino aislado no inicio.' }
        # Only placeholder roles in the disposable container. No passwords or memberships.
        $roles = @('anon', 'authenticated', 'service_role', 'authenticator',
            'supabase_admin', 'supabase_auth_admin', 'supabase_storage_admin',
            'supabase_read_only_user', 'dashboard_user')
        $bootstrap = ($roles | ForEach-Object { "CREATE ROLE $_ NOLOGIN;" }) -join ' '
        $null = & docker exec $name psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 -c $bootstrap 2>&1
        if ($LASTEXITCODE -ne 0) { throw 'No se pudieron preparar los roles locales del ensayo.' }
        if ($RestorePreflight) {
            $available = @(& docker exec $name psql -X -U postgres -d postgres -At -v ON_ERROR_STOP=1 -c "select name from pg_available_extensions order by name")
            if ($LASTEXITCODE -ne 0) { throw 'No se pudieron inventariar las extensiones locales.' }
            $fixture = 'CREATE SCHEMA cdp_restore_probe; CREATE TABLE cdp_restore_probe.sample(id int PRIMARY KEY); INSERT INTO cdp_restore_probe.sample VALUES (1); GRANT USAGE ON SCHEMA cdp_restore_probe TO authenticated;'
            $null = & docker exec $name psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 -c $fixture 2>&1
            if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear el esquema ficticio.' }
            $smoke = 'pg_dump -U postgres -d postgres -Fc -n cdp_restore_probe -f /tmp/probe.dump && pg_restore -U postgres -d postgres --exit-on-error --single-transaction --clean --if-exists --schema-only < /tmp/probe.dump'
            $null = & docker exec $name /bin/sh -c $smoke 2>&1
            if ($LASTEXITCODE -ne 0) { throw 'No se pudo restaurar el esquema ficticio.' }
            $check = & docker exec $name psql -X -U postgres -d postgres -At -v ON_ERROR_STOP=1 -c "SELECT count(*) = 0 AND has_schema_privilege('authenticated', 'cdp_restore_probe', 'USAGE') FROM cdp_restore_probe.sample"
            if ($LASTEXITCODE -ne 0 -or $check -cne 't') { throw 'El esquema ficticio no conservo el permiso o cargo filas.' }
            Write-Host "PASS: PostgreSQL Supabase 17.12 aislado, $($roles.Count) roles NOLOGIN, esquema y permiso restaurados sin filas."
            Write-Host "Extensiones disponibles: $($available -join ', ')."
            if ($AuthTest) { Test-IsolatedAuth $name $true }
            return
        }
        $dockerPath = (Get-Command docker.exe -CommandType Application | Select-Object -First 1).Source
        $info = [Diagnostics.ProcessStartInfo]::new($dockerPath)
        $info.UseShellExecute = $false
        $info.CreateNoWindow = $true
        $info.RedirectStandardInput = $true
        $info.RedirectStandardOutput = $true
        $info.RedirectStandardError = $true
        # The destination is the fresh, isolated container created above.
        foreach ($arg in @('exec', '-i', $name, 'pg_restore', '-U', 'postgres', '-d', 'postgres',
            '--exit-on-error', '--single-transaction', '--clean', '--if-exists')) {
            $info.ArgumentList.Add($arg)
        }
        if ($SchemaOnly) { $info.ArgumentList.Add('--schema-only') }
        $process = [Diagnostics.Process]::new()
        $process.StartInfo = $info
        [void]$process.Start()
        $restoreStarted = $true
        $output = $process.StandardOutput.ReadToEndAsync()
        $errors = $process.StandardError.ReadToEndAsync()
        try {
            $write = $process.StandardInput.BaseStream.WriteAsync($Archive, 0, $Archive.Length)
            if (-not $write.Wait(30000)) { throw 'Tiempo de transferencia excedido.' }
        } catch [AggregateException] {
            if ($_.Exception.GetBaseException() -isnot [IO.IOException]) { throw }
        }
        $process.StandardInput.Close()
        if (-not $process.WaitForExit(120000)) { throw 'Tiempo de restauracion excedido.' }
        $detail = $errors.GetAwaiter().GetResult()
        $null = $output.GetAwaiter().GetResult()
        if ($process.ExitCode -ne 0) {
            # Only classify known dependency errors; never print SQL or archive data.
            $reason = if ($detail -match 'role "([a-z_][a-z0-9_]{0,62})" does not exist') { "rol requerido ausente ($($Matches[1]))" }
                elseif ($detail -match 'extension "([a-z_][a-z0-9_-]{0,62})" is not available') { "extension requerida ausente ($($Matches[1]))" }
                elseif ($detail -match 'schema "([a-z_][a-z0-9_]{0,62})" does not exist') { "esquema requerido ausente ($($Matches[1]))" }
                elseif ($detail -match 'function ([a-z_][a-z0-9_]{0,62}(?:\.[a-z_][a-z0-9_]{0,62})?)\([^\r\n]*\) does not exist') { "funcion requerida ausente ($($Matches[1]))" }
                elseif ($detail -match 'type "([a-z_][a-z0-9_]{0,62}(?:\.[a-z_][a-z0-9_]{0,62})?)" does not exist') { "tipo requerido ausente ($($Matches[1]))" }
                elseif ($detail -match 'relation "([a-z_][a-z0-9_]{0,62}(?:\.[a-z_][a-z0-9_]{0,62})?)" does not exist') { "relacion requerida ausente ($($Matches[1]))" }
                elseif ($detail -match 'unrecognized configuration parameter "([a-z_][a-z0-9_.]{0,62})"') { "parametro no disponible ($($Matches[1]))" }
                elseif ($detail -match 'permission denied|must be owner|must be superuser') { 'permisos insuficientes en el destino' }
                elseif ($detail -match '(schema|relation|type|extension|constraint) "([a-z_][a-z0-9_]{0,62})" already exists') { "objeto ya existente ($($Matches[1]) $($Matches[2]))" }
                elseif ($detail -match 'already exists') { 'objeto ya existente en el destino' }
                elseif ($detail -match 'violates foreign key constraint') { 'referencia de datos o esquema ausente' }
                elseif ($detail -match 'invalid input syntax|violates check constraint|violates not-null constraint') { 'datos incompatibles con el esquema de destino' }
                else { 'dependencia o instruccion incompatible; detalles privados omitidos' }
            if ($detail -match 'from TOC entry ([0-9]{1,9});') {
                $reason += " [objeto del volcado $($Matches[1])]"
            }
            throw "Restauracion no completada: $reason."
        }
        if ($SchemaOnly) { Write-Host 'Esquema restaurado sin cargar filas. La recuperacion de datos y Auth sigue pendiente.' }
        else {
            $checks = Get-Content -Raw -LiteralPath (Join-Path $root 'supabase/tests/restored-database.sql')
            $result = @($checks | & docker exec -i $name psql -X -qAt -U postgres -d postgres -v ON_ERROR_STOP=1 2>&1)
            if ($LASTEXITCODE -ne 0 -or $result.Count -ne 1 -or
                $result[0] -notmatch '^PASS: cuentas=\d+; perfiles=\d+; avances=\d+; integridad, RLS y privilegios verificados\.$') {
                throw 'La restauracion SQL termino, pero no pasaron las comprobaciones de datos y permisos.'
            }
            Write-Host $result[0]
            if ($AuthTest) { Test-IsolatedAuth $name $false }
            else { Write-Host 'Restauracion SQL finalizada y comprobada. Auth y comparacion con el origen no probados.' }
        }
    } finally {
        if ($process) {
            if ($restoreStarted -and -not $process.HasExited) { $process.Kill($true); $process.WaitForExit() }
            $process.Dispose()
        }
        if ($created) {
            $null = & docker rm -f -v $name 2>&1
            if ($LASTEXITCODE -ne 0) { throw "No se confirmo la retirada del contenedor temporal $name." }
            Write-Host 'Destino temporal retirado. Sin cambios en Supabase.'
        }
    }
}

function Save-ProtectedBackup([byte[]]$Archive, [bool]$Synthetic) {
    $stamp = [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssfffZ')
    $name = if ($Synthetic) { "probe-$stamp$extension" } else { "$project-$stamp$extension" }
    $path = Join-Path $destination $name
    $plain = $null
    $created = $false
    try {
        $record = [ordered]@{
            format = $format; project = $project
            createdUtc = [DateTime]::UtcNow.ToString('o'); synthetic = $Synthetic
            schemas = @('auth', 'public', 'private'); bytes = $Archive.Length
            sha256 = (Get-Digest $Archive); archive = [Convert]::ToBase64String($Archive)
        }
        $plain = [Text.Encoding]::UTF8.GetBytes(($record | ConvertTo-Json -Compress))
        if ($Candidate) { $cipher = Convert-PortableBackup $plain $false }
        else { $cipher = [Security.Cryptography.ProtectedData]::Protect($plain, $null, $scope) }
        $stream = [IO.File]::Open($path, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
        $created = $true
        try { $stream.Write($cipher, 0, $cipher.Length); $stream.Flush($true) } finally { $stream.Dispose() }
        $verification = Read-ProtectedBackup $path
        if ($verification.Synthetic -ne $Synthetic) { throw 'Verificacion inesperada.' }
        return $path
    } catch {
        if ($created) { Remove-Item -LiteralPath $path }
        throw
    } finally {
        if ($plain) { [Array]::Clear($plain, 0, $plain.Length) }
    }
}

function Export-Archive([Security.SecureString]$Password) {
    $tool = Get-Command pg_dump.exe -CommandType Application -ErrorAction Stop
    $info = [Diagnostics.ProcessStartInfo]::new($tool.Source)
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.RedirectStandardOutput = $true
    $info.RedirectStandardError = $true
    foreach ($key in @($info.Environment.Keys)) {
        if ($key.StartsWith('PG', [StringComparison]::OrdinalIgnoreCase)) { [void]$info.Environment.Remove($key) }
    }
    foreach ($argument in @('--host', $server, '--port', '5432', '--username', 'postgres', '--dbname', 'postgres',
        '--format=custom', '--no-owner', '--strict-names', '--schema=auth', '--schema=public', '--schema=private',
        '--lock-wait-timeout=10000', '--no-password')) { $info.ArgumentList.Add($argument) }
    $info.Environment['PGSSLMODE'] = 'verify-full'
    $info.Environment['PGSSLROOTCERT'] = [IO.Path]::GetFullPath($CertificatePath)
    $info.Environment['PGCONNECT_TIMEOUT'] = '10'
    $info.Environment['PGPASSFILE'] = Join-Path $destination ('.unused-' + [guid]::NewGuid())
    $info.Environment['PGOPTIONS'] = '-c default_transaction_read_only=on -c statement_timeout=120000'
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Password)
    $process = [Diagnostics.Process]::new()
    $memory = [IO.MemoryStream]::new()
    $started = $false
    try {
        $info.Environment['PGPASSWORD'] = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
        $process.StartInfo = $info
        [void]$process.Start()
        $started = $true
        [void]$info.Environment.Remove('PGPASSWORD')
        $errors = $process.StandardError.ReadToEndAsync()
        $watch = [Diagnostics.Stopwatch]::StartNew()
        $buffer = [byte[]]::new(65536)
        while ($true) {
            $remaining = 180000 - [int]$watch.ElapsedMilliseconds
            if ($remaining -le 0) { throw 'La exportacion excedio el tiempo permitido.' }
            $read = $process.StandardOutput.BaseStream.ReadAsync($buffer, 0, $buffer.Length)
            if (-not $read.Wait($remaining)) { throw 'La exportacion excedio el tiempo permitido.' }
            $count = $read.Result
            if ($count -eq 0) { break }
            if ($memory.Length + $count -gt 100MB) { throw 'La copia excede el limite de memoria revisado.' }
            $memory.Write($buffer, 0, $count)
        }
        if (-not $process.WaitForExit(10000)) { throw 'PostgreSQL no confirmo la exportacion.' }
        $detail = $errors.GetAwaiter().GetResult()
        if ($process.ExitCode -ne 0) {
            if ($detail -match 'password authentication failed') { throw 'PostgreSQL rechazo la contrasena. No se guardo una copia.' }
            throw 'pg_dump no completo la copia. No se guardaron datos; no se imprimen detalles privados.'
        }
        $archive = $memory.ToArray()
        if ($archive.Length -lt 100 -or [Text.Encoding]::ASCII.GetString($archive, 0, 5) -ne 'PGDMP') {
            throw 'PostgreSQL no devolvio un archivo de respaldo valido.'
        }
        return ,$archive
    } finally {
        [void]$info.Environment.Remove('PGPASSWORD')
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
        if ($started -and -not $process.HasExited) { $process.Kill($true); $process.WaitForExit() }
        $process.Dispose()
        if ($buffer) { [Array]::Clear($buffer, 0, $buffer.Length) }
        [Array]::Clear($memory.GetBuffer(), 0, $memory.Capacity)
        $memory.Dispose()
    }
}

if ($RestorePreflight) {
    if ($VerifyPath -or $SelfTest -or $RestoreTest -or $InspectArchive -or $SchemaOnly) {
        throw 'Usa -RestorePreflight sin otros modos.'
    }
    Test-IsolatedRestore
    exit
}
Assert-PrivateDirectory
if ($AuthTest -and (-not $Candidate -or -not $RestoreTest -or $SchemaOnly -or $SelfTest)) {
    throw '-AuthTest requiere -Candidate -RestoreTest y un respaldo con datos.'
}
if ($SchemaOnly -and -not $RestoreTest) { throw '-SchemaOnly requiere -RestoreTest.' }
if (($InspectArchive -or $RestoreTest) -and -not $VerifyPath) { throw 'La inspeccion o restauracion requiere -VerifyPath.' }
$portablePhrase = $null
try {
if ($Candidate) {
    if ($SelfTest) {
        $portablePhrase = ConvertTo-SecureString ([guid]::NewGuid().ToString('N')) -AsPlainText -Force
    } else {
        $portablePhrase = Read-Host 'Frase de cifrado portable (distinta de PostgreSQL)' -AsSecureString
        if ($portablePhrase.Length -lt 24) { $portablePhrase.Dispose(); throw 'Usa una frase de al menos 24 caracteres.' }
        if (-not $VerifyPath) {
            $confirmation = Read-Host 'Repite la frase de cifrado' -AsSecureString
            $salt = [Security.Cryptography.RandomNumberGenerator]::GetBytes(16)
            $a = $null
            $b = $null
            try {
                $a = Get-PortableKey $portablePhrase $salt
                $b = Get-PortableKey $confirmation $salt
                if (-not [Security.Cryptography.CryptographicOperations]::FixedTimeEquals($a, $b)) {
                    throw 'Las frases no coinciden.'
                }
            } finally {
                if ($a) { [Array]::Clear($a, 0, $a.Length) }
                if ($b) { [Array]::Clear($b, 0, $b.Length) }
                $confirmation.Dispose()
            }
        }
    }
}
if ($VerifyPath) {
    $result = Read-ProtectedBackup $VerifyPath
    Write-Output "Integridad y descifrado confirmados. Sintetico: $($result.Synthetic). Bytes: $($result.Bytes)."
    if (-not $RestoreTest) { Write-Output 'No se restauro la base.' }
    exit
}
if ($SelfTest) {
    $probe = [Security.Cryptography.RandomNumberGenerator]::GetBytes(128)
    $path = $null
    try {
        $path = Save-ProtectedBackup $probe $true
        $tampered = [IO.File]::ReadAllBytes($path)
        $tampered[$tampered.Length - 1] = $tampered[$tampered.Length - 1] -bxor 1
        [IO.File]::WriteAllBytes($path, $tampered)
        $rejected = $false
        try { $null = Read-ProtectedBackup $path } catch { $rejected = $true }
        if (-not $rejected) { throw 'No se rechazo una copia alterada.' }
        Write-Output 'PASS: cifrado, escritura, descifrado y rechazo de alteraciones sinteticos. Sin conexion remota.'
    } finally {
        [Array]::Clear($probe, 0, $probe.Length)
        if ($path) { Remove-Item -LiteralPath $path }
    }
    exit
}
$pem = [IO.File]::ReadAllText($CertificatePath)
if ($pem -match 'PRIVATE KEY' -or $pem -notmatch 'BEGIN CERTIFICATE') { throw 'Se requiere el certificado publico de Supabase.' }
$certificate = [Security.Cryptography.X509Certificates.X509Certificate2]::new($CertificatePath)
if ($certificate.HasPrivateKey -or $certificate.NotAfter -lt (Get-Date)) { throw 'Certificado no admitido.' }
if ($Candidate) {
    Write-Host 'Proyecto: chiletedevpath-candidato. Solo lectura. Copia portable cifrada con tu frase.'
} else {
    Write-Host 'Proyecto: chiletedevpath-pruebas. Solo lectura. Copia local DPAPI no portable.'
}
Write-Host 'Incluye auth/public/private; excluye roles globales, Storage, SMTP y configuracion externa.'
Write-Host 'Introduce la contrasena de PostgreSQL, no la del login de alumnos. Ctrl+C cancela.'
$password = Read-Host 'Contrasena PostgreSQL' -AsSecureString
$archive = $null
try {
    if ($password.Length -eq 0) { throw 'Contrasena vacia; operacion cancelada.' }
    $archive = Export-Archive $password
    $path = Save-ProtectedBackup $archive $false
    Write-Host "Copia cifrada creada y verificada: $path"
    Write-Host 'No se ha probado una restauracion de esta copia real.'
} finally {
    $password.Dispose()
    if ($archive) { [Array]::Clear($archive, 0, $archive.Length) }
}
} finally {
    if ($portablePhrase) { $portablePhrase.Dispose() }
}
