from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field

from .auth import Me
from .db import DB, Reading, Report, Script, now, owned

router=APIRouter(prefix="/api")
class Finish(BaseModel):
    script_id:str
    position:int=Field(ge=0)
    elapsed:float=Field(ge=0,le=604800)
    wpm:float=Field(ge=0,le=2000)
    mode:Literal["manual","auto","voice","follow"]
    metrics:dict|None=None
@router.post("/sessions")
def finish(data:Finish,db:DB,user:Me):
    s=owned(db,Script,user,data.script_id)
    s.last_reading_position=data.position;s.last_read=now()
    r=Reading(user_id=user.id,**data.model_dump(exclude={"metrics"}))
    db.add(r);db.flush()
    if data.metrics is not None:db.add(Report(user_id=user.id,session_id=r.id,metrics=data.metrics))
    db.commit()
    return r.public()
