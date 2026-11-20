@echo off
rem Nightly production backup (Windows Task Scheduler runs this). Settings: .env.backup-prod (npm run backup:setup).
rem Log: %USERPROFILE%\RF-Ortho-Backups\backup.log
rem Retries 4 times, 5 minutes apart: a laptop waking from sleep often has no network for the first minutes.
setlocal
cd /d "%~dp0.."
set "LOG=%USERPROFILE%\RF-Ortho-Backups\backup.log"
if not exist "%USERPROFILE%\RF-Ortho-Backups" mkdir "%USERPROFILE%\RF-Ortho-Backups"
set /a tries=0
:retry
set /a tries+=1
echo ==== %DATE% %TIME% (attempt %tries%) >> "%LOG%"
node --env-file=.env.backup-prod scripts\backup.mjs >> "%LOG%" 2>&1
if not errorlevel 1 exit /b 0
if %tries% LSS 4 (
  echo attempt %tries% failed, retrying in 5 minutes >> "%LOG%"
  rem timeout.exe refuses to run without a console (Task Scheduler): sleep via PowerShell instead.
  powershell -NoProfile -NonInteractive -Command "Start-Sleep -Seconds 300"
  goto retry
)
echo BACKUP FAILED after %tries% attempts >> "%LOG%"
exit /b 1
