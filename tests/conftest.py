import os
import tempfile

import pytest
from fastapi.testclient import TestClient

storage=tempfile.TemporaryDirectory()
os.environ.update(PF_DATA=storage.name,PF_LOCAL="0",PF_INVITE="temporary-test-invite",PF_HTTPS="0",PF_ORIGIN="http://testserver")
from backend.db import Base, engine
from backend.main import app, limits


@pytest.fixture
def client():
    limits.clear()
    with TestClient(app) as c:
        register(c,"one")
        yield c
    with engine.begin() as conn:
        for t in reversed(Base.metadata.sorted_tables):conn.execute(t.delete())
    engine.dispose()

def register(c,name):
    r=c.post("/api/auth/register",json={"email":name+"@example.org","password":"testing-only-999","invite":os.environ["PF_INVITE"]})
    assert r.status_code==200,r.text
