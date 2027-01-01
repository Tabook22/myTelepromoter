"""Run as python -m backend.manage from the repository root."""
import argparse
import os
import secrets
import sqlite3
from pathlib import Path

from cryptography.fernet import Fernet
from dotenv import load_dotenv


def check(db):
    if db.execute("pragma integrity_check").fetchone()!=("ok",):raise ValueError("SQLite integrity check failed")
    if db.execute("pragma foreign_key_check").fetchone():raise ValueError("Foreign keys are inconsistent")
    for table in ("users","scripts","alembic_version"):
        if not db.execute("select 1 from sqlite_master where type='table' and name=?",(table,)).fetchone():raise ValueError("Not a PromptFlow database")

def copy(source:Path,destination:Path):
    if not source.is_file():raise FileNotFoundError(source)
    with destination.open("xb"):pass
    os.chmod(destination,0o600)
    src=sqlite3.connect(source.as_uri()+"?mode=ro",uri=True)
    dst=sqlite3.connect(destination)
    try:
        check(src)
        src.backup(dst)
        check(dst)
        dst.execute("pragma journal_mode=delete")
    finally:dst.close();src.close()

def restore(source:Path,destination:Path):
    if any(Path(str(destination)+suffix).exists() for suffix in ("-shm","-wal")):raise ValueError("Stop the server cleanly and checkpoint SQLite first")
    if destination.exists():copy(destination,destination.with_suffix(".previous-"+secrets.token_hex(4)+".db"))
    temp=destination.with_suffix(".restore-"+secrets.token_hex(4)+".db")
    copy(source,temp)
    with sqlite3.connect(temp) as db:
        db.execute("delete from logins");db.execute("update remote_sessions set revoked=1")
    db.close()
    temp.replace(destination)

def init_env():
    env=Path(".env")
    with env.open("x",encoding="utf-8") as output:
        os.chmod(env,0o600)
        output.write(Path(".env.example").read_text().replace("PF_KEY=","PF_KEY="+Fernet.generate_key().decode()).replace("PF_INVITE=","PF_INVITE="+secrets.token_urlsafe(24)))
    print("Created .env. Keep the key safe. Registration uses the private PF_INVITE value.")

if __name__=="__main__":
    load_dotenv()
    cli=argparse.ArgumentParser()
    cli.add_argument("action",choices=["backup","restore","init"])
    cli.add_argument("file",nargs="?")
    cli.add_argument("--stopped",action="store_true")
    args=cli.parse_args()
    if args.action=="init":init_env()
    else:
        if not args.file:cli.error("Choose a backup path")
        data=Path(os.getenv("PF_DATA","data")).resolve()
        data.mkdir(parents=True,exist_ok=True)
        target=data/"studio.db"
        backup=Path(args.file).resolve()
        if args.action=="backup":copy(target,backup)
        elif args.stopped:restore(backup,target)
        else:cli.error("Stop the server and specify --stopped to restore")
