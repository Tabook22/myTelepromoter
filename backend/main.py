import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from pathlib import Path

from alembic import command
from alembic.config import Config
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm.exc import StaleDataError

from . import auth, library


@asynccontextmanager
async def lifespan(app):
    command.upgrade(Config("alembic.ini"),"head")
    yield
app=FastAPI(title="PromptFlow Studio",version="1.0",lifespan=lifespan)
limits=defaultdict(deque)
def allowed(key,count):
    queue=limits[key];t=time.monotonic()
    while queue and queue[0]<t-60:queue.popleft()
    if len(queue)>=count:return False
    queue.append(t);return True
def fail(status,detail):return JSONResponse({"detail":detail},status_code=status)
@app.middleware("http")
async def protect(request:Request,call_next):
    if request.url.path.startswith("/api/"):
        write=request.method not in ("GET","HEAD")
        if write and ("origin" in request.headers and not auth.valid_origin(request) or request.headers.get("sec-fetch-site")=="cross-site"):return fail(403,"Invalid origin")
        if int(request.headers.get("content-length",0))>6_000_000:return fail(413,"Request too large")
        group="auth" if write and request.url.path.startswith("/api/auth/") else "api"
        if not allowed((request.client.host,group),15 if group=="auth" else 480):return fail(429,"Too many requests. Try again in a minute.")
    res=await call_next(request)
    res.headers["X-Content-Type-Options"]="nosniff"
    res.headers["Referrer-Policy"]="no-referrer"
    if request.url.path.startswith("/api/"):res.headers["Cache-Control"]="no-store"
    return res
@app.exception_handler(RequestValidationError)
async def invalid(request,exc):return fail(422,"Check "+", ".join(str(e["loc"][-1])+" "+e["msg"] for e in exc.errors())[:400])
@app.exception_handler(IntegrityError)
@app.exception_handler(StaleDataError)
async def conflict(request,exc):return fail(409,"Conflicting update or duplicate name. Refresh and retry.")
@app.get("/api/health")
def health():return {"status":"ok"}
app.include_router(auth.router)
app.include_router(library.router)
from . import reading

app.include_router(reading.router)
from . import speech

app.include_router(speech.router)
from . import ai

app.include_router(ai.router)
from . import broadcast

app.include_router(broadcast.router)
dist=Path("frontend/dist")
if dist.is_dir():app.mount("/",StaticFiles(directory=dist,html=True))
