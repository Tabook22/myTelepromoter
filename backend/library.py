from fastapi import APIRouter, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select

from .auth import Me
from .content import Draft, save, serialize, snapshot
from .db import (
    DB,
    Folder,
    Preferences,
    Preset,
    Reading,
    Report,
    Script,
    Section,
    Speaker,
    Speech,
    Tag,
    Version,
    mine,
    owned,
)
from .files import export, extract

router=APIRouter(prefix="/api")
@router.get("/scripts")
def scripts(db:DB,user:Me):
    return [serialize(db,s) for s in db.scalars(mine(Script,user).order_by(Script.updated_at.desc()))]
@router.get("/scripts/{key}")
def detail(key:str,db:DB,user:Me):return serialize(db,owned(db,Script,user,key))
@router.post("/scripts",status_code=201)
def create(d:Draft,db:DB,user:Me):
    s=save(db,user,d);db.commit();return serialize(db,s)
@router.put("/scripts/{key}")
def update(key:str,d:Draft,db:DB,user:Me):
    s=save(db,user,d,owned(db,Script,user,key));db.commit();return serialize(db,s)
@router.delete("/scripts/{key}")
def remove(key:str,db:DB,user:Me):
    db.delete(owned(db,Script,user,key));db.commit();return {}
@router.get("/scripts/{key}/versions")
def versions(key:str,db:DB,user:Me):
    owned(db,Script,user,key)
    return [v.public() for v in db.scalars(select(Version).where(Version.script_id==key).order_by(Version.created_at.desc()))]
@router.post("/scripts/{key}/versions")
def checkpoint(key:str,db:DB,user:Me,label:str="Saved version"):
    s=owned(db,Script,user,key)
    v=Version(label=label[:100],script_id=key,snapshot=snapshot(s));db.add(v);db.commit();return v.public()
@router.get("/scripts/{key}/sections")
def sections(key:str,db:DB,user:Me):
    owned(db,Script,user,key)
    return {k:[r.public() for r in db.scalars(select(cls).where(cls.script_id==key))] for k,cls in [("sections",Section),("speakers",Speaker)]}
@router.post("/import")
async def upload(file:UploadFile,db:DB,user:Me):
    title,text=await extract(file)
    return create(Draft(title=title,plain_text=text,language="ar" if any("\u0600"<=c<="\u06ff" for c in text) else "en-US"),db,user)
@router.get("/export")
def download(id:str,format:str,db:DB,user:Me):return export(owned(db,Script,user,id),format)
class NewFolder(BaseModel):
    name:str=Field(min_length=1,max_length=80)
    color:str=Field(default="#42d9bd",pattern="^#[a-fA-F0-9]{6}$")
@router.get("/folders")
def folders(db:DB,user:Me):return [f.public() for f in db.scalars(mine(Folder,user))]
@router.get("/tags")
def tags(db:DB,user:Me):return [t.public() for t in db.scalars(mine(Tag,user))]
@router.post("/folders")
def folder(body:NewFolder,db:DB,user:Me):
    f=Folder(**body.model_dump(),user_id=user.id);db.add(f);db.commit();return f.public()
@router.delete("/folders/{key}")
def delete_folder(key:str,db:DB,user:Me):
    db.delete(owned(db,Folder,user,key));db.commit();return {}
@router.get("/presets")
def presets(db:DB,user:Me):return [r.public() for r in db.scalars(mine(Preset,user))]
@router.post("/presets")
def add_preset(name:str,values:dict,db:DB,user:Me):
    p=Preset(name=name[:100],values=values,user_id=user.id);db.add(p);db.commit();return p.public()
@router.delete("/presets/{key}")
def delete_preset(key:str,db:DB,user:Me):
    db.delete(owned(db,Preset,user,key));db.commit();return {}
def config(db,user,cls,body=None):
    item=db.scalar(mine(cls,user))
    if body is not None:
        if not item:item=cls(user_id=user.id);db.add(item)
        item.values=body;db.commit()
    return item.values if item else {}
@router.get("/settings")
def preferences(db:DB,user:Me):return config(db,user,Preferences)
@router.put("/settings")
def change_preferences(body:dict,db:DB,user:Me):return config(db,user,Preferences,body)
@router.get("/speech/settings")
def speech(db:DB,user:Me):return config(db,user,Speech)
@router.put("/speech/settings")
def change_speech(body:dict,db:DB,user:Me):return config(db,user,Speech,body)
@router.get("/sessions")
def sessions(db:DB,user:Me):return [r.public() for r in db.scalars(mine(Reading,user).order_by(Reading.created_at.desc()))]
@router.get("/rehearsals")
def reports(db:DB,user:Me):return [r.public() for r in db.scalars(mine(Report,user).order_by(Report.created_at.desc()))]
