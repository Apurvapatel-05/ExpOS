@echo off
echo Installing ExpOS dependencies...
python -m venv .venv
call .venv\Scripts\activate.bat
python -m pip install --upgrade pip
python -m pip install -r backend\requirements.txt
cd frontend
call npm install
cd ..
echo.
echo Setup complete. Run start.bat to launch ExpOS.
