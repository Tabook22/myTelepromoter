"""Provider wire protocols. Configuration and secrets never come from a generation request."""
import json
import os
from urllib.parse import urlsplit

import httpx
from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException

BASES={
 "OpenAI":"https://api.openai.com/v1",
 "Anthropic":"https://api.anthropic.com/v1",
 "Google Gemini":"https://generativelanguage.googleapis.com/v1beta/openai",
 "Azure OpenAI":"","Azure AI Foundry":"",
 "DeepSeek":"https://api.deepseek.com",
 "Qwen / DashScope":"",
 "Moonshot / Kimi":"https://api.moonshot.ai/v1",
 "OpenRouter":"https://openrouter.ai/api/v1",
 "Groq":"https://api.groq.com/openai/v1",
 "Mistral":"https://api.mistral.ai/v1",
 "Together AI":"https://api.together.ai/v1",
 "Hugging Face":"https://router.huggingface.co/v1",
 "Ollama":"http://localhost:11434",
 "LM Studio":"http://localhost:1234/v1",
 "Custom":""
}
def validate(kind,endpoint):
    if kind not in BASES:raise HTTPException(422,"Unknown provider")
    trusted={v.strip().rstrip("/") for v in os.getenv("PF_TRUSTED_ENDPOINTS","").split(",") if v.strip()}
    if not endpoint or endpoint not in trusted and not (endpoint==BASES[kind] and endpoint.startswith("https://")):
        raise HTTPException(403,"Set this exact base URL in PF_TRUSTED_ENDPOINTS on the backend")
    url=urlsplit(endpoint)
    if url.scheme not in ("http","https") or not url.hostname or url.username or url.password or url.query or url.fragment:
        raise HTTPException(422,"Invalid endpoint")
def vault():
    try:return Fernet(os.environ["PF_KEY"].encode())
    except (KeyError,ValueError):raise HTTPException(503,"Configure PF_KEY on the server before saving a key")
def auth(p):
    validate(p.kind,p.endpoint)
    try:key=vault().decrypt(p.secret.encode()).decode() if p.secret else ""
    except InvalidToken:raise HTTPException(503,"The server cannot decrypt this configuration")
    if p.kind=="Anthropic":return {"x-api-key":key,"anthropic-version":p.values.get("version") or "2023-06-01"}
    if p.kind.startswith("Azure"):return {"api-key":key}
    headers={"Authorization":"Bearer "+key} if key else {}
    if p.kind=="OpenAI" and p.values.get("organization"):headers["OpenAI-Organization"]=p.values["organization"]
    return headers
def status(r):
    if r.is_success:return
    if r.status_code in (401,403):raise HTTPException(400,"Provider rejected the API key or its permissions")
    if r.status_code==429:raise HTTPException(429,"Provider rate or quota limit reached")
    raise HTTPException(502,f"Provider returned HTTP {r.status_code}. Check endpoint, model and parameters.")
def client(p):
    return httpx.AsyncClient(headers=auth(p),timeout=p.values["timeout"],trust_env=False,follow_redirects=False)
async def discover(p):
    ollama=p.kind=="Ollama"
    async with client(p) as http:
        r=await http.get(p.endpoint+("/api/tags" if ollama else "/models"));status(r)
        payload=r.json()
        rows=payload["models"] if ollama else payload if isinstance(payload,list) else payload["data"]
        return [row["name" if ollama else "id"] for row in rows][:5000]
class Chat:
    path="/chat/completions"
    def body(self,p,model,prompt,cap):
        v=p.values
        payload={"model":v.get("deployment") or model,"messages":[{"role":"user","content":prompt}],"stream":v["stream"]}
        field="max_completion_tokens" if p.kind in ("OpenAI","Azure OpenAI","Azure AI Foundry","Groq") else "max_tokens"
        payload[field]=cap
        for k in ("temperature","top_p"):
            if v.get(k) is not None:payload[k]=v[k]
        if p.kind=="Anthropic" and "temperature" in payload:payload.pop("top_p",None)
        if v["stream"] and p.kind in ("OpenAI","Groq","DeepSeek","OpenRouter"):payload["stream_options"]={"include_usage":True}
        return payload
    def read(self,row):
        choice=(row.get("choices") or [{}])[0]
        return (choice.get("message") or choice.get("delta") or {}).get("content") or "",row.get("usage") or {}
class Claude(Chat):
    path="/messages"
    def read(self,row):
        usage=row.get("usage") or row.get("message",{}).get("usage",{})
        return row.get("delta",{}).get("text","")+"".join(x.get("text","") for x in row.get("content",[])),usage
class Ollama(Chat):
    path="/api/chat"
    def body(self,p,model,prompt,cap):
        payload=super().body(p,model,prompt,cap)
        options={"num_predict":payload.pop("max_tokens")}
        for k in ("temperature","top_p"):
            if k in payload:options[k]=payload.pop(k)
        payload["options"]=options
        return payload
    def read(self,row):
        return row.get("message",{}).get("content",""),{"input_tokens":row.get("prompt_eval_count"),"output_tokens":row.get("eval_count")}

async def generate(p,model,prompt,cap):
    adapter={"Anthropic":Claude,"Ollama":Ollama}.get(p.kind,Chat)()
    data=adapter.body(p,model,prompt,cap)
    usage={};parts=[]
    params={"api-version":p.values["version"]} if p.kind.startswith("Azure") and p.values.get("version") else {}
    async with client(p) as http:
        async with http.stream("POST",p.endpoint+adapter.path,json=data,params=params) as r:
            status(r)
            if p.values["stream"]:
                async for line in r.aiter_lines():
                    if not line or line.startswith((":", "event:")):continue
                    raw=line.removeprefix("data:").strip()
                    if raw=="[DONE]":break
                    row=json.loads(raw)
                    if row.get("error"):raise HTTPException(502,"Provider interrupted generation")
                    text,counts=adapter.read(row);parts.append(text);usage.update(counts)
            else:
                text,usage=adapter.read(json.loads(await r.aread()));parts.append(text)
    result="".join(parts).strip()
    if not result:raise HTTPException(502,"Model returned no text. Check output limit and model capabilities.")
    return result,usage.get("input_tokens",usage.get("prompt_tokens")),usage.get("output_tokens",usage.get("completion_tokens"))
