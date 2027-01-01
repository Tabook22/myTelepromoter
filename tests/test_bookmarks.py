def test_block_bookmark(client):
    s=client.post("/api/scripts",json={"plain_text":"One two\nThree four"}).json()
    client.post("/api/sessions",json={"script_id":s["id"],"position":3,"elapsed":2,"wpm":90,"mode":"manual"})
    path="/api/scripts/"+s["id"]
    new=client.get(path).json()
    new["formatted_content"]["content"].insert(0,{"type":"paragraph","content":[{"type":"text","text":"Before"}]})
    assert client.put(path,json=new).json()["last_reading_position"]==4
