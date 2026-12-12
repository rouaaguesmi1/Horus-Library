# Horus Library: one-command startup (Windows PowerShell)
# Starts the FastAPI backend on :8000 and the Vite frontend on :5173.
# Closing the frontend (Ctrl+C) also stops the backend.

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot

Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host " HORUS LIBRARY: research knowledge graph for scientific history" -ForegroundColor Cyan
Write-Host "=================================================================" -ForegroundColor Cyan

# ─── Python environment ───────────────────────────────────────────────────────
$python = Join-Path $root ".venv\Scripts\python.exe"
$requirements = Join-Path $root "apps\api\requirements.txt"
if (-not (Test-Path $python)) {
    Write-Host "[!] Python virtual environment not found. Creating .venv ..." -ForegroundColor Yellow
    python -m venv (Join-Path $root ".venv")
    & $python -m pip install --upgrade pip
    & $python -m pip install -r $requirements
} else {
    # Install anything missing (fast no-op when up to date)
    & $python -c "import fastapi, uvicorn, networkx, sqlalchemy, aiosqlite, httpx, pydantic_settings" 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[!] Installing missing Python packages ..." -ForegroundColor Yellow
        & $python -m pip install -r $requirements
    }
}

# ─── Node dependencies ────────────────────────────────────────────────────────
$web = Join-Path $root "apps\web"
if (-not (Test-Path (Join-Path $web "node_modules"))) {
    Write-Host "[!] Installing frontend dependencies (npm install) ..." -ForegroundColor Yellow
    Push-Location $web
    npm install
    Pop-Location
}

# ─── Backend ──────────────────────────────────────────────────────────────────
Write-Host "[+] Starting API on http://127.0.0.1:8000 (docs at /docs) ..." -ForegroundColor Green
$backend = Start-Process -FilePath $python `
    -ArgumentList "-m", "uvicorn", "apps.api.src.main:app", "--host", "127.0.0.1", "--port", "8000" `
    -WorkingDirectory $root -PassThru -NoNewWindow

try {
    # Wait until the API answers (seeding the graph takes a few seconds on first run)
    $ready = $false
    for ($i = 0; $i -lt 60; $i++) {
        if ($backend.HasExited) { throw "The API process exited during startup (exit code $($backend.ExitCode))." }
        try {
            Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/health" -TimeoutSec 2 | Out-Null
            $ready = $true
            break
        } catch {
            Start-Sleep -Milliseconds 500
        }
    }
    if (-not $ready) { Write-Host "[!] API did not answer within 30s; starting the frontend anyway." -ForegroundColor Yellow }

    # ─── Frontend ─────────────────────────────────────────────────────────────
    Write-Host "[+] Starting research workstation on http://localhost:5173 ..." -ForegroundColor Green
    Push-Location $web
    npm run dev
}
finally {
    Pop-Location -ErrorAction SilentlyContinue
    if ($backend -and -not $backend.HasExited) {
        Write-Host "[-] Stopping API ..." -ForegroundColor Yellow
        Stop-Process -Id $backend.Id -Force -ErrorAction SilentlyContinue
    }
}
