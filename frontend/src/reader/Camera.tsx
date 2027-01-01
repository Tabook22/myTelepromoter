import {memo,useEffect,useRef,useState} from 'react'
import {X,Download,Share2,Trash2,RotateCcw,SwitchCamera,VideoOff} from 'lucide-react'
import {Button,Field,Modal,Options,Toggle,clock,notify,t} from '../shared'
import {constraints,fileName,pickType,sizes,Shot,Take} from './recording'

export type Status='idle'|'recording'|'paused'
function explain(e:unknown){
 const name=(e as Error)?.name
 if(name==='NotAllowedError')return t('Camera access is blocked. Allow the camera and microphone for this site in the browser, then try again.','الوصول إلى الكاميرا محظور. اسمح بالكاميرا والميكروفون لهذا الموقع ثم أعد المحاولة.')
 if(name==='NotReadableError')return t('The camera or microphone is being used by another app. Close it, then try again.','الكاميرا أو الميكروفون مستخدم في تطبيق آخر. أغلقه ثم أعد المحاولة.')
 if(name==='NotFoundError')return t('No camera found. Connect one, then try again.','لا توجد كاميرا. وصّل واحدة ثم أعد المحاولة.')
 return (e as Error)?.message||String(e)
}
async function open(shot:Shot){
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error(t('Recording needs a current browser on HTTPS or localhost.','يتطلب التسجيل متصفحًا حديثًا عبر HTTPS أو localhost.'))
 const ask=(s:Shot,exact=true)=>navigator.mediaDevices.getUserMedia(constraints(s,exact))
 let s=shot,exact=true
 for(;;)try{return {stream:await ask(s,exact),silent:shot.sound&&!s.sound}}catch(e){
 const name=(e as Error).name
 // A remembered device may be unplugged, and a computer may have a camera but no microphone
 if(exact&&(shot.camera||shot.mic)&&['OverconstrainedError','NotFoundError'].includes(name))exact=false
 else if(s.sound&&name==='NotFoundError')s={...s,sound:false}
 else throw e
 }
}
// Records the camera stream itself. The script is page content on top of the preview, so it never reaches the file.
export function useCamera(active:boolean,shot:Shot,title:string,onTake:()=>void){
 const [stream,S]=useState<MediaStream|null>(null),[error,E]=useState(''),[silent,Q]=useState(false),[devices,D]=useState<MediaDeviceInfo[]>([]),[attempt,A]=useState(0)
 const [status,T]=useState<Status>('idle'),[seconds,C]=useState(0),[takes,K]=useState<Take[]>([])
 const live=useRef<MediaStream|null>(null),recorder=useRef<MediaRecorder|null>(null),time=useRef({total:0,since:0}),latest=useRef({title,onTake}),all=useRef<Take[]>([])
 latest.current={title,onTake};all.current=takes
 const spent=()=>(time.current.total+(time.current.since?performance.now()-time.current.since:0))/1000
 function stop(){if(recorder.current&&recorder.current.state!=='inactive')recorder.current.stop()}
 useEffect(()=>{
 if(!active)return
 let off=false,mine:MediaStream|undefined
 E('');Q(false)
 open(shot).then(async r=>{
 mine=r.stream
 if(off){mine.getTracks().forEach(x=>x.stop());return}
 live.current=mine;S(mine);Q(r.silent)
 mine.getTracks().forEach(track=>{track.onended=()=>{stop();E(track.kind==='video'?t('Camera disconnected','انقطع اتصال الكاميرا'):t('Microphone disconnected','انقطع اتصال الميكروفون'))}})
 D(await navigator.mediaDevices.enumerateDevices())
 }).catch(e=>{if(!off)E(explain(e))})
 return()=>{off=true;stop();mine?.getTracks().forEach(x=>{x.onended=null;x.stop()});live.current=null;S(null)}
 },[active,shot.camera,shot.facing,shot.mic,shot.sound,shot.quality,attempt])
 useEffect(()=>{if(status!=='recording')return;const id=setInterval(()=>C(spent()),250);return()=>clearInterval(id)},[status])
 useEffect(()=>()=>all.current.forEach(x=>URL.revokeObjectURL(x.url)),[])
 const unsaved=takes.some(x=>!x.saved)
 useEffect(()=>{if(status==='idle'&&!unsaved)return
 const warn=(e:BeforeUnloadEvent)=>e.preventDefault()
 window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[status,unsaved])
 function start(from:number){
 const source=live.current
 if(!source){notify(t('The camera is not ready','الكاميرا غير جاهزة'));return false}
 try{
 const {width=0,height=0}=source.getVideoTracks()[0].getSettings()
 const long=Math.max(width,height),mimeType=pickType(long,type=>MediaRecorder.isTypeSupported(type))
 const bits=Object.values(sizes).find(x=>long<=x[0])?.[2]||sizes['2160'][2]
 const r=new MediaRecorder(source,{...(mimeType?{mimeType}:{}),videoBitsPerSecond:bits,audioBitsPerSecond:160000}),chunks:Blob[]=[]
 r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
 r.onerror=()=>notify(t('Recording was interrupted. Everything captured so far is kept.','انقطع التسجيل. تم الاحتفاظ بما سُجّل.'))
 r.onstop=()=>{
 const length=spent();time.current={total:0,since:0};recorder.current=null;T('idle');C(0)
 const blob=new Blob(chunks,{type:(r.mimeType||mimeType||'video/webm').split(';')[0]})
 if(!blob.size){notify(t('Nothing was recorded','لم يُسجّل شيء'));return}
 K(old=>[{id:crypto.randomUUID(),url:URL.createObjectURL(blob),blob,seconds:length,name:fileName(latest.current.title,blob.type),saved:false,from},...old])
 latest.current.onTake()
 }
 r.start(1000);recorder.current=r;time.current={total:0,since:performance.now()};C(0);T('recording');return true
 }catch(e){notify(e);return false}
 }
 function pause(){
 const r=recorder.current;if(!r)return
 if(r.state==='recording'){r.pause();time.current={total:spent()*1000,since:0};T('paused')}
 else if(r.state==='paused'){r.resume();time.current.since=performance.now();T('recording')}
 }
 const mark=(id:string)=>K(old=>old.map(x=>x.id===id?{...x,saved:true}:x))
 const remove=(take:Take)=>{URL.revokeObjectURL(take.url);K(old=>old.filter(x=>x.id!==take.id))}
 return {stream,error,silent,devices,status,seconds,takes,unsaved,start,stop,pause,mark,remove,retry:()=>A(n=>n+1),track:()=>live.current?.getAudioTracks().find(x=>x.readyState==='live')}
}
export type Camera=ReturnType<typeof useCamera>

export const Preview=memo(function Preview({stream,error,selfie,fill,retry}:{stream:MediaStream|null,error:string,selfie:boolean,fill:boolean,retry:()=>void}){
 const ref=useRef<HTMLVideoElement>(null)
 useEffect(()=>{if(ref.current)ref.current.srcObject=stream},[stream])
 return <div className="camera"><video ref={ref} muted playsInline autoPlay aria-label={t('Camera preview','معاينة الكاميرا')} style={{objectFit:fill?'cover':'contain',transform:selfie?'scaleX(-1)':undefined}}/>
 {error?<div className="cameraNote" role="alert"><VideoOff/><p>{error}</p><Button onClick={retry}>{t('Try again','إعادة المحاولة')}</Button></div>:!stream&&<div className="cameraNote"><p>{t('Starting camera…','جارٍ تشغيل الكاميرا…')}</p></div>}</div>
},(a,b)=>a.stream===b.stream&&a.error===b.error&&a.selfie===b.selfie&&a.fill===b.fill)

const Level=memo(function Level({stream}:{stream:MediaStream|null}){
 const [level,L]=useState(0)
 useEffect(()=>{
 if(!stream?.getAudioTracks().length)return
 const ctx=new AudioContext(),meter=ctx.createAnalyser(),data=new Float32Array(1024)
 meter.fftSize=1024;ctx.createMediaStreamSource(stream).connect(meter);ctx.resume().catch(()=>{})
 const id=setInterval(()=>{meter.getFloatTimeDomainData(data);L(Math.sqrt(data.reduce((a,v)=>a+v*v,0)/data.length))},100)
 return()=>{clearInterval(id);ctx.close().catch(()=>{})}
 },[stream])
 return <meter aria-label={t('Microphone level','مستوى الميكروفون')} className="w-full" max=".2" value={level}/>
})
export function CameraPanel({cam,shot,update,countdown,setCountdown,close}:{cam:Camera,shot:Shot,update:(p:Partial<Shot>)=>void,countdown:number,setCountdown:(n:number)=>void,close:()=>void}){
 const list=(kind:string,name:string)=>cam.devices.filter(d=>d.kind===kind&&d.deviceId).map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||name+' '+(i+1)}</option>)
 const actual=cam.stream?.getVideoTracks()[0]?.getSettings(),busy=cam.status!=='idle'
 return <section className="box floating"><div className="row between"><h3>{t('Camera & recording','الكاميرا والتسجيل')}</h3><button className="icon" title={t('Close','إغلاق')} onClick={close}><X/></button></div>
 <small>{t('The script is never in the recording. Videos stay on this device until you save them.','لا يظهر النص في التسجيل أبدًا. تبقى الفيديوهات على هذا الجهاز حتى تحفظها.')}</small>
 <fieldset disabled={busy} className="shotFields">
 <Field label={t('Camera','الكاميرا')}><select value={shot.camera} onChange={e=>update({camera:e.target.value})}><option value="">{shot.facing==='user'?t('Front / default','الأمامية / الافتراضية'):t('Back','الخلفية')}</option>{list('videoinput','Camera')}</select></Field>
 <Button onClick={()=>flip(shot,update)}><SwitchCamera/>{t('Switch front / back','تبديل الأمامية / الخلفية')}</Button>
 <Field label={t('Quality','الجودة')+(actual?.width?' · '+actual.width+'×'+actual.height:'')}><select value={shot.quality} onChange={e=>update({quality:e.target.value})}><Options values={{'720':'720p','1080':'1080p','2160':'4K'}}/></select></Field>
 <Toggle label={t('Record sound','تسجيل الصوت')} value={shot.sound} onChange={sound=>update({sound})}/>
 {shot.sound&&<><Field label={t('Microphone','الميكروفون')}><select value={shot.mic} onChange={e=>update({mic:e.target.value})}><option value="">{t('Default input','الافتراضي')}</option>{list('audioinput','Mic')}</select></Field>
 {cam.silent?<small className="star">{t('No microphone found. Videos will have no sound.','لا يوجد ميكروفون. ستكون الفيديوهات بلا صوت.')}</small>:<Level stream={cam.stream}/>}</>}</fieldset>
 <Field label={t('Countdown before recording','العد التنازلي قبل التسجيل')+' · '+countdown}><input type="range" min="0" max="15" value={countdown} onChange={e=>setCountdown(+e.target.value)}/></Field>
 <Toggle label={t('Mirror preview (not the recording)','عكس المعاينة (وليس التسجيل)')} value={shot.selfie} onChange={selfie=>update({selfie})}/>
 <Toggle label={t('Fill screen (edges may be cropped in preview)','ملء الشاشة (قد تُقص أطراف المعاينة)')} value={shot.fill} onChange={fill=>update({fill})}/>
 </section>
}
export function flip(shot:Shot,update:(p:Partial<Shot>)=>void){const facing=shot.facing==='user'?'environment':'user';update({camera:'',facing,selfie:facing==='user'})}

