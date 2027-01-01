import {useEffect,useMemo,useRef,useState} from 'react'
import {Data,Button,Options,Toggle,Field,api,languages,t,notify,state,useStudio} from '../shared'
import {Book} from '../reader/script'
import {capture,Recognition,recommended} from './audio'
import {Alignment} from './align'
export function SpeechSettings(){
 const {speech,put}=useStudio()
 const [cfg,C]=useState<Data>({...recommended,...speech}),[devices,D]=useState<MediaDeviceInfo[]>([]),[caps,B]=useState<Data>({}),[level,L]=useState(0),[running,R]=useState(false)
 const controller=useRef<AbortController|null>(null)
 const patch=(p:Data)=>C(v=>({...v,...p}))
 async function reload(){D((await navigator.mediaDevices?.enumerateDevices()||[]).filter(x=>x.kind==='audioinput'))}
 useEffect(()=>{reload();api('/speech/engines').then(B);return()=>controller.current?.abort()},[])
 async function calibrate(){
 R(true);const c=new AbortController();controller.current=c
 const samples:number[]=[]
 try{await capture(cfg,{audio:(n)=>{L(n);samples.push(n)},failed:notify,transcript:()=>{}},c.signal,true);await reload();await new Promise(r=>setTimeout(r,2500));if(samples.length)patch({threshold:Math.min(.2,Math.max(.006,samples.sort((a,b)=>a-b)[Math.floor(.85*samples.length)]*2.6))})}finally{c.abort();R(false)}
 }
 return <div className="wrap"><h1>{t('Speech recognition','التعرف على الكلام')}</h1><div className="box mt-6 max-w-2xl">
 <Field label={t('Recognition engine','محرك التعرف')}><select value={cfg.engine} onChange={e=>patch({engine:e.target.value,consent:false})}><option value="browser" disabled={!Recognition}>Browser {!Recognition?'— unavailable':''}</option><option value="local" disabled={!caps.local}>Faster-Whisper {!caps.local?'— install speech extra':''}</option><option value="cloud" disabled={!caps.cloud}>{caps.cloud||'Cloud — configure PF_STT_PROVIDER'}</option></select></Field>
 <p className="muted">{cfg.engine==='local'?t('Audio is processed by your own backend.','تتم معالجة الصوت على الخادم الخاص بك.'):t('Browser recognition may send audio to the browser vendor. Cloud recognition sends microphone audio to the configured provider.','قد يرسل المتصفح الصوت إلى مزوده. يرسل التعرف السحابي صوت الميكروفون إلى مزود الخدمة.')}</p>
 <Field label={t('Recognition language','لغة التعرف')}><select value={cfg.language} onChange={e=>patch({language:e.target.value})}><option value="">{t('Use script language','لغة النص')}</option><Options values={languages}/></select></Field>
 <Field label={t('Microphone','الميكروفون')}><select value={cfg.deviceId} onChange={e=>patch({deviceId:e.target.value})}><option value="">{t('Default input','الافتراضي')}</option>{devices.filter(d=>d.deviceId).map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||'Mic '+(i+1)}</option>)}</select></Field>
 <Button disabled={running} onClick={calibrate}>{running?t('Stay quiet…','الزم الصمت…'):t('Allow microphone and calibrate room noise','السماح بالميكروفون ومعايرة الضوضاء')}</Button>
 <meter className="w-full" value={level} max=".25"/>
 {['noiseSuppression','echoCancellation','fuzzy'].map((k,i)=><Toggle key={k} value={cfg[k]} label={t(['Noise suppression','Echo cancellation','Approximate matching'][i],['تقليل الضوضاء','إلغاء الصدى','المطابقة التقريبية'][i])} onChange={v=>patch({[k]:v})}/>)}
 <Field label={t('Silence threshold','عتبة الصمت')+' · '+Number(cfg.threshold).toFixed(3)}><input type="range" min=".002" max=".2" step=".001" value={cfg.threshold} onChange={e=>patch({threshold:+e.target.value})}/></Field>
 <Field label={t('Silence timeout (ms)','مهلة الصمت')+' · '+cfg.timeout}><input type="range" min="80" max="1200" step="20" value={cfg.timeout} onChange={e=>patch({timeout:+e.target.value})}/></Field>
 <Button variant="primary" onClick={async()=>{await put('/speech/settings',cfg);notify(t('Saved','تم الحفظ'))}}>{t('Save settings','حفظ الإعدادات')}</Button>
 </div></div>
}
export function useVoice(book:Book,active:boolean,language:string,speaker:string,index:number,onMove:(n:number)=>void,onStop:()=>void,shared?:()=>MediaStreamTrack|undefined){
 const cfg={...recommended,...state().speech}
 const engine=useMemo(()=>new Alignment(book.words,cfg.fuzzy),[book,cfg.fuzzy])
 const [info,I]=useState({level:0,speaking:false,matched:false,confidence:0})
 const ref=useRef({index,onMove,onStop});ref.current={index,onMove,onStop}
 const stats=useRef({spokenMs:0,pauses:0,repeats:0,skips:0,sentences:0,uncertain:0,seen:new Set<number>()})
 useEffect(()=>{
 if(!active)return
 engine.reset(ref.current.index)
 const controller=new AbortController()
 let silence=0,activeNow=false,last=performance.now(),pending:number|undefined
 const failed=(reason:string)=>{if(!controller.signal.aborted){notify(reason);ref.current.onStop()}}
 capture({...cfg,language:cfg.language||language,consent:true,track:shared?.()},{
 failed,audio:(level,speaking)=>{
 const now=performance.now(),a=stats.current
 if(speaking){a.spokenMs+=Math.min(now-last,120);if(silence&&now-silence>2500)a.pauses++;silence=0;if(pending!==undefined){ref.current.onMove(pending);pending=undefined}}
 else if(activeNow)silence=now
 activeNow=speaking;last=now;I(old=>({...old,level,speaking}))
 },transcript:(text,final)=>{
 const from=engine.position
 const r=engine.feed(text,final,speaker)
 const a=stats.current
 if(r.matched){
 if(activeNow)ref.current.onMove(r.position)
 else pending=r.position
 if(r.position<from)a.repeats+=from-r.position
 const length=text.trim().split(/\s+/).length
 if(final&&r.position-from>length){a.skips+=r.position-from-length;a.sentences+=Math.max(0,book.words[r.position].sentence-book.words[from].sentence-1)}
 for(let i=Math.max(0,r.position-length+1);i<=r.position;i++)a.seen.add(i)
 }else if(final){a.uncertain++;pending=undefined}
 I(old=>({...old,matched:r.matched,confidence:r.confidence}))
 }},controller.signal).catch(e=>failed(e.message))
 return()=>controller.abort()
 },[active,engine,speaker,language])
 return {info,engine,stats}
}
