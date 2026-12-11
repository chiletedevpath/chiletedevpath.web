#requires -Version 5.1
[CmdletBinding()]
param(
    [switch]$SelfTest,
    [switch]$InspectArchive,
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
    if ($InspectArchive) { $forward += '-InspectArchive' }
    if ($VerifyPath) { $forward += @('-VerifyPath', $VerifyPath) }
    $forward += @('-CertificatePath', $CertificatePath)
    & $runtimePath @forward
    exit $LASTEXITCODE
}
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$destination = Join-Path $root '.private-backups'
$project = 'znsuiyxhsfiknzieevmy'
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
    $ignored = & git -C $root check-ignore --quiet -- '.private-backups/backup.dpapi'
    if ($LASTEXITCODE -ne 0) { throw 'La carpeta no esta excluida de Git.' }
    $tracked = & git -C $root ls-files -- '.private-backups'
    if ($LASTEXITCODE -ne 0 -or $tracked) { throw 'Hay respaldos rastreados por Git.' }
}

function Get-Digest([byte[]]$Bytes) {
    return [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($Bytes)).ToLowerInvariant()
}

function Read-ProtectedBackup([string]$Path) {
    $full = [IO.Path]::GetFullPath($Path)
    if ([IO.Path]::GetDirectoryName($full) -ne $destination -or [IO.Path]::GetExtension($full) -ne '.dpapi') {
        throw 'Solo se verifican archivos .dpapi dentro de la carpeta autorizada.'
    }
    $item = Get-Item -LiteralPath $full -Force
    if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $item.Length -gt 200MB) {
        throw 'Archivo de respaldo no admitido.'
    }
    $plain = $null
    $archive = $null
    try {
        $plain = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($full), $null, $scope)
        $record = [Text.Encoding]::UTF8.GetString($plain) | ConvertFrom-Json
        if ($record.format -ne 'cdp-pgdump-dpapi-v1' -or $record.project -ne $project) {
            throw 'Formato o proyecto de respaldo inesperado.'
        }
        $archive = [Convert]::FromBase64String($record.archive)
        if ($archive.Length -ne $record.bytes -or (Get-Digest $archive) -ne $record.sha256) {
            throw 'La integridad del respaldo no coincide.'
        }
        if ($InspectArchive) {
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
                Write-Host 'Solo inspeccion del indice; sin restauracion ni conexion remota.'
            } finally {
                if ($process.Id -and -not $process.HasExited) { $process.Kill($true); $process.WaitForExit() }
                $process.Dispose()
            }
        }
        return [pscustomobject]@{ CreatedUtc = $record.createdUtc; Bytes = $archive.Length; Synthetic = $record.synthetic }
    } finally {
        if ($plain) { [Array]::Clear($plain, 0, $plain.Length) }
        if ($archive) { [Array]::Clear($archive, 0, $archive.Length) }
    }
}

function Save-ProtectedBackup([byte[]]$Archive, [bool]$Synthetic) {
    $stamp = [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssfffZ')
    $name = if ($Synthetic) { "probe-$stamp.dpapi" } else { "$project-$stamp.dpapi" }
    $path = Join-Path $destination $name
    $plain = $null
    $created = $false
    try {
        $record = [ordered]@{
            format = 'cdp-pgdump-dpapi-v1'; project = $project
            createdUtc = [DateTime]::UtcNow.ToString('o'); synthetic = $Synthetic
            schemas = @('auth', 'public', 'private'); bytes = $Archive.Length
            sha256 = (Get-Digest $Archive); archive = [Convert]::ToBase64String($Archive)
        }
        $plain = [Text.Encoding]::UTF8.GetBytes(($record | ConvertTo-Json -Compress))
        $cipher = [Security.Cryptography.ProtectedData]::Protect($plain, $null, $scope)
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

Assert-PrivateDirectory
if ($InspectArchive -and -not $VerifyPath) { throw 'La inspeccion requiere -VerifyPath.' }
if ($VerifyPath) {
    $result = Read-ProtectedBackup $VerifyPath
    Write-Output "Integridad y descifrado confirmados. Sintetico: $($result.Synthetic). Bytes: $($result.Bytes). No se restauro la base."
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
Write-Host 'Proyecto: chiletedevpath-pruebas. Solo lectura; no se modifica la base original.'
Write-Host 'Copia sensible de auth/public/private, incluyendo autenticacion. Solo se escribe cifrada con DPAPI CurrentUser.'
Write-Host 'No incluye roles globales, objetos Storage, SMTP ni configuracion externa. No es portable ni prueba una restauracion.'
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
