@echo off
start "ExpOS Backend" cmd /k "cd /d %~dp0backend && ..\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000"
start "ExpOS Frontend" cmd /k "cd /d %~dp0frontend && npm run dev -- --host 127.0.0.1"
