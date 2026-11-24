@echo off
rem Nightly production backup (Windows Task Scheduler runs this). Settings: .env.backup-prod (npm run backup:setup).
rem Log: %USERPROFILE%\RF-Ortho-Backups\backup.log
rem 1. database (scripts\backup.mjs)  2. patient files / X-rays (scripts\backup-files.mjs, incremental + encrypted)
rem Each step retries 4 times, 5 minutes apart: a laptop waking from sleep often has no network for the first minutes.
setlocal
cd /d "%~dp0.."
set "LOG=%USERPROFILE%\RF-Ortho-Backups\backup.log"
set "ENVFILE=.env.backup-prod"
set "WAIT=300"
if not exist "%USERPROFILE%\RF-Ortho-Backups" mkdir "%USERPROFILE%\RF-Ortho-Backups"
set "FAILED="
call :run database scripts\backup.mjs
call :run files scripts\backup-files.mjs
if defined FAILED exit /b 1
exit /b 0

rem call :run <label> <script>
:run
set "LABEL=%~1"
set "SCRIPT=%~2"
set /a tries=0
:retry
set /a tries+=1
echo ==== %DATE% %TIME% %LABEL% (attempt %tries%) >> "%LOG%"
node --env-file=%ENVFILE% %SCRIPT% >> "%LOG%" 2>&1
if not errorlevel 1 exit /b 0
if %tries% LSS 4 (
  echo %LABEL%: attempt %tries% failed, retrying in 5 minutes >> "%LOG%"
  rem timeout.exe refuses to run without a console (Task Scheduler): sleep via PowerShell instead.
  powershell -NoProfile -NonInteractive -Command "Start-Sleep -Seconds %WAIT%"
  goto retry
)
echo BACKUP FAILED (%LABEL%) after %tries% attempts >> "%LOG%"
set "FAILED=1"
msg %USERNAME% "RF Health Ortho: nightly backup failed (%LABEL%). The database may be paused on Supabase Free: open supabase.com and click Restore. Details: %USERPROFILE%\RF-Ortho-Backups\backup.log" >nul 2>&1
exit /b 1
