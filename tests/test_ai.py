import httpx
import pytest
from cryptography.fernet import Fernet

from backend import providers as wire
from backend.db import Provider, Sessions


def test_key_and_isolation(client,monkeypatch):
    monkeypatch.setenv("PF_KEY",Fernet.generate_key().decode())
    config={"name":"Test","kind":"OpenAI","endpoint":wire.BASES["OpenAI"],"key":"not-a-valid-key","model":"example"}
    result=client.post("/api/ai/providers",json=config)
    assert result.status_code==200,result.text
    assert config["key"] not in result.text
    with Sessions() as db:assert config["key"] not in db.get(Provider,result.json()["id"]).secret
    def handle(req):
        assert req.headers["Authorization"]=="Bearer "+config["key"]
        return httpx.Response(401,json={"detail":config["key"]})
    monkeypatch.setattr(wire,"client",lambda p:httpx.AsyncClient(transport=httpx.MockTransport(handle),headers=wire.auth(p)))
    r=client.post("/api/ai/test-connection",json={"id":result.json()["id"]})
    assert r.status_code==400 and config["key"] not in r.text
    assert client.post("/api/ai/providers",json={**config,"endpoint":"http://localhost:9999"}).status_code==403
@pytest.mark.parametrize("kind",["Ollama","Anthropic","OpenAI","Google Gemini","Azure OpenAI","Groq"])
def test_protocol(client,monkeypatch,kind):
    url=wire.BASES[kind] or "https://test.invalid/openai/v1"
    monkeypatch.setenv("PF_TRUSTED_ENDPOINTS",url)
    data=client.post("/api/ai/providers",json={"name":"Example","kind":kind,"endpoint":url,"model":"fixture","input_price":2,"output_price":4}).json()
    def fixture(req):
        assert req.url.path.endswith({"Ollama":"/api/chat","Anthropic":"/messages"}.get(kind,"/chat/completions"))
        if kind=="Anthropic":return httpx.Response(200,json={"content":[{"text":"result"}],"usage":{"input_tokens":4,"output_tokens":3}})
        if kind=="Ollama":return httpx.Response(200,json={"message":{"content":"result"},"eval_count":3,"prompt_eval_count":4})
        return httpx.Response(200,json={"choices":[{"message":{"content":"result"}}],"usage":{"prompt_tokens":4,"completion_tokens":3}})
    monkeypatch.setattr(wire,"client",lambda p:httpx.AsyncClient(transport=httpx.MockTransport(fixture)))
    r=client.post("/api/ai/generate",json={"id":data["id"],"text":"test"}).json()
    assert r["text"]=="result" and r["usage"]["cost"]==.00002