export function Review({cam,close,retake}:{cam:Camera,close:()=>void,retake:(from:number)=>void}){
 const [picked,P]=useState(''),take=cam.takes.find(x=>x.id===picked)||cam.takes[0]
 if(!take)return null
 const file=new File([take.blob],take.name,{type:take.blob.type})
 function save(){const a=document.createElement('a');a.href=take.url;a.download=take.name;a.click();cam.mark(take.id)}
 async function share(){try{await navigator.share({files:[file]});cam.mark(take.id)}catch(e){if((e as Error).name!=='AbortError')notify(e)}}
 function remove(){if(!take.saved&&!confirm(t('Delete this recording? It has not been saved.','حذف هذا التسجيل؟ لم يتم حفظه.')))return;cam.remove(take);if(cam.takes.length===1)close()}
 return <Modal wide title={t('Your recording','تسجيلك')} close={close}>
 <video className="reviewVideo" key={take.id} src={take.url} controls playsInline/>
 {cam.takes.length>1&&<div className="row flex-wrap mt-4">{cam.takes.map((x,i)=><Button key={x.id} aria-pressed={x.id===take.id} className={x.id===take.id?'active':''} onClick={()=>P(x.id)}>{t('Take','لقطة')} {cam.takes.length-i} · {clock(x.seconds)}{x.saved?' ✓':''}</Button>)}</div>}
 <p className="muted mt-4">{clock(take.seconds)} · {(take.blob.size/1e6).toFixed(1)} MB{!take.saved&&' · '+t('Not saved yet','لم يُحفظ بعد')}</p>
 <div className="row flex-wrap mt-4"><Button variant="primary" onClick={save}><Download/>{t('Save video','حفظ الفيديو')}</Button>
 {navigator.canShare?.({files:[file]})&&<Button onClick={share}><Share2/>{t('Share','مشاركة')}</Button>}
 <Button onClick={()=>retake(take.from)}><RotateCcw/>{t('Record another take','تسجيل لقطة أخرى')}</Button>
 <Button variant="danger" onClick={remove}><Trash2/>{t('Delete','حذف')}</Button></div></Modal>
}
