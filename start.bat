@echo off
setlocal EnableExtensions
title CareerPilot AI Launcher

echo ============================================================
echo   CareerPilot AI - Multi-Agent Career & Placement System
echo ============================================================
echo.

where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python is not installed or not in PATH.
    echo Please install Python 3.11+ from https://www.python.org/downloads/
    pause
    exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js 20+ LTS from https://nodejs.org/
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm is not available in PATH.
    pause
    exit /b 1
)

if not exist "%~dp0backend\.env" (
    if exist "%~dp0backend\.env.example" (
        copy "%~dp0backend\.env.example" "%~dp0backend\.env" >nul
        echo [INFO] Created backend\.env from .env.example ^(Offline Demo Mode active^).
    )
)

echo [1/4] Checking Python backend dependencies...
pushd "%~dp0backend"
python -c "import fastapi, uvicorn, pydantic, fitz, fpdf, dotenv, google.antigravity" >nul 2>&1
if errorlevel 1 (
    echo [INFO] Installing backend Python dependencies from requirements.txt...
    python -m pip install -r requirements.txt
    if errorlevel 1 (
        echo [ERROR] Failed to install Python dependencies.
        popd
        pause
        exit /b 1
    )
)
popd

echo [2/4] Checking Node.js frontend dependencies...
pushd "%~dp0frontend"
if not exist "node_modules" (
    echo [INFO] Installing frontend npm packages...
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed.
        popd
        pause
        exit /b 1
    )
)
popd

echo [3/4] Starting FastAPI Backend on http://127.0.0.1:8000 ...
start "CareerPilot AI - Backend (FastAPI)" cmd /k "cd /d ""%~dp0backend"" && python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload"

echo [4/4] Starting React Vite Frontend on http://localhost:5173 ...
start "CareerPilot AI - Frontend (Vite)" cmd /k "cd /d ""%~dp0frontend"" && npm run dev"

timeout /t 4 /nobreak >nul
echo.
echo ============================================================
echo   CareerPilot AI is starting!
echo   Frontend UI : http://localhost:5173
echo   Backend API : http://127.0.0.1:8000/docs
echo ============================================================
start "" http://localhost:5173
endlocal
