$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$serverScript = Join-Path $root 'BRANCH_WARS_LAN_SERVER.ps1'

$probe = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
$probe.Start()
$port = ([Net.IPEndPoint]$probe.LocalEndpoint).Port
$probe.Stop()

$process = $null
try {
    $arguments = @(
        '-NoProfile',
        '-ExecutionPolicy', 'Bypass',
        '-File', ('"' + $serverScript + '"'),
        '-Port', $port,
        '-NoBrowser',
        '-LoopbackOnly'
    )
    if ($env:OS -eq 'Windows_NT') {
        $process = Start-Process -FilePath 'powershell.exe' -ArgumentList $arguments -WindowStyle Hidden -PassThru
    } else {
        $process = Start-Process -FilePath (Join-Path $PSHOME 'pwsh') -ArgumentList $arguments -PassThru
    }
    $base = "http://127.0.0.1:$port"
    $health = $null
    for ($attempt = 0; $attempt -lt 40 -and -not $health; $attempt++) {
        Start-Sleep -Milliseconds 125
        try { $health = Invoke-RestMethod -Uri "$base/api/health" -TimeoutSec 2 } catch { }
    }
    if (-not $health.ok) { throw 'LAN test server did not become healthy.' }
    if ($health.version -ne '8.0') { throw "Unexpected LAN server version $($health.version)." }

    $hostRoom = Invoke-RestMethod -Method Post -Uri "$base/api/create" -ContentType 'application/json' -Body '{"hostName":"Host Test Bank"}'
    # A vacant guest seat is not an empty-string authentication credential.
    foreach ($candidateToken in @('', 'invalid-token')) {
        $denied = $false
        try { Invoke-RestMethod -Uri "$base/api/poll?room=$($hostRoom.room)&token=$candidateToken&after=0" -TimeoutSec 2 | Out-Null }
        catch { if ([int]$_.Exception.Response.StatusCode -eq 403) { $denied = $true } else { throw } }
        if (-not $denied) { throw 'Unauthenticated client could poll a vacant guest seat.' }
        $denied = $false
        $unauthorized = @{ room = $hostRoom.room; token = $candidateToken; clientId = 'unauthorized'; message = @{ type = 'hello' } } | ConvertTo-Json -Depth 8 -Compress
        try { Invoke-RestMethod -Method Post -Uri "$base/api/send" -ContentType 'application/json' -Body $unauthorized | Out-Null }
        catch { if ([int]$_.Exception.Response.StatusCode -eq 403) { $denied = $true } else { throw } }
        if (-not $denied) { throw 'Unauthenticated client could send from a vacant guest seat.' }
    }
    $guestBody = @{ room = $hostRoom.room; name = 'Guest Test Bank'; resume = ('a' * 48) } | ConvertTo-Json -Compress
    $guest = Invoke-RestMethod -Method Post -Uri "$base/api/join" -ContentType 'application/json' -Body $guestBody
    foreach ($invalidMessage in @($null, 'text', @{ noType = 'bad' }, @{ type = 42 })) {
        $denied = $false
        $badBody = @{ room = $hostRoom.room; token = $guest.token; message = $invalidMessage } | ConvertTo-Json -Depth 8 -Compress
        try { Invoke-RestMethod -Method Post -Uri "$base/api/send" -ContentType 'application/json' -Body $badBody | Out-Null }
        catch { if ([int]$_.Exception.Response.StatusCode -eq 400) { $denied = $true } else { throw } }
        if (-not $denied) { throw 'Malformed message entered the LAN relay.' }
    }

    $clientId = [guid]::NewGuid().ToString('N')
    $messageBody = @{ room = $hostRoom.room; token = $guest.token; clientId = $clientId; message = @{ type = 'hello'; name = 'Guest Test Bank' } } | ConvertTo-Json -Depth 8 -Compress
    $first = Invoke-RestMethod -Method Post -Uri "$base/api/send" -ContentType 'application/json' -Body $messageBody
    $duplicate = Invoke-RestMethod -Method Post -Uri "$base/api/send" -ContentType 'application/json' -Body $messageBody
    if (-not $first.ok -or -not $duplicate.ok -or -not $duplicate.duplicate) { throw 'Duplicate LAN message was not acknowledged idempotently.' }
    if ($first.seq -ne $duplicate.seq) { throw 'Duplicate LAN message received a second sequence number.' }

    $poll = Invoke-RestMethod -Uri "$base/api/poll?room=$($hostRoom.room)&token=$($hostRoom.token)&after=0" -TimeoutSec 2
    if (@($poll.messages).Count -ne 1) { throw "Host received $(@($poll.messages).Count) copies of one guest message." }
    if ($poll.messages[0].message.type -ne 'hello') { throw 'LAN relay changed the message payload.' }

    if (-not $poll.connected) { throw 'Joined guest missing from heartbeat.' }
    $retry = Invoke-RestMethod -Uri "$base/api/poll?room=$($hostRoom.room)&token=$($hostRoom.token)&after=0"
    if ($retry.messages[0].seq -ne $first.seq) { throw 'Unacknowledged message was discarded.' }
    $ack = Invoke-RestMethod -Uri "$base/api/poll?room=$($hostRoom.room)&token=$($hostRoom.token)&after=$($first.seq)"
    if (@($ack.messages).Count) { throw 'Acknowledged message was replayed.' }
    $resumed = Invoke-RestMethod -Method Post -Uri "$base/api/join" -ContentType 'application/json' -Body $guestBody
    if (-not $resumed.resumed -or $resumed.token -ne $guest.token -or $resumed.after -ne $first.seq) { throw 'Guest could not rejoin with the saved proof.' }
    $denied = $false
    try { Invoke-RestMethod -Method Post -Uri "$base/api/join" -ContentType 'application/json' -Body ($guestBody.Replace(('a' * 48), ('b' * 48))) | Out-Null }
    catch { $denied = [int]$_.Exception.Response.StatusCode -eq 409 }
    if (-not $denied) { throw 'Wrong rejoin proof took the guest seat.' }
    Write-Host 'Branch Wars PowerShell LAN server tests passed: health, create, vacant-seat authentication, malformed-message rejection, join, relay, and retry deduplication.' -ForegroundColor Green
} finally {
    if ($process -and -not $process.HasExited) { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue }
}
