import sqlite3

from backend.db import data_dir
from backend.manage import copy, restore


def test_backup_restore(client,tmp_path):
    backup=tmp_path/"test.db";live=tmp_path/"restored.db"
    copy(data_dir/"studio.db",backup)
    restore(backup,live)
    with sqlite3.connect(live) as db:
        assert db.execute("select count(*) from scripts").fetchone()[0]==6
        assert not db.execute("select * from logins").fetchall()
