@echo off
setlocal

rem ---------- settings ----------
rem Python version comes from the .python-version file (one place for uv, Docker and the team)
set PYTHON_VERSION=3.12
if exist .python-version set /p PYTHON_VERSION=<.python-version

set IMAGE_NAME=fastapi-rds
set PORT=8000

rem ---------- commands ----------
if "%1"=="" goto help
if /i "%1"=="install" goto install
if /i "%1"=="offline" goto offline
if /i "%1"=="deploy" goto deploy
if /i "%1"=="remove" goto remove
if /i "%1"=="docker-build" goto docker_build
if /i "%1"=="docker-run" goto docker_run
if /i "%1"=="help" goto help
goto unknown

:install
echo Installing Python %PYTHON_VERSION% and dependencies...
uv python install %PYTHON_VERSION% || goto fail
uv sync --python %PYTHON_VERSION% || goto fail
call npm install || goto fail
goto done

:offline
uv run --python %PYTHON_VERSION% uvicorn src.app:app --host localhost --port %PORT% --reload
goto done

:deploy
call serverless deploy || goto fail
goto done

:remove
call serverless remove || goto fail
goto done

:docker_build
echo Building image %IMAGE_NAME% with Python %PYTHON_VERSION%...
docker build --build-arg PYTHON_VERSION=%PYTHON_VERSION% -t %IMAGE_NAME% . || goto fail
goto done

:docker_run
docker run --rm -p %PORT%:8000 --env-file .env %IMAGE_NAME% || goto fail
goto done

:help
echo.
echo Usage: make ^<command^>
echo.
echo   install        install Python %PYTHON_VERSION% with uv, Python packages and npm packages
echo   offline        run FastAPI locally on http://localhost:%PORT% with reload
echo   deploy         serverless deploy
echo   remove         serverless remove
echo   docker-build   build the Docker image (same Python version)
echo   docker-run     run the Docker image on port %PORT%
echo.
goto done

:unknown
echo Unknown command: %1
goto help

:fail
echo.
echo Command failed.
exit /b 1

:done
exit /b 0