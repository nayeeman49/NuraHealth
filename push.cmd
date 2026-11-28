@echo off
rem Saves the current code to GitHub (.env, data and media are excluded by .gitignore).
git add -A
git commit -m "Update %date% %time:~0,5%"
git push
