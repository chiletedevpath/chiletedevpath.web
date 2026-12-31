#requires -Version 5.1
[CmdletBinding()]
param([switch]$Run, [string]$CertificatePath = (Join-Path $HOME 'Downloads/prod-ca-2021.crt'))

$ErrorActionPreference = 'Stop'
if (-not $Run) {
    Write-Output 'Modo seguro: sin acceso remoto. Usa -Run para ensayar con dos cuentas nuevas.'
    return
}

$base = 'https://bpkjqxsvvhawfraliooh.supabase.co'
$publicKey = 'sb_publishable_8l8LGe-wRxElMS1aF2l9ww_Ml2CwXyx'
$origin = 'http://127.0.0.1:4402'
$psql = (Get-Command psql.exe -CommandType Application | Select-Object -First 1).Source
if (-not (Test-Path -LiteralPath $CertificatePath -PathType Leaf)) { throw 'No se encontro el certificado de Supabase.' }
$ca = (Resolve-Path -LiteralPath $CertificatePath).ProviderPath.Replace('\','/').Replace("'", "\'")
$dsn = "host=db.bpkjqxsvvhawfraliooh.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert='$ca' connect_timeout=10"
$secret = Read-Host 'Clave secreta sb_secret_ del proyecto chiletedevpath-candidato' -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
$admin = $null
$created = @()
$dbPassword = $null
$passed = $false
$cleanupConfirmed = $true

function Invoke-Candidate([string]$Method, [string]$Path, [hashtable]$Headers, $Body, [int[]]$Expected = @(200)) {
    $options = @{
        Uri = "$base$Path"; Method = $Method; Headers = $Headers
        TimeoutSec = 20; UseBasicParsing = $true; MaximumRedirection = 0
        UserAgent = 'ChileteDevPath-CandidateDeletionTest/1.0'
    }
    if ($null -ne $Body) {
        $options.ContentType = 'application/json'
        $options.Body = ConvertTo-Json -InputObject $Body -Compress -Depth 5
    }
    $payload = $null
    try {
        $result = Invoke-WebRequest @options
        $status = [int]$result.StatusCode
        $payload = $result.Content
    } catch {
        if (-not $_.Exception.Response) { throw "Fallo de conexion en $Method $Path." }
        $status = [int]$_.Exception.Response.StatusCode
        $response = $_.Exception.Response
        $payload = $_.ErrorDetails.Message
        # Windows PowerShell may already have consumed the response stream.
        if (-not $payload) {
            if ($response.PSObject.Properties['Content'] -and $response.Content) {
                $payload = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
            } else {
                $reader = New-Object IO.StreamReader($response.GetResponseStream())
                try { $payload = $reader.ReadToEnd() } finally { $reader.Dispose() }
            }
        }
    }
    if ($Expected -notcontains $status) { throw "$Method $Path devolvio HTTP $status; esperado $($Expected -join ',')." }
    if ($payload) { return ConvertFrom-Json $payload }
}

function Verify-DisposableOtp($Account, [switch]$CheckInvalidAndReplay) {
    if ($Account.Email -notmatch '^cdp-borrado-[a-f0-9]{32}-[ab]@example\.invalid$') { throw 'Solo se permite una cuenta desechable del ensayo.' }
    $link = Invoke-Candidate POST '/auth/v1/admin/generate_link' $admin @{type='magiclink';email=$Account.Email}
    if ($link.id -ne $Account.Id -or $link.email -ne $Account.Email -or $link.email_otp -notmatch '^\d{6,10}$') {
        throw 'No se confirmo el codigo de la cuenta ficticia.'
    }
    if ($CheckInvalidAndReplay) {
        $wrong = if ($link.email_otp -eq '000000') { '111111' } else { '000000' }
        $null = Invoke-Candidate POST '/auth/v1/verify' $public @{email=$Account.Email;token=$wrong;type='email'} @(400,403)
    }
    $code = $link.email_otp
    $session = Invoke-Candidate POST '/auth/v1/verify' $public @{email=$Account.Email;token=$code;type='email'}
    if ($CheckInvalidAndReplay) {
        $null = Invoke-Candidate POST '/auth/v1/verify' $public @{email=$Account.Email;token=$code;type='email'} @(400,403)
    }
    $code = $null
    $link.email_otp = $null
    if ($session.user.id -ne $Account.Id -or -not $session.access_token) { throw 'La verificacion OTP no corresponde a la cuenta ficticia.' }
    $headers = @{apikey=$publicKey;Authorization="Bearer $($session.access_token)"}
    $identity = Invoke-Candidate GET '/auth/v1/user' $headers
    if ($identity.id -ne $Account.Id -or $identity.email -ne $Account.Email) { throw 'Auth no confirmo la identidad OTP.' }
    $encoded = $session.access_token.Split('.')[1].Replace('-','+').Replace('_','/')
    $encoded = $encoded.PadRight($encoded.Length + ((4 - $encoded.Length % 4) % 4), '=')
    $claims = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($encoded)) | ConvertFrom-Json
    $recentOtp = @($claims.amr | Where-Object { $_.method -eq 'otp' -and $_.timestamp -is [ValueType] -and ([DateTimeOffset]::UtcNow.ToUnixTimeSeconds() - $_.timestamp) -ge 0 -and ([DateTimeOffset]::UtcNow.ToUnixTimeSeconds() - $_.timestamp) -le 300 })
    if ($claims.sub -ne $Account.Id -or $recentOtp.Count -eq 0) { throw 'Auth no emitio una prueba OTP reciente.' }
    return $headers
}

