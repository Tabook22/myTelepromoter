import hashlib
import os
import secrets
import time
from typing import Annotated

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import delete, select

from .db import DB, Login, User
from .samples import seed

router=APIRouter(prefix="/api/auth")
ph=PasswordHasher()
local=os.getenv("PF_LOCAL")=="1"
phone_url="" # Set by backend.phone
phone_codes={}
def digest(value):return hashlib.sha256(value.encode()).hexdigest()
def valid_origin(request):
    origin=request.headers.get("origin")
    return origin==os.getenv("PF_ORIGIN",f'{("https" if request.url.scheme in ("https","wss") else "http")}://{request.headers.get("host")}')
def on_this_computer(request):return local and request.client.host in ("127.0.0.1","::1") and request.url.hostname in ("localhost","127.0.0.1","::1")
def authenticate(request,db):
    if on_this_computer(request):
        user=db.scalar(select(User).where(User.email=="@local"))
        if not user:
            user=User(email="@local",name="Studio User",password="disabled")
            db.add(user);db.flush();seed(db,user);db.commit()
        return user
    login=db.get(Login,digest(request.cookies.get("pf_session","")))
    if login and login.expires>time.time():return db.get(User,login.user_id)
    raise HTTPException(401,"Sign in to your studio")
def current(request:Request,db:DB):return authenticate(request,db)
Me=Annotated[User,Depends(current)]
@router.get("")
def account(user:Me):return user.public()

class Credentials(BaseModel):
    name:str=Field(default="Presenter",min_length=1,max_length=80)
    email:str=Field(pattern=r"^[^@\s]+@[^@\s]+$",max_length=240)
    password:str=Field(min_length=10,max_length=256)
    invite:str=Field(default="",max_length=256)
class Pair(BaseModel):
    code:str=Field(max_length=100)
def sign_in(db,request,response,user):
    token=secrets.token_urlsafe(32)
    db.execute(delete(Login).where(Login.expires<time.time()))
    db.add(Login(id=digest(token),user_id=user.id,expires=time.time()+604800));db.commit()
    response.set_cookie("pf_session",token,httponly=True,secure=os.getenv("PF_HTTPS")=="1" or request.url.scheme=="https",samesite="strict",max_age=604800)
    return user.public()
@router.post("/phone")
def phone_link(user:Me,request:Request):
    """A one-time link that signs a phone in to this computer's workspace. Only this computer can ask for it."""
    if not on_this_computer(request):raise HTTPException(403,"Open this on the computer running the studio")
    if not phone_url:return {"url":None}
    code=secrets.token_urlsafe(32);phone_codes.clear();phone_codes[digest(code)]=(user.id,time.time()+600)
    return {"url":f"{phone_url}/#pair/{code}"}
@router.post("/phone/disconnect")
def phone_disconnect(user:Me,request:Request,db:DB):
    if not on_this_computer(request):raise HTTPException(403,"Open this on the computer running the studio")
    phone_codes.clear();db.execute(delete(Login).where(Login.user_id==user.id));db.commit();return {}
@router.post("/pair")
def pair(body:Pair,db:DB,request:Request,response:Response):
    user_id,expires=phone_codes.pop(digest(body.code),(None,0))
    user=db.get(User,user_id) if user_id and expires>time.time() else None
    if not user:raise HTTPException(403,"This code was already used or has expired. Show a new one on your computer.")
    return sign_in(db,request,response,user)
@router.post("/{action}")
def login(action:str,db:DB,request:Request,response:Response,body:Credentials|None=None):
    if action=="logout":
        db.execute(delete(Login).where(Login.id==digest(request.cookies.get("pf_session",""))))
        db.commit();response.delete_cookie("pf_session");return {}
    if not body or action not in ("register","login"): raise HTTPException(400,"Check credentials")
    email=body.email.lower()
    user=db.scalar(select(User).where(User.email==email))
    if action=="register":
        code=os.getenv("PF_INVITE","")
        if not code or not secrets.compare_digest(code.encode(),body.invite.encode()): raise HTTPException(403,"Registration needs a valid server invitation")
        if user:raise HTTPException(409,"Account already registered")
        user=User(name=body.name,email=email,password=ph.hash(body.password))
        db.add(user);db.flush();seed(db,user)
    else:
        try:
            if not user or not ph.verify(user.password,body.password):raise VerificationError()
        except VerificationError:raise HTTPException(401,"Invalid email or password")
    return sign_in(db,request,response,user)
