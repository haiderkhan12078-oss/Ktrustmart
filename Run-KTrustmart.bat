@echo off
setlocal
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo Python was not found. Install Python 3.11 or later and run this file again.
  pause
  exit /b 1
)
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 20 or later and run this file again.
  pause
  exit /b 1
)
set "PY=python"
if not exist ".venv\Scripts\python.exe" python -m venv .venv >nul 2>nul
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" -m pip --version >nul 2>nul
  if not errorlevel 1 set "PY=%~dp0.venv\Scripts\python.exe"
)
echo Installing local Django dependencies if needed...
if "%PY%"=="python" (python -m pip install --user -r requirements-local.txt) else ("%PY%" -m pip install -r requirements-local.txt)
if errorlevel 1 goto failed
set "NEED_FRONTEND="
if not exist "frontend\node_modules\vite\bin\vite.js" set "NEED_FRONTEND=1"
if not exist "frontend\node_modules\@fontsource-variable\dm-sans\index.css" set "NEED_FRONTEND=1"
if not exist "frontend\node_modules\@fontsource-variable\playfair-display\index.css" set "NEED_FRONTEND=1"
if defined NEED_FRONTEND (
  echo Installing React and Vite packages. This first setup needs internet access.
  pushd frontend
  call npm install --no-audit --no-fund
  if errorlevel 1 (popd & goto failed)
  popd
)
echo Preparing the database...
"%PY%" manage.py migrate
if errorlevel 1 goto failed
if exist ".preview-installed" (
  "%PY%" manage.py seed_store
) else (
  "%PY%" manage.py seed_store --preview
  if errorlevel 1 goto failed
  echo ready>.preview-installed
)
if errorlevel 1 goto failed
if not exist ".owner-ready" (
  echo Create the private owner account. Use khuzaimtrust@gmail.com as the username.
  "%PY%" manage.py createsuperuser --username khuzaimtrust@gmail.com --email khuzaimtrust@gmail.com
  if errorlevel 1 goto failed
  echo ready>.owner-ready
)
set "DJANGO_DEBUG=1"
set "DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1"
start "KTrustmart Django API" /min /D "%~dp0" "%PY%" manage.py runserver 127.0.0.1:8000
start "KTrustmart React" /min /D "%~dp0frontend" npm run dev -- --host 127.0.0.1 --strictPort
for /l %%I in (1,1,30) do (
  powershell -NoProfile -Command "try { $catalogue = Invoke-RestMethod -Uri 'http://127.0.0.1:5173/api/store/' -TimeoutSec 3; if ($catalogue.store.name) { exit 0 } } catch {} exit 1" >nul 2>nul
  if not errorlevel 1 goto ready
  timeout /t 1 /nobreak >nul
)
echo Store data did not load. Check the minimized Django and React windows.
pause
exit /b 1
:ready
start "" "http://127.0.0.1:5173"
echo KTrustmart is open. Keep both minimized KTrustmart windows running.
endlocal
exit /b 0
:failed
echo Setup did not finish. Check the message above, then run this file again.
pause
exit /b 1
