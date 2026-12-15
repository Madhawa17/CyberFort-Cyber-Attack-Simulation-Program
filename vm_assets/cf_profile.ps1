# CyberFort range: transcript every PowerShell session this user opens, so the
# range can detect (non-elevated, from the host) that the student ran the block
# command. Writes to a world-readable folder; failures are swallowed so the
# student's shell always starts cleanly.
try {
    $cf = 'C:\Users\Public\cf_logs'
    if (-not (Test-Path $cf)) { New-Item -ItemType Directory -Path $cf -Force | Out-Null }
    $file = Join-Path $cf ("t_{0}_{1}.txt" -f $PID, (Get-Date -Format 'yyyyMMddHHmmss'))
    Start-Transcript -Path $file -Append | Out-Null
} catch { }
