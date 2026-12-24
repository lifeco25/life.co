@echo off
cd /d "%~dp0"
py -3 --version >nul 2>nul && (py -3 start.py & goto end)
python --version >nul 2>nul && (python start.py & goto end)
echo.
echo   life.co needs Python. Get it from https://www.python.org/downloads/
echo   Then double-click start.bat again.
echo.
:end
if errorlevel 1 pause
