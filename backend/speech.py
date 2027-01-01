import asyncio
import importlib.util
import io
import os
import time
import wave
from functools import lru_cache

import httpx
from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect

from .auth import Me, authenticate, valid_origin
from .db import Sessions

router=APIRouter()
cloud_urls={"openai":"https://api.openai.com/v1/audio/transcriptions","groq":"https://api.groq.com/openai/v1/audio/transcriptions"}
def capabilities():
    return {"local":bool(importlib.util.find_spec("faster_whisper")),"cloud":os.getenv("PF_STT_PROVIDER") if os.getenv("PF_STT_KEY") and os.getenv("PF_STT_MODEL") and os.getenv("PF_STT_PROVIDER") in cloud_urls else None}
@router.get("/api/speech/engines")
def engines(user:Me):return capabilities()

@lru_cache(maxsize=1)
def whisper():
    from faster_whisper import WhisperModel
    return WhisperModel(os.getenv("PF_WHISPER","base"),device=os.getenv("PF_DEVICE","cpu"),compute_type=os.getenv("PF_COMPUTE","int8"),local_files_only=os.getenv("PF_OFFLINE")=="1")
def transcribe(raw,lang):
    import numpy as np
    waveform=np.frombuffer(raw,dtype="<i2").astype("float32")/32768
    segments,_=whisper().transcribe(waveform,language=lang,beam_size=1,condition_on_previous_text=False,vad_filter=True)
    return " ".join(s.text for s in segments).strip()
async def cloud(raw,lang):
    f=io.BytesIO()
    with wave.open(f,"wb") as wav:
        wav.setparams((1,2,16000,0,"NONE",""));wav.writeframes(raw)
    body={"model":os.environ["PF_STT_MODEL"]}
    if lang:body["language"]=lang
    async with httpx.AsyncClient(timeout=18,trust_env=False) as client:
        r=await client.post(cloud_urls[os.environ["PF_STT_PROVIDER"]],headers={"Authorization":"Bearer "+os.environ["PF_STT_KEY"]},files={"file":("speech.wav",f.getvalue(),"audio/wav")},data=body)
        r.raise_for_status()
        return r.json()["text"]

slots=asyncio.Semaphore(2)
@router.websocket("/ws/speech")
async def speech(ws:WebSocket):
    if not valid_origin(ws):return await ws.close(1008)
    try:
        with Sessions() as db:authenticate(ws,db)
    except HTTPException:return await ws.close(1008)
    await ws.accept()
    try:
        cfg=await asyncio.wait_for(ws.receive_json(),8)
        engine=cfg.get("engine");lang=cfg.get("language","").split("-")[0]
        if lang in ("mul","auto",""):lang=None
        if engine not in ("local","cloud") or not capabilities()[engine] or engine=="cloud" and cfg.get("consent") is not True:
            return await ws.close(1008)
        await ws.send_json({"ready":True})
        start=time.monotonic();total=0
        while time.monotonic()-start<7200:
            raw=await asyncio.wait_for(ws.receive_bytes(),300)
            total+=len(raw)
            if len(raw)%2 or not 3200<=len(raw)<=128000 or total>(time.monotonic()-start+6)*44000:return await ws.close(1008)
            async with slots:
                text=await cloud(raw,lang) if engine=="cloud" else await asyncio.to_thread(transcribe,raw,lang)
            await ws.send_json({"text":text})
    except WebSocketDisconnect:return
    except Exception:
        try:await ws.close(1011,"Transcription unavailable")
        except RuntimeError:pass
