# syntax=docker/dockerfile:1.7

# Python version comes from the build (make docker-build passes it from .python-version)
ARG PYTHON_VERSION=3.12

# ---------- build: install dependencies with uv ----------
FROM python:${PYTHON_VERSION}-slim AS build

# pin uv for repeatable builds, example: --build-arg UV_VERSION=0.9.0 (check with: uv --version)
ARG UV_VERSION=latest
COPY --from=ghcr.io/astral-sh/uv:${UV_VERSION} /uv /bin/uv

WORKDIR /app

ENV UV_COMPILE_BYTECODE=1
ENV UV_LINK_MODE=copy

# only the dependency files first, so this layer is cached until dependencies change
COPY pyproject.toml uv.lock ./

RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev --no-install-project

# ---------- run: small final image (no uv, no build cache) ----------
FROM python:${PYTHON_VERSION}-slim AS runner

WORKDIR /app

ENV PYTHONUNBUFFERED=1
ENV PATH="/app/.venv/bin:$PATH"

# run as a normal user, not root
RUN useradd --create-home --shell /usr/sbin/nologin appuser

COPY --from=build --chown=appuser:appuser /app/.venv ./.venv
COPY --chown=appuser:appuser main.py ./
COPY --chown=appuser:appuser src ./src

USER appuser

EXPOSE 8000

# marks the container unhealthy if nothing listens on the port
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import socket; socket.create_connection(('127.0.0.1', 8000), 3)"

CMD ["uvicorn", "src.app:app", "--host", "0.0.0.0", "--port", "8000"]