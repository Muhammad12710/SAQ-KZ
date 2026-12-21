@echo off
setlocal
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" goto run
where py >nul 2>&1
if errorlevel 1 (python -m venv .venv) else (py -3 -m venv .venv)
if errorlevel 1 goto fail
:run
".venv\Scripts\python.exe" -c "import flask, waitress" >nul 2>&1
if errorlevel 1 ".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto fail
echo Keep this window open. Save your private token. Do not share the token.
".venv\Scripts\python.exe" app.py
pause
exit /b
:fail
echo Install Python 3.12 with pip and check the internet connection.
pause
