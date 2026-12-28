@echo off
title RIVERRIDGE - System Status
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0scripts\status.ps1" -PauseOnExit
