import {useEffect,useRef,useState,useMemo} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {Monitor,Copy,X,Play,Pause,Minus,Plus,SkipForward,SkipBack,RotateCcw} from 'lucide-react'
import {Script,Data,Field,Button,Toggle,api,t,clock,notify,path} from '../shared'
import {Display,defaults,parse} from './script'
import {wsURL} from '../speech/audio'
import {Screen} from './Screen'
import './reader.css'

export function useBroadcast(script:Script,frame:Data,commands:Record<string,()=>void>,setScript:(s:Script)=>void){
 const [room,R]=useState<Data|null>(null),[code,C]=useState(''),[paired,P]=useState(false)
 const ref=useRef({script,commands,frame}),socket=useRef<WebSocket|null>(null)
 ref.current={script,commands,frame}
 function send(data:Data){if(socket.current?.readyState===1)socket.current.send(JSON.stringify(data))}
 function stop(){socket.current?.close();socket.current=null;if(room)api('/remote/'+room.id,'DELETE').catch(notify);R(null);C('');P(false)}
 async function create(){
 const data=await api('/remote','POST')
 const ws=new WebSocket(wsURL('teleprompter'))
 socket.current=ws
 ws.onopen=()=>send({id:data.id,token:data.operator})
 ws.onmessage=e=>{const v=JSON.parse(e.data)
 if(v.ready){R(data);send({script:ref.current.script});send(ref.current.frame)}
 if(v.command)ref.current.commands[v.command]?.()
 if(v.code)C(v.code)
 if('paired' in v){P(v.paired);C('');if(!v.paired)notify(t('Remote disconnected','انقطع اتصال التحكم'))}
 }
 ws.onclose=()=>{if(socket.current===ws){R(null);C('');P(false);notify(t('Output disconnected','انقطع اتصال العرض'))}}
 }
 useEffect(()=>()=>{const ws=socket.current;socket.current=null;ws?.close()},[])
 useEffect(()=>{if(!room)return
 const id=setInterval(()=>send(ref.current.frame),100)
 return()=>clearInterval(id)},[room])
 useEffect(()=>{if(room)send({script})},[script,room])
 useEffect(()=>{if(!room||!frame.cfg.live)return
 let active=true
 const id=setInterval(async()=>{try{const current:Script=await api(path(script));if(active&&current.revision!==ref.current.script.revision)setScript(current)}catch{clearInterval(id);notify(t('Live updates stopped','توقفت التحديثات'))}},2500)
 return()=>{active=false;clearInterval(id)}},[room,frame.cfg.live])
 function accept(yes:boolean){send({approve:yes?code:''});C('')}
 return {room,create,stop,code,accept,paired}
}
export function Connections({session,cfg,update,close}:{session:ReturnType<typeof useBroadcast>,cfg:Display,update:(v:Partial<Display>)=>void,close:()=>void}){
 const {room,create,stop,paired}=session
 const url=(role:string)=>location.origin+location.pathname+'#'+role+'/'+room?.id+'/'+room?.[role]
 return <section className="box floating">
 <div className="row between"><h3>{t('Remote & outputs','التحكم والعرض')}</h3><button title="Close" className="icon" onClick={close}><X/></button></div>
 {!room?<><p>{t('Create private links for this session. Output access lasts up to two hours.','أنشئ روابط خاصة لهذه الجلسة، صالحة حتى ساعتين.')}</p>
 <Button variant="primary" onClick={create}>{t('Connect remote','توصيل جهاز تحكم')}</Button></>:<>
 {paired?<span className="active">{t('Phone connected','الهاتف متصل')}</span>:<>
 <div className="bg-white p-3 rounded-xl self-center"><QRCodeSVG size={180} style={{width:180,height:180}} value={url('remote')}/></div>
 <small>{t('Pair within three minutes. Approve the matching code on this screen.','اقترن خلال ثلاث دقائق وأكّد الرمز على هذه الشاشة.')}</small>
 {['localhost','127.0.0.1'].includes(location.hostname)&&<small className="star">{t('For another device, open Studio via a reachable HTTPS domain.','للهاتف استخدم عنوان HTTPS يمكن الوصول إليه.')}</small>}
 <Button onClick={async()=>{await navigator.clipboard.writeText(url('remote'));notify(t('Copied','تم النسخ'))}}><Copy/>{t('Copy remote link','نسخ رابط التحكم')}</Button></>}
 <Button onClick={()=>window.open(url('presenter'),'_blank','noopener,noreferrer')}><Monitor/>{t('Open presenter view','عرض الملقّن')}</Button>
 <Button onClick={async()=>{await navigator.clipboard.writeText(url('presenter'));notify(t('Copied','تم النسخ'))}}><Copy/>{t('Copy OBS URL','نسخ رابط OBS')}</Button>
 <Button variant="danger" onClick={stop}>{t('Disconnect and revoke links','قطع الاتصال وإلغاء الروابط')}</Button>
 </>}
 <Field label={t('Output size','حجم العرض')}><select value={cfg.resX+'x'+cfg.resY} onChange={e=>{const [resX,resY]=e.target.value.split('x').map(Number);update({resX,resY})}}>{[...new Set(['1920x1080','1080x1920','1280x720',cfg.resX+'x'+cfg.resY])].map(n=><option key={n}>{n}</option>)}</select></Field>
 <div className="row">{(['resX','resY'] as const).map(k=><input className="min-w-0 flex-1" key={k} type="number" aria-label={k} min="240" max="8192" value={cfg[k]} onChange={e=>update({[k]:Math.max(1,Math.min(8192,+e.target.value))})}/>)}</div>
 <Field label={t('Safe margin','هامش الأمان')+' '+cfg.safe+'%'}><input type="range" min="0" max="20" value={cfg.safe} onChange={e=>update({safe:+e.target.value})}/></Field>
 <Toggle label={t('Transparent output','خلفية شفافة')} value={cfg.transparent} onChange={transparent=>update({transparent})}/>
 <Toggle label={t('Allow live script updates','تحديث النص أثناء العرض')} value={cfg.live} onChange={live=>update({live})}/>
 </section>
}
export function Output(){
 const [role,id,token]=location.hash.slice(1).split('/')
 const [script,S]=useState<Script|null>(null),[frame,F]=useState<Data>({}),[status,A]=useState('Connecting…'),[size,Z]=useState([innerWidth,innerHeight])
 const socket=useRef<WebSocket|null>(null)
 const book=useMemo(()=>script&&parse(script),[script])
 useEffect(()=>{
 const ws=new WebSocket(wsURL(role));socket.current=ws
 ws.onopen=()=>ws.send(JSON.stringify({id,token}))
 ws.onmessage=e=>{const v=JSON.parse(e.data)
 if(v.code)A('Confirm '+v.code+' on the operator screen')
 if(v.approved)A('')
 if(v.script){S(v.script);A('')}
 if(v.position!==undefined)F(v)
 }
 ws.onclose=()=>{S(null);A('Link expired or disconnected')}
 const resize=()=>Z([innerWidth,innerHeight]);window.addEventListener('resize',resize)
 return()=>{ws.close();window.removeEventListener('resize',resize)}
 },[])
 const cfg:Display=frame.cfg||defaults
 useEffect(()=>{if(role==='presenter'){document.body.style.background=cfg.transparent?'transparent':cfg.bg}},[cfg,role])
 const send=(command:string)=>socket.current?.send(JSON.stringify({command}))
 if(status)return <div className="empty">{status}</div>
 if(role==='presenter'){
 const scale=Math.min(size[0]/cfg.resX,size[1]/cfg.resY)
 return book&&<div style={{position:'fixed',top:'50%',left:'50%',width:cfg.resX,height:cfg.resY,transform:'translate(-50%,-50%) scale('+scale+')',overflow:'hidden'}}>
 <Screen book={book} cfg={cfg} position={frame.position||0} output rate={['auto','follow'].includes(frame.mode)?frame.wpm:0}/>
 {frame.count>0&&<div className="count grid place-items-center">{frame.count}</div>}
 {cfg.timer&&<div style={{position:'absolute',right:'4%',bottom:'3%',fontSize:28,color:cfg.text}}>{clock(frame.elapsed||0)}</div>}</div>
 }
 return <main className="wrap max-w-lg"><div className="box remote"><h2>PromptFlow Remote</h2><p>{frame.mode} · {frame.tracking} · {clock(frame.elapsed||0)}</p><progress className="w-full" value={frame.position||0} max={frame.total||1}/>
 <div className="row between"><Button title="Previous" onClick={()=>send('previous')}><SkipBack/></Button><Button variant="primary" onClick={()=>send('play')}>{frame.playing?<Pause/>:<Play/>}</Button><Button title="Next" onClick={()=>send('next')}><SkipForward/></Button></div>
 <div className="row between"><Button onClick={()=>send('slower')}><Minus/></Button>{frame.wpm} WPM<Button onClick={()=>send('faster')}><Plus/></Button></div>
 <div className="row between"><Button onClick={()=>send('smaller')}>A−</Button>Text<Button onClick={()=>send('larger')}>A+</Button></div>{frame.prompter==='video'&&<Button variant={frame.recording?'danger':'primary'} onClick={()=>send('record')}>{frame.recording?'Stop recording':'Start recording'}</Button>}<Button onClick={()=>send('back')}>Previous paragraph</Button><Button onClick={()=>send('forward')}>Next paragraph</Button><Button onClick={()=>send('question')}>Next question</Button><Button onClick={()=>send('restart')}><RotateCcw/>Restart</Button></div></main>
}
