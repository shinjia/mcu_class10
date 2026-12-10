@echo off
setlocal
set "BROKER=%ProgramFiles%\mosquitto\mosquitto.exe"
if not exist "%BROKER%" (
  echo Mosquitto not found: "%BROKER%"
  echo Install Eclipse Mosquitto for Windows or set BROKER to its absolute path.
  pause
  exit /b 2
)
echo Classroom LAN only. Do not expose ports 1883 or 9001 to the Internet.
echo Press Ctrl+C to stop Mosquitto after class.
"%BROKER%" -c "%~dp0mosquitto-class.conf" -v
if errorlevel 1 (
  echo Mosquitto stopped. Check the log above, including ports already in use.
  pause
)
