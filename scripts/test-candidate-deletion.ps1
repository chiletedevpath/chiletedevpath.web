#requires -Version 5.1
[CmdletBinding()]
param([switch]$Run)

$ErrorActionPreference = 'Stop'
if (-not $Run) {
    Write-Output 'Modo seguro: sin acceso remoto. Usa -Run para ensayar con dos cuentas nuevas.'
    return
}

$base = 'https://bpkjqxsvvhawfraliooh.supabase.co'
$publicKey = 'sb_publishable_8l8LGe-wRxElMS1aF2l9ww_Ml2CwXyx'
$origin = 'http://127.0.0.1:4402'
$secret = Read-Host 'Clave secreta sb_secret_ del proyecto chiletedevpath-candidato' -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
$admin = $null
$created = @()

function Invoke-Candidate([string]$Method, [string]$Path, [hashtable]$Headers, $Body, [int]$Expected = 200) {
    $options = @{
        Uri = "$base$Path"; Method = $Method; Headers = $Headers
        TimeoutSec = 20; UseBasicParsing = $true; MaximumRedirection = 0
        UserAgent = 'ChileteDevPath-CandidateDeletionTest/1.0'
    }
    if ($null -ne $Body) {
        $options.ContentType = 'application/json'
        $options.Body = ConvertTo-Json -InputObject $Body -Compress -Depth 5
    }
    try {
        $result = Invoke-WebRequest @options
        $status = [int]$result.StatusCode
    } catch {
        if (-not $_.Exception.Response) { throw "Fallo de conexion en $Method $Path." }
        $status = [int]$_.Exception.Response.StatusCode
    }
    if ($status -ne $Expected) { throw "$Method $Path devolvio HTTP $status; esperado $Expected." }
    if ($status -ge 200 -and $status -lt 300 -and $result.Content) { return ConvertFrom-Json $result.Content }
}

function Read-AccountRows([string]$Id) {
    $rows = [ordered]@{}
    foreach ($table in @('student_profiles', 'student_progress')) {
        $rows[$table] = @(Invoke-Candidate GET "/rest/v1/${table}?user_id=eq.$Id&select=*" $admin)
    }
    return $rows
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
    foreach ($table in @('student_profiles', 'student_progress')) {
        if ($beforeA[$table].Count -ne 1 -or $beforeB[$table].Count -ne 1) { throw "Falta evidencia inicial en $table." }
    }
    $a.Headers.Origin = $origin
    $deleted = Invoke-Candidate POST '/functions/v1/delete-account' $a.Headers @{ confirmation = 'ELIMINAR' }
    if ($deleted.code -ne 'DELETED') { throw 'La funcion no confirmo el borrado.' }
    $null = Invoke-Candidate GET "/auth/v1/admin/users/$($a.Id)" $admin $null 404
    $userB = Invoke-Candidate GET "/auth/v1/admin/users/$($b.Id)" $admin
    if ($userB.id -ne $b.Id) { throw 'Cuenta de control no verificada.' }
    $afterA = Read-AccountRows $a.Id
    $afterB = Read-AccountRows $b.Id
    foreach ($table in @('student_profiles', 'student_progress')) {
        if ($afterA[$table].Count -ne 0) { throw "Quedaron filas de A en $table." }
        if ((ConvertTo-Json -InputObject $afterB[$table] -Depth 10 -Compress) -cne
            (ConvertTo-Json -InputObject $beforeB[$table] -Depth 10 -Compress)) {
            throw "Cambios inesperados para B en $table."
        }
    }
    Write-Output 'PASS: cuenta A, perfil y avance eliminados. Cuenta B, perfil y avance intactos.'
} finally {
    foreach ($account in $created) { Write-Output "Cuenta ficticia del ensayo: $($account.Email)" }
    if ($admin) { $admin.Clear() }
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    $secret.Dispose()
}
