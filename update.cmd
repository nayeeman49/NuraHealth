@echo off
rem Applies the newest firstlook*.zip from your Downloads folder over this project.
rem Never touches .env (your keys), data\ (patients) or public\media (photos/videos).
setlocal
set "DL=%USERPROFILE%\Downloads"
set "ZIP="
for /f "delims=" %%F in ('dir /b /o-d "%DL%\firstlook*.zip" 2^>nul') do if not defined ZIP set "ZIP=%DL%\%%F"
if not defined ZIP (
  echo No firstlook*.zip found in %DL%. Download the latest zip first.
  exit /b 1
)
echo Updating from "%ZIP%" ...
set "T=%TEMP%\firstlook-update"
if exist "%T%" rmdir /s /q "%T%"
mkdir "%T%"
tar -xf "%ZIP%" -C "%T%"
if not exist "%T%\firstlook\server.js" (
  echo That zip doesn't look like Nura Health. Nothing changed.
  exit /b 1
)
robocopy "%T%\firstlook" "%~dp0." /E /XD data .git node_modules /XF .env /NFL /NDL /NJH /NJS /NP >nul
rmdir /s /q "%T%"
echo.
echo  Done. Code updated; your .env keys and patient data were left alone.
echo  Next: restart the app (Ctrl+C, then npm start). To save to GitHub: npm run push
exit /b 0
