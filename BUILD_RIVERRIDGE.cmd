@echo off
title RIVERRIDGE - Build Production Artifacts
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0scripts\build.ps1" -PauseOnExit
