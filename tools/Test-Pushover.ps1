# Run locally in PowerShell. Prompts never echo or persist the keys.
$ErrorActionPreference = 'Stop'
function Read-LocalSecret([string]$Prompt) {
    $s = Read-Host -Prompt $Prompt -AsSecureString
    $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p); $s.Dispose() }
}
$token = Read-LocalSecret 'Pushover application API token'
$user = Read-LocalSecret 'Pushover user key'
try {
    if ($token -notmatch '^[A-Za-z0-9]{30}$' -or $user -notmatch '^[A-Za-z0-9]{30}$') { throw 'Invalid key format.' }
    $result = Invoke-RestMethod -Method Post -Uri 'https://api.pushover.net/1/messages.json' -ContentType 'application/x-www-form-urlencoded' -Body @{
        token = $token; user = $user; title = 'Bosch'
        message = 'Pushover test bildirimi. Makine durumu degismedi.'
    } -TimeoutSec 15
    if ($result.status -eq 1) { Write-Host 'Pushover accepted the test message.' }
    else { Write-Host 'Pushover did not confirm the test.' }
} catch {
    Write-Host 'Test failed. Check keys, internet, and Pushover account/device.'
    exit 1
} finally { Remove-Variable token,user -ErrorAction SilentlyContinue }
