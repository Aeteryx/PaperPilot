@echo off
setlocal
title PaperPilot

set "machine=%PROCESSOR_ARCHITECTURE%"
if defined PROCESSOR_ARCHITEW6432 set "machine=%PROCESSOR_ARCHITEW6432%"
set "runtime="
if /i "%machine%"=="AMD64" set "runtime=win-x64"
if /i "%machine%"=="ARM64" set "runtime=win-arm64"
if /i "%machine%"=="x86" set "runtime=win-x86"

if not defined runtime (
  echo Unsupported Windows CPU architecture: %machine%
  pause
  exit /b 1
)

set "node=%~dp0runtime\node-%runtime%.exe"
if not exist "%node%" (
  echo Bundled Node.js is missing. Copy the complete dist folder.
  pause
  exit /b 1
)
"%node%" "%~dp0start.mjs" --open --watch-launcher
if errorlevel 1 pause

