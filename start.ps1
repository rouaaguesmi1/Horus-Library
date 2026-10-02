# Horus Library — One-Command Startup Script (Windows PowerShell)
Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host " HORUS LIBRARY — JARVIS FOR SCIENTIFIC HISTORY" -ForegroundColor Cyan
Write-Host " Agentic AI Research Knowledge Graph" -ForegroundColor Cyan
Write-Host "=================================================================" -ForegroundColor Cyan

$root = $PSScriptRoot

# Check Python venv
$python = "$root\.venv\Scripts\python.exe"
if (-not (Test-Path $python)) {
    Write-Host "[!] Python virtual environment not found. Creating..." -ForegroundColor Yellow
    python -m venv "$root\.venv"
    & "$root\.venv\Scripts\pip" install -r "$root\apps\api\requirements.txt"
}

# Start Backend API in background
Write-Host "[+] Launching FastAPI Backend on http://127.0.0.1:8000..." -ForegroundColor Green
$backendJob = Start-Process -FilePath $python -ArgumentList "-m", "uvicorn", "apps.api.src.main:app", "--host", "127.0.0.1", "--port", "8000" -WorkingDirectory $root -PassThru

Start-Sleep -Seconds 2

# Start Frontend
Write-Host "[+] Launching React Research Workstation on http://localhost:5173..." -ForegroundColor Green
Set-Location "$root\apps\web"
npm run dev