function Read-AccountRows([string]$Id) {
    $id = ([guid]::Parse($Id)).ToString()
    $query = @"
BEGIN READ ONLY;
SELECT json_build_object(
  'profiles', (SELECT count(*) FROM public.student_profiles WHERE user_id='$id'),
  'progress', (SELECT count(*) FROM public.student_progress WHERE user_id='$id'),
  'users', (SELECT count(*) FROM auth.users WHERE id='$id'),
  'states', (SELECT count(*) FROM private.account_states WHERE user_id='$id'),
  'profile_digest', (SELECT md5(string_agg(row_to_json(p)::text,'' ORDER BY user_id)) FROM public.student_profiles p WHERE user_id='$id'),
  'progress_digest', (SELECT md5(string_agg(row_to_json(p)::text,'' ORDER BY activity_id,activity_version)) FROM public.student_progress p WHERE user_id='$id')
);
COMMIT;
"@
    $start = New-Object Diagnostics.ProcessStartInfo
    $start.FileName = $psql
    $start.Arguments = '-X -w -qAt -v ON_ERROR_STOP=1 --dbname "' + $dsn + '"'
    $start.UseShellExecute = $false
    $start.RedirectStandardInput = $true
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    foreach ($key in @($start.EnvironmentVariables.Keys)) {
        if ($key.StartsWith('PG',[StringComparison]::OrdinalIgnoreCase)) { $start.EnvironmentVariables.Remove($key) }
    }
    $dbPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($dbPassword)
    $process = $null
    try {
        $start.EnvironmentVariables['PGPASSWORD'] = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($dbPointer)
        $start.EnvironmentVariables['PGCLIENTENCODING'] = 'UTF8'
        $process = [Diagnostics.Process]::Start($start)
        $start.EnvironmentVariables.Remove('PGPASSWORD')
        $output = $process.StandardOutput.ReadToEndAsync()
        $errors = $process.StandardError.ReadToEndAsync()
        $process.StandardInput.WriteLine($query)
        $process.StandardInput.Close()
        if (-not $process.WaitForExit(20000)) { throw 'La consulta SQL excedio el tiempo de espera.' }
        $null = $errors.GetAwaiter().GetResult()
        if ($process.ExitCode -ne 0) { throw 'No se pudo verificar por SQL. Comprueba la contrasena del candidato.' }
        return ($output.GetAwaiter().GetResult() | ConvertFrom-Json)
    } finally {
        $start.EnvironmentVariables.Remove('PGPASSWORD')
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($dbPointer)
        if ($process) {
            if (-not $process.HasExited) { $process.Kill(); $process.WaitForExit() }
            $process.Dispose()
        }
    }
}

