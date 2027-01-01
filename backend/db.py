import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated

from dotenv import load_dotenv
from fastapi import Depends, HTTPException
from sqlalchemy import (
    JSON,
    Boolean,
    Float,
    ForeignKey,
    UniqueConstraint,
    create_engine,
    event,
    select,
)
from sqlalchemy import Column as C
from sqlalchemy import Integer as I
from sqlalchemy import String as S
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

load_dotenv()
data_dir = Path(os.getenv("PF_DATA","data")).resolve()
data_dir.mkdir(exist_ok=True,parents=True)
engine = create_engine(f"sqlite:///{data_dir.as_posix()}/studio.db",connect_args={"check_same_thread":False,"timeout":15},hide_parameters=True)
@event.listens_for(engine,"connect")
def configure(conn,_):
    conn.execute("PRAGMA foreign_keys=ON")
    conn.execute("PRAGMA journal_mode=WAL")

Sessions=sessionmaker(engine,expire_on_commit=False)
def session():
    with Sessions() as db:
        yield db
DB = Annotated[Session,Depends(session)]
def now(): return datetime.now(timezone.utc).isoformat()
def uid(): return uuid.uuid4().hex
class Base(DeclarativeBase):
    id=C(S,primary_key=True,default=uid)
    def public(self):
        return {c.name:getattr(self,c.name) for c in self.__table__.columns if c.name not in {"secret","password","user_id","token"}}
class Owned(Base):
    __abstract__=True
    user_id=C(S,ForeignKey("users.id",ondelete="CASCADE"),nullable=False,index=True)
class User(Base):
    __tablename__="users"
    name=C(S,nullable=False)
    email=C(S,unique=True,nullable=False)
    password=C(S,nullable=False)
class Login(Owned):
    __tablename__="logins"
    expires=C(Float)
class Folder(Owned):
    __tablename__="folders"
    name=C(S)
    color=C(S)
    __table_args__=(UniqueConstraint("user_id","name"),)
class Tag(Owned):
    __tablename__="tags"
    name=C(S)
    __table_args__=(UniqueConstraint("user_id","name"),)
class Script(Owned):
    __tablename__="scripts"
    title=C(S,nullable=False)
    original_content=C(S,nullable=False)
    formatted_content=C(JSON)
    plain_text=C(S)
    language=C(S,default="en-US")
    direction=C(S,default="auto")
    word_count=C(I)
    estimated_duration=C(I)
    target=C(I,default=0)
    folder_id=C(S,ForeignKey("folders.id",ondelete="SET NULL"))
    is_favourite=C(Boolean,default=False)
    last_reading_position=C(I,default=0)
    last_read=C(S)
    created_at=C(S,default=now)
    updated_at=C(S,default=now)
    revision=C(I,default=1)
    __mapper_args__={"version_id_col":revision}
class ScriptChild(Base):
    __abstract__=True
    script_id=C(S,ForeignKey("scripts.id",ondelete="CASCADE"),nullable=False,index=True)
class Version(ScriptChild):
    __tablename__="script_versions"
    snapshot=C(JSON)
    created_at=C(S,default=now)
    label=C(S)
class ScriptTag(ScriptChild):
    __tablename__="script_tags"
    tag_id=C(S,ForeignKey("tags.id",ondelete="CASCADE"),nullable=False)
class Section(ScriptChild):
    __tablename__="script_sections"
    name=C(S)
    position=C(I)
    block=C(S)
class Speaker(ScriptChild):
    __tablename__="speakers"
    name=C(S)
    color=C(S)
class Config(Owned):
    __abstract__=True
    values=C(JSON,default=dict)
class Preset(Config):
    __tablename__="teleprompter_presets"
    name=C(S)
class Preferences(Config):
    __tablename__="user_preferences"
    __table_args__=(UniqueConstraint("user_id"),)
class Speech(Config):
    __tablename__="speech_settings"
    __table_args__=(UniqueConstraint("user_id"),)
class Provider(Config):
    __tablename__="ai_providers"
    kind=C(S)
    name=C(S)
    endpoint=C(S)
    secret=C(S)
    enabled=C(Boolean)
class Model(Base):
    __tablename__="ai_models"
    provider_id=C(S,ForeignKey("ai_providers.id",ondelete="CASCADE"),index=True)
    name=C(S)
    input_price=C(Float)
    output_price=C(Float)
    profile=C(S)
    capabilities=C(JSON)
class Profile(Owned):
    __tablename__="ai_task_profiles"
    task=C(S)
    model_id=C(S,ForeignKey("ai_models.id",ondelete="CASCADE"))
    __table_args__=(UniqueConstraint("user_id","task"),)
class Usage(Owned):
    __tablename__="ai_usage_logs"
    provider=C(S)
    model=C(S)
    task=C(S)
    input=C(I)
    output=C(I)
    cost=C(Float)
    estimated=C(Boolean)
    created_at=C(S,default=now,index=True)
class Reading(Owned):
    __tablename__="reading_sessions"
    script_id=C(S,ForeignKey("scripts.id",ondelete="SET NULL"))
    elapsed=C(Float)
    position=C(I)
    wpm=C(Float)
    mode=C(S)
    created_at=C(S,default=now)
class Report(Owned):
    __tablename__="rehearsal_reports"
    session_id=C(S,ForeignKey("reading_sessions.id",ondelete="CASCADE"))
    metrics=C(JSON)
    created_at=C(S,default=now)
class Remote(Owned):
    __tablename__="remote_sessions"
    token=C(S)
    expires=C(Float)
    revoked=C(Boolean,default=False)

def mine(cls,user): return select(cls).where(cls.user_id==user.id)
def owned(db,cls,user,key):
    obj=db.scalar(mine(cls,user).where(cls.id==key))
    if obj is None: raise HTTPException(404,"Item not found")
    return obj
