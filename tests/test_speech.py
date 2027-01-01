import os
import time
import wave
import pytest
from starlette.websockets import WebSocketDisconnect

def test_speech_requires_auth_and_provider_consent(client):
    with client.websocket_connect("/ws/speech",headers={"Origin":"http://testserver"}) as ws:
        ws.send_json({"engine":"cloud","consent":False})
        with pytest.raises(WebSocketDisconnect):ws.receive_json()
    client.post("/api/auth/logout")
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/ws/speech",headers={"Origin":"http://testserver"}):pass

@pytest.mark.skipif(not os.getenv("PF_TEST_WAV"),reason="Set PF_TEST_WAV for an offline English Whisper smoke test")
def test_local_model(client):
    with wave.open(os.environ["PF_TEST_WAV"]) as f:
        assert (f.getframerate(),f.getnchannels(),f.getsampwidth())==(16000,1,2)
        clip=f.readframes(f.getnframes())
    with client.websocket_connect("/ws/speech",headers={"Origin":"http://testserver"}) as ws:
        ws.send_json({"engine":"local","language":"en-US"})
        assert ws.receive_json()["ready"]
        for _ in range(2):
            t=time.perf_counter()
            ws.send_bytes(clip)
            text=ws.receive_json()["text"]
            print(f"WebSocket + recognition took {time.perf_counter()-t:.3f}s")
            assert "welcome to the studio" in text.lower()
