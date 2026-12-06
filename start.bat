@echo off
rem CYBER: INFILTRATION - local server launcher
cd /d "%~dp0"
echo Starting local server at http://localhost:8000
echo Close this window to stop the server.
start "" http://localhost:8000
where python >nul 2>nul
if %errorlevel%==0 (
  python -m http.server 8000
) else (
  py -m http.server 8000
)
pause
