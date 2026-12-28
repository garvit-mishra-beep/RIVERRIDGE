@echo off
title RIVERRIDGE - Stopping Platform
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0scripts\stop.ps1" -PauseOnExit
