@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
  echo Virtual environment not found. Run run_demo.bat once to install dependencies.
  pause
  exit /b 1
)
call .venv\Scripts\activate.bat
python server.py
pause
