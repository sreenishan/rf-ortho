@echo off
rem Nightly production backup (Windows Task Scheduler runs this). Settings: .env.backup-prod (npm run backup:setup).
rem Log: %USERPROFILE%\RF-Ortho-Backups\backup.log
cd /d "%~dp0.."
if not exist "%USERPROFILE%\RF-Ortho-Backups" mkdir "%USERPROFILE%\RF-Ortho-Backups"
echo ==== %DATE% %TIME% >> "%USERPROFILE%\RF-Ortho-Backups\backup.log"
node --env-file=.env.backup-prod scripts\backup.mjs >> "%USERPROFILE%\RF-Ortho-Backups\backup.log" 2>&1
if errorlevel 1 echo BACKUP FAILED (exit %ERRORLEVEL%) >> "%USERPROFILE%\RF-Ortho-Backups\backup.log"
