"""Single-process, revocable capability channels. Tokens are first-frame data, never URLs."""
import asyncio
import secrets
import time
from dataclasses import dataclass, field

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect

from .auth import Me, authenticate, digest, valid_origin
from .db import DB, Remote, Sessions, owned

router=APIRouter()
@dataclass
class Room:
    owner:str
    operator_key:str
    output_key:str
    remote_key:str
    expires:float
    pair_until:float
    operator:WebSocket|None=None
    controller:WebSocket|None=None
    pending:WebSocket|None=None
    viewers:set=field(default_factory=set)
    frame:dict=field(default_factory=dict)
    script:dict=field(default_factory=dict)
    code:str=""

rooms:dict[str,Room]={}
async def send(ws,data):
    if ws:
        try:await asyncio.wait_for(ws.send_json(data),2)
        except (RuntimeError,OSError,asyncio.TimeoutError):pass
async def close(ws,code=1000):
    if ws:
        try:await ws.close(code)
        except (RuntimeError,OSError,WebSocketDisconnect):pass
async def revoke(key):
    room=rooms.pop(key,None)
    if not room:return
    with Sessions() as db:
        item=db.get(Remote,key)
        if item:item.revoked=True;db.commit()
    await asyncio.gather(*(close(ws) for ws in [room.operator,room.pending,room.controller,*room.viewers]))

@router.post("/api/remote")
async def create(user:Me,db:DB):
    for key,room in list(rooms.items()):
        if room.owner==user.id or room.expires<=time.time():await revoke(key)
    operator,output,remote=[secrets.token_urlsafe(32) for _ in range(3)]
    r=Remote(user_id=user.id,token=digest(operator),expires=time.time()+7200)
    db.add(r);db.commit()
    rooms[r.id]=Room(user.id,r.token,digest(output),digest(remote),r.expires,time.time()+180)
    return {"id":r.id,"operator":operator,"presenter":output,"remote":remote,"expires":r.expires}
@router.delete("/api/remote/{key}")
async def remove(key:str,user:Me,db:DB):
    owned(db,Remote,user,key)
    await revoke(key)
    return {}
async def handshake(ws,role):
    if not valid_origin(ws):return
    await ws.accept()
    data=await asyncio.wait_for(ws.receive_json(),6)
    if not isinstance(data,dict):return
    key=data.get("id");room=rooms.get(key) if isinstance(key,str) else None
    if not room or room.expires<=time.time():return
    token=digest(str(data.get("token","")))
    expected={"teleprompter":room.operator_key,"remote":room.remote_key,"presenter":room.output_key}[role]
    if not secrets.compare_digest(token,expected):return
    if role=="teleprompter":
        with Sessions() as db:
            if authenticate(ws,db).id!=room.owner or room.operator:return
        room.operator=ws
    elif not room.operator:return
    elif role=="presenter":
        if len(room.viewers)>=6:return
        room.viewers.add(ws)
    else:
        if room.pair_until<time.time() or room.controller or room.pending:return
        room.remote_key="";room.pending=ws;room.code=str(secrets.randbelow(9000)+1000)
    return key,room

def summary(frame):
    return {k:frame.get(k) for k in ("position","playing","elapsed","remaining","total","wpm","mode","tracking","count","prompter","recording")}
async def dispatch(room,ws,role,msg):
    if not isinstance(msg,dict):return False
    if role=="remote":
        if ws!=room.controller or msg.get("command") not in ("play","faster","slower","restart","previous","next","back","forward","larger","smaller","question","record"):return False
        await send(room.operator,{"command":msg["command"]})
    elif role=="teleprompter":
        if "approve" in msg and room.pending:
            peer=room.pending;room.pending=None
            if msg["approve"]==room.code:
                room.controller=peer
                await send(peer,{"approved":True,**summary(room.frame)})
                await send(ws,{"paired":True})
            else:await close(peer,1008)
        elif "script" in msg:
            room.script=msg
            await asyncio.gather(*(send(peer,msg) for peer in room.viewers.copy()))
        elif "position" in msg:
            room.frame=msg
            await asyncio.gather(send(room.controller,summary(msg)),*(send(peer,msg) for peer in room.viewers.copy()))
    else:return False
    return True
async def channel(ws:WebSocket,role):
    room=None
    try:
        result=await handshake(ws,role)
        if not result:return await close(ws,1008)
        key,room=result
        if role=="remote":
            await send(ws,{"code":room.code});await send(room.operator,{"code":room.code})
        elif role=="presenter":
            if room.script:await send(ws,room.script)
            if room.frame:await send(ws,room.frame)
        else:await send(ws,{"ready":True})
        stamp=0;count=0
        while key in rooms:
            timeout=room.expires-time.time()
            if ws==room.pending:timeout=min(timeout,60)
            msg=await asyncio.wait_for(ws.receive_json(),max(0,timeout))
            if stamp!=int(time.time()):stamp=int(time.time());count=0
            count+=1
            if count>35 or not await dispatch(room,ws,role,msg):return await close(ws,1008)
    except WebSocketDisconnect:pass
    except (HTTPException,ValueError,TypeError,asyncio.TimeoutError,RuntimeError):await close(ws,1008)
    finally:
        if room:
            room.viewers.discard(ws)
            if room.operator==ws:await revoke(key)
            elif ws in (room.controller,room.pending):
                room.pending=room.controller=None
                await send(room.operator,{"paired":False})
@router.websocket("/ws/teleprompter")
async def operator(ws:WebSocket):await channel(ws,"teleprompter")
@router.websocket("/ws/remote")
async def controller(ws:WebSocket):await channel(ws,"remote")
@router.websocket("/ws/presenter")
async def presenter(ws:WebSocket):await channel(ws,"presenter")