try {
    $admin = @{ apikey = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
    if ($admin.apikey -notmatch '^sb_secret_[A-Za-z0-9_-]+$') {
        throw 'Se requiere la clave secreta del candidato, no la publicable ni la contrasena.'
    }
    $public = @{ apikey = $publicKey }
    $settings = Invoke-Candidate GET '/auth/v1/settings' $public
    if ($settings.disable_signup -ne $true -or $settings.external.anonymous_users -ne $false) {
        throw 'El registro publico o el acceso anonimo no estan confirmados como cerrados.'
    }
    $null = Invoke-Candidate GET '/auth/v1/admin/users?page=1&per_page=1' $admin
    $dbPassword = Read-Host 'Contrasena PostgreSQL de chiletedevpath-candidato (no la clave sb_secret_)' -AsSecureString
    $null = Read-AccountRows '00000000-0000-0000-0000-000000000000'
    $null = Invoke-Candidate OPTIONS '/functions/v1/delete-account' @{
        Origin = $origin; 'Access-Control-Request-Method' = 'POST'
    } $null 204

    $runId = [guid]::NewGuid().ToString('N')
    foreach ($label in @('a','b')) {
        $email = "cdp-borrado-$runId-$label@example.invalid"
        $password = [guid]::NewGuid().ToString('N') + '!aA1'
        $user = Invoke-Candidate POST '/auth/v1/admin/users' $admin @{
            email = $email; password = $password; email_confirm = $true
        }
        if (-not $user.id -or $user.email -ne $email) { throw 'Identidad de prueba no confirmada.' }
        $created += [pscustomobject]@{ Id = $user.id; Email = $email; Password = $password }
    }
    foreach ($account in $created) {
        $session = Invoke-Candidate POST '/auth/v1/token?grant_type=password' $public @{
            email = $account.Email; password = $account.Password
        }
        if ($session.user.id -ne $account.Id -or -not $session.access_token) { throw 'Sesion unexpected.' }
        $headers = @{ apikey = $publicKey; Authorization = "Bearer $($session.access_token)" }
        $account | Add-Member -NotePropertyName Headers -NotePropertyValue $headers
        $progress = Invoke-Candidate POST '/rest/v1/rpc/save_activity_progress' $headers @{
            p_activity_id = 'fundamentals-input-process-output'; p_version = 1
            p_checkpoint = 'identify'; p_state = 'in_progress'; p_expected_revision = 0
            p_request_id = [guid]::NewGuid().ToString()
        }
        if ($progress.user_id -ne $account.Id -or $progress.revision -ne 1) { throw 'Avance no verificado.' }
    }

    $a, $b = $created
    if ($a.Id -eq $b.Id -or $a.Email -ne "cdp-borrado-$runId-a@example.invalid") { throw 'Destino invalido.' }
    $beforeA = Read-AccountRows $a.Id
    $beforeB = Read-AccountRows $b.Id
    if ($beforeA.profiles -ne 1 -or $beforeA.progress -ne 1 -or $beforeB.profiles -ne 1 -or $beforeB.progress -ne 1) {
        throw 'Falta evidencia inicial de perfil o avance.'
    }
    $a.Headers.Origin = $origin
    $refused = Invoke-Candidate POST '/functions/v1/delete-account' $a.Headers @{ confirmation = 'ELIMINAR' } 403
    if ($refused.code -ne 'REAUTH_REQUIRED') { throw 'No se confirmo que el candidato exige OTP, sin sustituirlo por password.' }
    $a.Headers = Verify-DisposableOtp $a -CheckInvalidAndReplay
    $a.Headers.Origin = $origin
    $deleted = Invoke-Candidate POST '/functions/v1/delete-account' $a.Headers @{ confirmation = 'ELIMINAR' }
    if ($deleted.code -ne 'DELETED') { throw 'La funcion no confirmo el borrado.' }
    $null = Invoke-Candidate GET "/auth/v1/admin/users/$($a.Id)" $admin $null 404
    $userB = Invoke-Candidate GET "/auth/v1/admin/users/$($b.Id)" $admin
    if ($userB.id -ne $b.Id) { throw 'Cuenta de control no verificada.' }
    $afterA = Read-AccountRows $a.Id
    $afterB = Read-AccountRows $b.Id
    if ($afterA.profiles -ne 0 -or $afterA.progress -ne 0 -or $afterA.users -ne 0 -or $afterA.states -ne 0) { throw 'Quedaron filas de la cuenta A.' }
    if ((ConvertTo-Json -InputObject $afterB -Compress) -cne (ConvertTo-Json -InputObject $beforeB -Compress)) {
        throw 'El perfil o el avance de B cambiaron.'
    }
    $passed = $true
} finally {
    foreach ($account in $created) {
        if ($account.Email -notmatch '^cdp-borrado-[a-f0-9]{32}-[ab]@example\.invalid$') { continue }
        try {
            $remaining = Invoke-Candidate GET "/auth/v1/admin/users/$($account.Id)" $admin $null @(200,404)
            if ($remaining.id -eq $account.Id -and $remaining.email -eq $account.Email) {
                $null = Invoke-Candidate DELETE "/auth/v1/admin/users/$($account.Id)" $admin
                $null = Invoke-Candidate GET "/auth/v1/admin/users/$($account.Id)" $admin $null 404
            }
            $rows = Read-AccountRows $account.Id
            if ($rows.users -ne 0 -or $rows.states -ne 0 -or $rows.profiles -ne 0 -or $rows.progress -ne 0) { throw 'Limpieza incompleta.' }
        } catch {
            $cleanupConfirmed = $false
            Write-Warning "No se confirmo la limpieza de la cuenta ficticia $($account.Email)."
        }
    }
    if ($admin) { $admin.Clear() }
    if ($dbPassword) { $dbPassword.Dispose() }
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    $secret.Dispose()
}
if ($passed -and $cleanupConfirmed) {
    Write-Output 'PASS: codigo incorrecto y reutilizado rechazados; password no sustituye OTP; Auth verifico OTP reciente; cuenta A, perfil, estado y avance eliminados. Cuenta B, perfil y avance intactos durante el ensayo. Cuentas desechables retiradas al finalizar.'
} elseif ($passed) { throw 'El ensayo verifico el borrado, pero no se confirmo la limpieza de todas las cuentas ficticias.' }
