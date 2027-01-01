import {useState,useEffect} from 'react'
import {Mic,AudioLines,Sparkles,Play} from 'lucide-react'
import {Button,Data,Modal,api,clock,t,go,useStudio} from './shared'
import {Usage} from './ai/Providers'
export function Reports(){
 const {reports,scripts}=useStudio()
 const [pick,P]=useState(false),[selected,S]=useState(''),[models,M]=useState<Data[]>([]),[model,V]=useState(''),[feedback,F]=useState<Data|null>(null),[busy,B]=useState(false)
 const r=reports.find(x=>x.id===selected)||reports[0]
 const m=r?.metrics
 const script=scripts.find(s=>s.id===m?.script_id)
 useEffect(()=>{api('/ai/providers').then(d=>M(d.providers.filter((p:Data)=>p.model&&p.enabled))).catch(()=>{})},[])
 async function analyze(){
 B(true)
 try{F(await api('/ai/generate','POST',{id:model,task:'Rehearsal feedback',instructions:'Consider pace, sentence lengths, difficult words, natural pauses and readability. Give concrete edits in the language of the script. Recognition discrepancies are uncertain. Session observations: '+JSON.stringify(m),text:script?.plain_text||''}))}finally{B(false)}
 }
 const metrics=m?[[clock(m.elapsed),t('Elapsed','المدة')],[m.spokenMs?clock(m.spokenMs/1000):'—',t('Speaking time','وقت الكلام')],[m.wpm,t('Average WPM','متوسط السرعة')],[m.coverage+'%',t('Estimated coverage','التغطية التقديرية')],[m.target?(m.elapsed>=m.target?'+':'−')+clock(Math.abs(m.elapsed-m.target)):'—',t('Target difference','فرق المدة')],[m.pauses??'—',t('Pauses over 2.5s','وقفات طويلة')]]:[]
 return <div className="wrap"><div className="row between pagehead"><h1>{t('Rehearsals','التدريبات')}</h1>
 <Button variant="primary" disabled={!scripts.length} onClick={()=>P(true)}><Mic/>{t('New rehearsal','تدريب جديد')}</Button></div>
 {!m?<div className="empty"><AudioLines/>{t('Choose a script to rehearse. Use voice tracking to estimate speech coverage and pauses.','اختر نصًا للتدريب. استخدم تتبع الصوت لتقدير التغطية والوقفات.')}</div>:
 <div className="providerGrid"><div className="box">{reports.map(v=><button className={'line '+(r.id===v.id?'active':'')} key={v.id} onClick={()=>{S(v.id);F(null)}}>{v.metrics.title}<small className="block">{new Date(v.created_at).toLocaleString()}</small></button>)}</div>
 <section className="box"><div className="row between"><h2 dir="auto">{m.title}</h2>{script&&<Button onClick={()=>go('Rehearsal',script)}><Play/>{t('Retry','إعادة')}</Button>}</div>
 <div className="stats">{metrics.map(([v,k])=><div key={k}><b>{v}</b>{k}</div>)}</div>
 {m.spokenMs?<><h3>{t('Possible recognition discrepancies','اختلافات محتملة في التعرف')}</h3>
 <div className="fields">{[t('Repeated words','كلمات مكررة'),t('Skipped words','كلمات متخطاة'),t('Skipped sentences','جمل متخطاة'),t('Uncertain phrases','عبارات غير مؤكدة')].map((k,i)=><div key={k}>{k} · {[m.repeats,m.skips,m.sentences,m.uncertain][i]}</div>)}</div>
 <p className="muted">{t('These estimates can include recognition errors. No reading mistakes have been confirmed.','قد تشمل التقديرات أخطاء التعرف. لا توجد أخطاء قراءة مؤكدة.')}</p></>:<p className="muted">{t('Coverage and pace use the reading position. Voice metrics require voice mode.','التغطية والسرعة حسب موضع القراءة. تتطلب إحصاءات الصوت وضع التتبع.')}</p>}
 {models.length?<div className="row flex-wrap"><select value={model} onChange={e=>V(e.target.value)}><option value="">{t('Choose a feedback model','اختر نموذجًا للتقييم')}</option>{models.map(p=><option key={p.id} value={p.id}>{p.name} · {p.model}</option>)}</select><Button onClick={analyze} disabled={!model||busy}><Sparkles/>{busy?'…':t('Send script and metrics','إرسال النص والإحصاءات')}</Button></div>:<button className="link" onClick={()=>go('Providers')}>{t('Configure AI feedback','إعداد التقييم الذكي')}</button>}
 {feedback&&<><p dir="auto" className="whitespace-pre-wrap">{feedback.text}</p><Usage rows={[feedback.usage]}/></>}
 </section></div>}
 {pick&&<Modal title={t('Choose a script','اختر نصًا')} close={()=>P(false)}>{scripts.map(s=><button key={s.id} className="line" onClick={()=>go('Rehearsal',s)}>{s.title}</button>)}</Modal>}</div>
}
