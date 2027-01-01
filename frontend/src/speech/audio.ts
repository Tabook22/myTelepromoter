import {Data} from '../shared'
export const Recognition=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition
export const recommended={engine:'browser',deviceId:'',language:'',noiseSuppression:true,echoCancellation:true,fuzzy:true,threshold:.017,timeout:320}
export const wsURL=(path:string)=>(location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws/'+path
type Events={audio:(level:number,active:boolean)=>void,transcript:(text:string,final:boolean)=>void,failed:(reason:string)=>void}
export async function capture(settings:Data,event:Events,signal:AbortSignal,calibrate=false){
 const cfg={...recommended,...settings}
 if(!navigator.mediaDevices?.getUserMedia)throw Error('Microphone requires HTTPS or localhost')
 if(!calibrate&&cfg.engine==='browser'&&!Recognition)throw Error('Browser recognition unavailable. Choose local or cloud transcription.')
 const context=new AudioContext({sampleRate:16000})
 let recorder:any,ws:WebSocket|undefined,stream:MediaStream|undefined,source:MediaStreamAudioSourceNode|undefined,node:AudioWorkletNode|undefined
 let ended=false
 function close(){if(ended)return;ended=true;node?.disconnect();source?.disconnect();stream?.getTracks().forEach(t=>t.stop());recorder?.abort();ws?.close();context.close().catch(()=>{})}
 const fail=(msg:string)=>{if(!ended){close();event.failed(msg)}}
 signal.addEventListener('abort',close,{once:true})
 try{
 await context.resume()
 // While filming, listen to the camera's own microphone track. Some phones mute one of two separate captures.
 stream=settings.track?new MediaStream([settings.track.clone()]):await navigator.mediaDevices.getUserMedia({audio:{deviceId:cfg.deviceId?{exact:cfg.deviceId}:undefined,noiseSuppression:cfg.noiseSuppression,echoCancellation:cfg.echoCancellation,channelCount:1}})
 if(signal.aborted){stream.getTracks().forEach(t=>t.stop());return}
 const track=stream.getAudioTracks()[0]
 track.onended=()=>fail('Microphone disconnected')
 source=context.createMediaStreamSource(stream)
 if(!context.audioWorklet)throw Error('This browser needs AudioWorklet support')
 await context.audioWorklet.addModule('/pcm.js')
 if(ended)return
 node=new AudioWorkletNode(context,'pcm')
 let last=-Infinity,active=false,ready=false,inflight=0
 let buffers:Float32Array[]=[]
 const flush=()=>{
 if(!ready||!ws||ws.readyState!==1||buffers.length<4)return
 if(inflight>=4){fail('Transcription is falling behind. Try a smaller model.');return}
 const samples=new Int16Array(buffers.length*1024)
 buffers.forEach((chunk,j)=>{for(let i=0;i<chunk.length;i++)samples[j*1024+i]=Math.max(-1,Math.min(1,chunk[i]))*32767})
 ws.send(samples.buffer);inflight++;buffers=[]
 }
 node.port.onmessage=e=>{
 if(ended)return
 const chunk:Float32Array=e.data
 const level=Math.sqrt(chunk.reduce((a,v)=>a+v*v,0)/chunk.length)
 const now=performance.now()
 if(level>=cfg.threshold)last=now
 const talking=now-last<=cfg.timeout
 event.audio(level,talking)
 if(ws&&ready){
 buffers.push(chunk)
 if(talking&&buffers.length>=23){flush()}
 else if(!talking){if(active)flush();buffers=buffers.slice(-3)}
 }
 active=talking
 }
 source.connect(node);node.connect(context.destination)
 if(calibrate)return
 const language=cfg.language==='mul'?'':cfg.language
 if(cfg.engine==='browser'){
 recorder=new Recognition();recorder.continuous=true;recorder.interimResults=true
 if(language)recorder.lang=language
 recorder.onresult=(e:any)=>{if(!ended)for(let i=e.resultIndex;i<e.results.length;i++)event.transcript(e.results[i][0].transcript,e.results[i].isFinal)}
 recorder.onerror=(e:any)=>{if(e.error!=='no-speech')fail('Speech recognition · '+e.error)}
 const start=()=>{if(!ended)try{recorder.start(track)}catch{fail('Speech recognition unavailable')}}
 recorder.onend=()=>{if(!ended)setTimeout(start,350)}
 start()
 }else{
 ws=new WebSocket(wsURL('speech'))
 ws.onopen=()=>ws!.send(JSON.stringify({engine:cfg.engine,language,consent:settings.consent}))
 ws.onmessage=e=>{if(ended)return;const data=JSON.parse(e.data);if(data.ready)ready=true;else{inflight--;event.transcript(data.text,true)}}
 ws.onclose=()=>fail('Transcription service disconnected')
 ws.onerror=()=>fail('Transcription service unavailable')
 }
 }catch(e){close();if(!signal.aborted)throw e}
}
