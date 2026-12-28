@echo off
title RIVERRIDGE - Reset Demonstration Data
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0scripts\reset-demo.ps1" -PauseOnExit
