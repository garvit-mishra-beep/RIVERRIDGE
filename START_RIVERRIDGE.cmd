@echo off
title RIVERRIDGE - Starting Platform
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0scripts\start.ps1" -OpenBrowser -PauseOnExit
