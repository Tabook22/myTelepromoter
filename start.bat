@echo off
rem Starts PromptFlow Studio on this computer and opens it in the browser.
title PromptFlow Studio
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Python environment not found. Run "uv sync" in this folder first.
  pause
  exit /b 1
)
if not exist "frontend\dist\index.html" (
  echo The interface is not built. Run "npm ci" and "npm run build" in the frontend folder first.
  pause
  exit /b 1
)
curl -s -m 2 http://127.0.0.1:8000/api/health | findstr /c:"ok" >nul
if not errorlevel 1 (
  echo PromptFlow Studio is already running.
  start "" http://localhost:8000
  exit /b 0
)
set PF_LOCAL=1
echo Starting PromptFlow Studio. Keep this window open while you use it.
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 60;$i++){try{$null=Invoke-WebRequest http://127.0.0.1:8000/api/health -UseBasicParsing -TimeoutSec 2;Start-Process http://localhost:8000;break}catch{Start-Sleep -Milliseconds 500}}"
".venv\Scripts\python.exe" -m uvicorn backend.main:app --port 8000
echo.
echo The server has stopped. If this was unexpected, the reason is shown above.
pause
