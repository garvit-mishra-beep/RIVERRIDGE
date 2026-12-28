@echo off
title RIVERRIDGE - Backup Database & Media
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0scripts\backup.ps1" -PauseOnExit
