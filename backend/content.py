import math
import re
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import delete, select

from .db import (
    Folder,
    Script,
    ScriptTag,
    Section,
    Speaker,
    Tag,
    Version,
    mine,
    now,
    owned,
    uid,
)

cue=re.compile(r"\[(?:PAUSE(?:\s+[\d.]+s?)?|BREATH|SMILE|LOOK AT CAMERA|EMPHASIS|CHANGE SLIDE|SHOW IMAGE|QUESTION|ANSWER|توقف(?:\s+[\d.]+ث?)?|تنفس|ابتسم|انظر للكاميرا|تأكيد|غير الشريحة|اعرض الصورة|سؤال|إجابة)\]",re.I)
speaker=re.compile(r"^([\w .'-]{1,35}):(?:\s+|$)")
def count_words(line):
    return sum(any(c.isalnum() for c in part) for part in cue.sub(" ",speaker.sub("",line)).split())

def reanchor(script,lines):
    """Keep a bookmark on its paragraph when earlier paragraphs change."""
    remaining=script.last_reading_position
    if not remaining:return
    for old,line in blocks(script.formatted_content):
        size=count_words(line)
        if remaining<size:
            pf=old.get("attrs",{}).get("pf")
            if not pf:return
            offset=0
            for new,content in lines:
                count=count_words(content)
                if new.get("attrs",{}).get("pf")==pf:
                    script.last_reading_position=offset+max(0,min(remaining,count-1))
                    return
                offset+=count
            return
        remaining-=size
def plain_doc(text):
    return {"type":"doc","content":[{"type":"paragraph","attrs":{"pf":uid()},"content":[{"type":"text","text":t}] if t else []} for t in text.split("\n")]}
def sanitize(node,level=0):
    if level>12 or not isinstance(node,dict):raise ValueError()
    kind=node["type"]
    if kind not in ("doc","paragraph","heading","bulletList","orderedList","listItem","hardBreak","text","blockquote","horizontalRule","codeBlock"):raise ValueError()
    out={"type":kind}
    attrs={}
    for k,v in (node.get("attrs") or {}).items():
        if k in ("pf","dir","textAlign","level","start","gap","lineHeight") and re.fullmatch(r"[a-zA-Z\d.-]{1,60}",str(v)):attrs[k]=v
    if kind in ("paragraph","heading"):attrs.setdefault("pf",uid())
    if attrs:out["attrs"]=attrs
    if kind=="text":
        if not isinstance(node["text"],str):raise ValueError()
        out["text"]=node["text"]
        for mark in node.get("marks",[]):
            if mark["type"] in ("bold","italic","underline","strike","highlight","textStyle","code"):
                safe={k:v for k,v in (mark.get("attrs") or {}).items() if k in ("color","backgroundColor","fontFamily","fontSize","lineHeight") and isinstance(v,str) and re.fullmatch(r"[\w #(),.'%-]{1,64}",v) and "url" not in v.lower()}
                out.setdefault("marks",[]).append({"type":mark["type"],"attrs":safe})
    elif node.get("content"):out["content"]=[sanitize(n,level+1) for n in node["content"]]
    return out
def blocks(node):
    if node["type"] in ("paragraph","heading","codeBlock"):
        yield node,"".join(n.get("text","\n") for n in node.get("content",[]))
    else:
        for n in node.get("content",[]):yield from blocks(n)
class Draft(BaseModel):
    title:str=Field(default="Untitled script",max_length=240)
    formatted_content:dict|None=None
    plain_text:str=Field(default="",max_length=500000)
    language:str=Field(default="en-US",pattern=r"^[\w-]{2,24}$")
    direction:Literal["auto","ltr","rtl"]="auto"
    target:int=Field(default=0,ge=0,le=86400)
    folder_id:str|None=None
    tags:list[str]=Field(default_factory=list,max_length=40)
    is_favourite:bool=False
    revision:int|None=None
def snapshot(s):return {k:getattr(s,k) for k in ("title","formatted_content","plain_text","language","direction","target")}
def save(db,user,d,s=None,label="Autosave"):
    if d.folder_id:owned(db,Folder,user,d.folder_id)
    try:
        doc=sanitize(d.formatted_content or plain_doc(d.plain_text))
        if doc["type"]!="doc":raise ValueError()
        lines=list(blocks(doc))
        text="\n".join(t for n,t in lines)
    except (AttributeError,KeyError,TypeError,ValueError):raise HTTPException(422,"Invalid rich text")
    if len(text)>500000:raise HTTPException(413,"Script is too long")
    if not s:
        s=Script(user_id=user.id,id=uid(),original_content=text);db.add(s)
    else:
        if d.revision!=s.revision:raise HTTPException(409,"Another editor saved a newer revision. Save a copy to keep your changes.")
        reanchor(s,lines)
        if doc!=s.formatted_content or d.title!=s.title:
            db.add(Version(script_id=s.id,snapshot=snapshot(s),label=label))
        for child in [Section,Speaker,ScriptTag]:db.execute(delete(child).where(child.script_id==s.id))
    for key in ["language","direction","folder_id","target","is_favourite"]:setattr(s,key,getattr(d,key))
    s.title=d.title.strip() or "Untitled script";s.plain_text=text;s.formatted_content=doc;s.updated_at=now()
    nwords=0;names=set()
    for node,line in lines:
        name=speaker.match(line)
        if name and name[1] not in names:
            db.add(Speaker(script_id=s.id,name=name[1],color=["#2dd4bf","#c4b5fd","#fb923c","#7dd3fc"][len(names)%4]));names.add(name[1])
        if node["type"]=="heading" or line.startswith(("[QUESTION]","[سؤال]","# ")):
            db.add(Section(script_id=s.id,name=line[:120],position=nwords,block=node.get("attrs",{}).get("pf")))
        nwords+=count_words(line)
    s.last_reading_position=min(s.last_reading_position or 0,max(0,nwords-1))
    s.word_count=nwords;s.estimated_duration=math.ceil(nwords*60/140)
    db.flush()
    for name in sorted(set(t.strip()[:60] for t in d.tags if t.strip())):
        tag=db.scalar(mine(Tag,user).where(Tag.name==name))
        if not tag:
            tag=Tag(name=name,user_id=user.id);db.add(tag);db.flush()
        db.add(ScriptTag(tag_id=tag.id,script_id=s.id))
    db.flush()
    return s
def serialize(db,s):
    return {**s.public(),"tags":list(db.scalars(select(Tag.name).join(ScriptTag).where(ScriptTag.script_id==s.id)))}
