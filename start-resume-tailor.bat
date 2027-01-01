@echo off
setlocal

set "API_PID=%TEMP%\resume-tailor-api-%USERNAME%.pid"
set "UI_PID=%TEMP%\resume-tailor-ui-%USERNAME%.pid"
set "API_DIR=%~dp0backend"
set "UI_DIR=%~dp0frontend"

taskkill /F /T /FI "WINDOWTITLE eq RESUME TAILOR API*" >nul 2>&1
taskkill /F /T /FI "WINDOWTITLE eq RESUME TAILOR UI*" >nul 2>&1

for %%F in ("%API_PID%" "%UI_PID%") do (
    if exist "%%~F" (
        for /f "usebackq" %%P in ("%%~F") do taskkill /F /T /PID %%P >nul 2>&1
        del "%%~F"
    )
)

powershell -NoProfile -Command "$p = Start-Process -FilePath $env:ComSpec -ArgumentList '/k title RESUME TAILOR API & venv\Scripts\python.exe app.py' -WorkingDirectory $env:API_DIR -PassThru; Set-Content -Path $env:API_PID -Value $p.Id"
powershell -NoProfile -Command "$p = Start-Process -FilePath $env:ComSpec -ArgumentList '/k title RESUME TAILOR UI & npm run dev' -WorkingDirectory $env:UI_DIR -PassThru; Set-Content -Path $env:UI_PID -Value $p.Id"
