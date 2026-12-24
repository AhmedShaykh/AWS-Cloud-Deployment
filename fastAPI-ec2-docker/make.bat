@echo off
setlocal

rem ---------- settings ----------
rem Python version comes from the .python-version file (one place for uv, Docker and the team)
set PYTHON_VERSION=3.12
if exist .python-version set /p PYTHON_VERSION=<.python-version

set IMAGE_NAME=fastapi-ec2
set PORT=8000
set NETWORK=fastapi-ec2-docker_default

rem ---------- commands ----------
if "%1"=="" goto help
if /i "%1"=="install" goto install
if /i "%1"=="run" goto run
if /i "%1"=="docker-build" goto docker_build
if /i "%1"=="docker-run" goto docker_run
if /i "%1"=="help" goto help
goto unknown

:install
echo Installing Python %PYTHON_VERSION% and dependencies...
uv python install %PYTHON_VERSION% || goto fail
uv sync --python %PYTHON_VERSION% || goto fail
goto done

:run
set REDIS_URL=redis://localhost:6379/0
set KAFKA_BOOTSTRAP_SERVERS=localhost:9092
set RABBITMQ_URL=amqp://yourname%%40gmail.com:MyPass123@localhost:5672/
uv run --python %PYTHON_VERSION% uvicorn src.app:app --host localhost --port %PORT% --reload || goto fail
goto done

:docker_build
echo Building image %IMAGE_NAME% with Python %PYTHON_VERSION%...
docker build --build-arg PYTHON_VERSION=%PYTHON_VERSION% -t %IMAGE_NAME% . || goto fail
goto done

:docker_run
docker run --rm --name %IMAGE_NAME% --network %NETWORK% -p %PORT%:8000 --env-file .env -e REDIS_URL=redis://redis:6379/0 -e KAFKA_BOOTSTRAP_SERVERS=kafka:29092 -e RABBITMQ_URL=amqp://yourname%%40gmail.com:MyPass123@rabbitmq:5672/ %IMAGE_NAME% || goto fail
goto done

:help
echo.
echo Usage: make ^<command^>
echo.
echo   install        install Python %PYTHON_VERSION% with uv and Python packages
echo   run            run FastAPI locally on http://localhost:%PORT% with reload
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