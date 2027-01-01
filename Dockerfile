FROM node:24-bookworm-slim AS ui
WORKDIR /ui
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim-bookworm
COPY --from=ghcr.io/astral-sh/uv:0.10.9 /uv /usr/local/bin/uv
WORKDIR /srv
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PF_DATA=/data HF_HOME=/data/huggingface PATH="/srv/.venv/bin:$PATH"
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core libgomp1 ca-certificates && rm -rf /var/lib/apt/lists/*
COPY pyproject.toml uv.lock ./
ARG PF_SPEECH=0
RUN if [ "$PF_SPEECH" = "1" ]; then uv sync --frozen --no-dev --extra speech; else uv sync --frozen --no-dev; fi
RUN useradd --uid 10001 --create-home studio && mkdir /data && chown studio:studio /data
COPY backend backend
COPY migrations migrations
COPY alembic.ini ./
COPY --from=ui /ui/dist frontend/dist
USER studio
EXPOSE 8000
HEALTHCHECK --interval=20s --timeout=4s --start-period=10s CMD python -c "from urllib.request import urlopen; urlopen('http://127.0.0.1:8000/api/health',timeout=3)"
CMD ["uvicorn","backend.main:app","--host","0.0.0.0","--port","8000","--workers","1","--ws-max-size","6291456","--no-access-log"]
