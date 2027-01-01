from conftest import register


def test_scripts(client):
    c=client
    assert len(c.get("/api/scripts").json())==6
    s=c.post("/api/scripts",json={"plain_text":"HOST: Hello world [SMILE]\nمَرْحَبًا عُمان [توقف ٢ث]","tags":["test"]}).json()
    assert s["word_count"]==4
    path="/api/scripts/"+s["id"]
    assert c.put(path,json={**s,"title":"Edited"}).status_code==200
    assert c.put(path,json=s).status_code==409
    assert c.get(path+"/versions").json()[0]["snapshot"]["title"]=="Untitled script"
    assert c.get(path+"/sections").json()["speakers"][0]["name"]=="HOST"
    register(c,"two")
    for p in [path,path+"/versions",path+"/sections","/api/export?id="+s["id"]+"&format=txt"]:
        assert c.get(p).status_code==404
    assert c.delete(path).status_code==404
    assert c.post("/api/scripts",headers={"Origin":"https://invalid.example"},json={}).status_code==403
    c.post("/api/auth/logout")
    assert c.get("/api/scripts").status_code==401

def test_files(client):
    s=client.post("/api/import",files={"file":("report.html","<script>alert(1)</script><p>سلام Oman</p>")}).json()
    assert s["plain_text"]=="سلام Oman"
    for fmt in ["txt","md","pdf","docx"]:
        out=client.get("/api/export",params={"id":s["id"],"format":fmt})
        assert out.status_code==200 and out.content
        assert client.post("/api/import",files={"file":("test."+fmt,out.content)}).status_code==200
    assert client.post("/api/import",files={"file":("bad.pdf",b"no")}).status_code==422
