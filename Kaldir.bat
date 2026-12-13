@echo off
chcp 65001 >nul
title Discord+
if not exist "%~dp0dosyalar\kur.ps1" (
  echo.
  echo   Once zip dosyasini bir klasore cikart, sonra buradan calistir.
  echo.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0dosyalar\kur.ps1" -Kaldir
pause
