import ssl
import time

from fastapi.testclient import TestClient

from backend import auth
from backend.main import app
from backend.phone import certificate


def test_phone_link_is_local_and_works_once(client,monkeypatch):
    monkeypatch.setattr(auth,"local",True);monkeypatch.setattr(auth,"phone_url","https://192.168.1.5:8443")
    monkeypatch.delenv("PF_ORIGIN")
    assert client.post("/api/auth/phone").status_code==403 # signed in, but not on this computer
    with TestClient(app,base_url="http://localhost",client=("127.0.0.1",5)) as pc,TestClient(app,base_url="https://192.168.1.5:8443",client=("192.168.1.9",5)) as phone:
        assert phone.get("/api/auth").status_code==401
        assert phone.post("/api/auth/phone").status_code==401
        code=pc.post("/api/auth/phone").json()["url"].split("#pair/")[1]
        assert phone.post("/api/auth/pair",json={"code":"wrong"}).status_code==403
        r=phone.post("/api/auth/pair",json={"code":code})
        assert r.status_code==200 and all(v in r.headers["set-cookie"] for v in ("Secure","HttpOnly"))
        assert phone.get("/api/auth").json()==pc.get("/api/auth").json()
        assert phone.post("/api/auth/phone").status_code==403
        assert phone.post("/api/auth/pair",json={"code":code}).status_code==403
        late=pc.post("/api/auth/phone").json()["url"].split("#pair/")[1]
        with monkeypatch.context() as m:
            now=time.time();m.setattr(auth.time,"time",lambda:now+601)
            assert phone.post("/api/auth/pair",json={"code":late}).status_code==403
        assert pc.post("/api/auth/phone/disconnect").status_code==200
        assert phone.get("/api/auth").status_code==401

def test_certificate_is_reused_until_the_address_changes(tmp_path):
    cert,key=certificate(tmp_path,"192.168.1.5");first=cert.read_bytes()
    ssl.create_default_context(ssl.Purpose.CLIENT_AUTH).load_cert_chain(cert,key)
    assert certificate(tmp_path,"192.168.1.5")[0].read_bytes()==first
    assert certificate(tmp_path,"192.168.1.6")[0].read_bytes()!=first
