@echo off
REM ===========================================================================
REM  Nasra - go live (one double-click)
REM  Flips PUBLISH_GUARD_MODE to live after checking the bot token and the
REM  channel. It never publishes anything: the switch in the panel stays shut.
REM ===========================================================================
setlocal EnableExtensions
chcp 65001 >nul
title Nasra - go live
cd /d "%~dp0"

cls
echo.
where node >nul 2>nul
if errorlevel 1 goto nonode
if not exist "%~dp0package.json" goto noproject
if not exist "%~dp0.env" goto nosetup

node "%~dp0scripts\go-live.mjs"
echo.
pause
exit /b 0

:nonode
echo   [!] Node.js is not installed.
echo.
echo   Install the LTS version once:  https://nodejs.org
echo.
pause
exit /b 1

:noproject
echo   [!] This file must sit next to the project files.
echo.
pause
exit /b 1

:nosetup
echo   [!] Setup has not run yet.
echo.
echo   Double-click nasra-setup.bat once, then this file again.
echo.
pause
exit /b 1
