@echo off

if "%1"=="install" (
    uv sync
    npm install
)

if "%1"=="offline" (
    uv run uvicorn src.app:app --host localhost --port 8000 --reload
)

if "%1"=="deploy" (
    serverless deploy
)

if "%1"=="remove" (
    serverless remove
)