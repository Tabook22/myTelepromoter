import pytest
from starlette.websockets import WebSocketDisconnect


def test_handshake(client):
    c=client.post("/api/remote").json()
    def connect(role):return client.websocket_connect("/ws/"+role,headers={"Origin":"http://testserver"})
    def hello(role):return {"id":c["id"],"token":c[role]}
    with connect("teleprompter") as op:
        op.send_json(hello("operator"));assert op.receive_json()["ready"]
        with connect("remote") as bad:
            bad.send_json(hello("presenter"))
            with pytest.raises(WebSocketDisconnect):bad.receive_json()
        with connect("presenter") as viewer,connect("remote") as remote:
            viewer.send_json(hello("presenter"))
            remote.send_json(hello("remote"))
            assert remote.receive_json()==(msg:=op.receive_json())
            op.send_json({"approve":msg["code"]});assert remote.receive_json()["approved"]
            assert op.receive_json()["paired"]
            op.send_json({"script":"private"})
            op.send_json({"position":8,"wpm":140,"cfg":{"private":1}})
            assert viewer.receive_json()["script"]=="private"
            assert viewer.receive_json()["position"]==8
            frame=remote.receive_json()
            assert "cfg" not in frame and "script" not in frame and frame["position"]==8
            remote.send_json({"command":"next"});assert op.receive_json()["command"]=="next"
            remote.close();assert op.receive_json()=={"paired":False}
            assert client.delete("/api/remote/"+c["id"]).status_code==200
            with pytest.raises(WebSocketDisconnect):viewer.receive_json()
