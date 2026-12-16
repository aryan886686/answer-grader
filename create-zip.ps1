# PowerShell script to create a zip file of the project
# Run this in PowerShell from the project directory

$projectPath = "C:\Users\aryan\AppData\Local\Claude-3p\local-agent-mode-sessions\c8e0ef61\00000000\53f905f7\outputs"
$zipPath = "C:\Users\aryan\AppData\Local\Claude-3p\local-agent-mode-sessions\c8e0ef61\00000000\53f905f7\answer-grader.zip"

# Remove existing zip if exists
if (Test-Path $zipPath) {
    Remove-Item $zipPath
}

# Create zip excluding node_modules, .next, .env.local
Compress-Archive -Path "$projectPath\*" -DestinationPath $zipPath -Force

Write-Host "Zip created at: $zipPath"
Write-Host "Size: " + (Get-Item $zipPath).Length/1MB + " MB"