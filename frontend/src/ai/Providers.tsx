import {useState,useEffect} from 'react'
import {Plus,Trash2,Check,RefreshCw} from 'lucide-react'
import {api,Data,Button,Field,Options,Toggle,t,notify,useStudio,state} from '../shared'
export const actions=[
 ['Improve writing','تحسين الصياغة'],['Correct grammar','تصحيح الأخطاء اللغوية'],['Correct spelling','تصحيح الإملاء'],['Simplify','تبسيط النص'],['Professional tone','صياغة احترافية'],['Conversational tone','تحويل النص إلى أسلوب حواري'],['Make more engaging','زيادة التشويق'],['Broadcast script','صياغة للإذاعة'],['Podcast script','تحويل النص إلى نص بودكاست'],['Interview questions','أسئلة مقابلة'],['YouTube narration','سرد ليوتيوب'],['Instagram Reel','ريل إنستغرام'],['Opening hook','إعداد مقدمة جذابة'],['Professional introduction','مقدمة احترافية'],['Closing statement','إعداد خاتمة مؤثرة'],['Summarize','تلخيص'],['Expand','توسيع'],['Shorten','اختصار'],['Translate into Arabic','ترجمة للعربية'],['Translate into English','ترجمة للإنجليزية'],['Add Arabic diacritics','إضافة التشكيل'],['Remove Arabic diacritics','إزالة التشكيل'],['Pronunciation guidance','إرشادات النطق'],['Add speaking pauses','إضافة الوقفات المناسبة للإلقاء'],['Fit target duration','ضبط المدة'],['Alternative version','إعادة صياغة'],['Rewrite in Omani Arabic','إعادة الصياغة باللهجة العمانية'],['Rewrite in Gulf Arabic','إعادة الصياغة باللهجة الخليجية'],['Modern Standard Arabic','التحويل إلى العربية الفصحى'],['Add diacritics only to difficult words','إضافة التشكيل للكلمات الصعبة فقط'],['Rehearsal feedback','ملاحظات التدريب']]
export function ActionOptions(){return <Options values={Object.fromEntries(actions.map(([en,ar])=>[en,t(en,ar)]))}/>}
export function money(amount:number|null){
 const omr=state().prefs.currency==='OMR'
 return amount===null?t('Unknown','غير معروف'):(amount*(omr?Number(state().prefs.exchange||.385):1)).toFixed(6)+(omr?' OMR':' USD')
}
export function Usage({rows}:{rows:Data[]}){
 const now=new Date().toISOString(),sum=(data:Data[])=>data.some(r=>r.cost==null)?null:data.reduce((n,r)=>n+r.cost,0)
 const month=rows.filter(r=>r.created_at.startsWith(now.slice(0,7))),daily=month.filter(r=>r.created_at.startsWith(now.slice(0,10)))
 const grouped=Array.from(new Set(month.map(r=>r.provider+' / '+r.model)))
 const limit=Number(state().prefs.limit)
 return <div className="usage"><h3>{t('Usage · estimated costs','الاستخدام · تكاليف تقديرية')}</h3>
 <p className="muted">{t('Today','اليوم')} {money(sum(daily))} · {t('Month','الشهر')} {money(sum(month))}</p>
 {limit>0&&Number(sum(month))>=limit*.8&&<p className="star">{t('Approaching monthly limit','اقتربت من الحد الشهري')}</p>}
 {grouped.map(k=>{const group=month.filter(r=>r.provider+' / '+r.model===k);return <p className="line" key={k}>{k} · {group.reduce((a,b)=>a+b.input+b.output,0)} tokens · {money(sum(group))}</p>})}
 {rows.slice(0,10).map(r=><div className="line" key={r.id}><small>{r.task} · {r.provider} / {r.model}</small><p>{r.estimated?'≈ ':''}{r.input} in + {r.output} out = {r.input+r.output} · {money(r.cost)}</p></div>)}</div>
}
const empty=(kind:string,endpoint:string)=>({kind,name:kind,endpoint,enabled:true,model:'',catalogue:[],profile:['Ollama','LM Studio'].includes(kind)?'Local':'Balanced',timeout:90,maximum:2048,context:0,capabilities:['Text','Translation'],stream:false})
export function Providers(){
 const [list,L]=useState<Data[]>([]),[urls,U]=useState<Data>({}),[p,C]=useState<Data>(empty('Ollama','http://localhost:11434')),[usage,G]=useState<Data[]>([]),[busy,B]=useState(false),[task,T]=useState(actions[0][0])
 const {prefs,put}=useStudio()
 async function load(){const d=await api('/ai/providers');L(d.providers);U(d.endpoints);G(await api('/ai/usage'))}
 useEffect(()=>{load()},[])
 const patch=(part:Data)=>C({...p,...part})
 const input=(key:string,label:string,type='text',placeholder='')=><Field key={key} label={label}><input autoComplete="off" placeholder={placeholder} type={type} step="any" value={p[key]??''} onChange={e=>patch({[key]:type==='number'?e.target.value===''?null:+e.target.value:e.target.value})}/></Field>
 async function run(action:string){
 B(true)
 try{
 const saved=await api('/ai/providers'+(p.id?'?id='+p.id:''),'POST',p)
 C(saved);await load()
 if(action==='models'){const catalogue=await api('/ai/models?id='+saved.id);C({...saved,catalogue});notify(t('Models found','نماذج متاحة')+' · '+catalogue.length)}
 else if(action==='test'){const result=await api('/ai/test-connection','POST',{id:saved.id});notify(t('Connected','متصل')+' · '+result.text);await load()}
 else notify(t('Configuration saved','تم حفظ الإعدادات'))
 }finally{B(false)}
 }
 return <div className="wrap"><div className="row between pagehead"><h1>{t('AI providers','مزودو الذكاء الاصطناعي')}</h1><Button onClick={()=>C(empty('Ollama',urls.Ollama))}><Plus/>{t('New profile','ملف جديد')}</Button></div>
 <div className="providerGrid"><div className="box"><h3>{t('Connections','الاتصالات')}</h3>
 {list.map(row=><button className={'line '+(row.id===p.id?'active':'')} key={row.id} onClick={()=>C(row)}>{row.name}<small className="block">{row.model||row.kind} · {row.profile}</small></button>)}
 {!list.length&&<p className="muted">{t('Save a connection to use the writing assistant.','احفظ الاتصال لاستخدام المساعد.')}</p>}
 <Field label={t('Currency','العملة')}><select value={prefs.currency||'USD'} onChange={e=>put('/settings',{currency:e.target.value})}><Options values={['USD','OMR']}/></select></Field>
 {prefs.currency==='OMR'&&<Field label="OMR / USD"><input type="number" step=".001" defaultValue={prefs.exchange||.385} onBlur={e=>put('/settings',{exchange:+e.target.value})}/></Field>}
 <Field label={t('Monthly ceiling in USD (0 = off)','الحد الشهري بالدولار')}><input type="number" min="0" step=".01" defaultValue={prefs.limit||0} onBlur={e=>put('/settings',{limit:+e.target.value})}/></Field>
 <Usage rows={usage}/></div>
 <div className="box"><div className="row between"><h2>{p.name}</h2><Toggle label={t('Enabled','مفعّل')} value={p.enabled} onChange={enabled=>patch({enabled})}/></div>
 <div className="fields"><Field label={t('Provider','المزود')}><select value={p.kind} onChange={e=>C(empty(e.target.value,urls[e.target.value]))}><Options values={Object.keys(urls)}/></select></Field>{input('name',t('Display name','الاسم'))}</div>
 {input('endpoint',t('API base URL','عنوان الخدمة'))}
 <small>{t('Localhost refers to the server. Allow local, Azure, Qwen and custom base URLs in PF_TRUSTED_ENDPOINTS.','يشير localhost إلى الخادم. أضف عناوين الخدمات الموثوقة إلى PF_TRUSTED_ENDPOINTS.')}</small>
 {input('key',t('API key','مفتاح الخدمة'),'password',p.has_key?'••••••••':'')}
 <div className="row flex-wrap"><Button disabled={busy} onClick={()=>run('models')}><RefreshCw/>{t('Save and discover models','حفظ وجلب النماذج')}</Button>
 <select aria-label="Models" value={p.model} onChange={e=>patch({model:e.target.value})}><option value="">{t('Choose model','اختر النموذج')}</option><Options values={p.catalogue}/></select></div>
 <div className="fields">{input('model',t('Model ID','معرّف النموذج'))}<Field label={t('Profile','الفئة')}><select value={p.profile} onChange={e=>patch({profile:e.target.value})}><Options values={['Economy','Balanced','Premium','Local','Free','Custom']}/></select></Field></div>
 <div className="fields">{input('input_price',t('Input USD / 1M','سعر مليون رمز إدخال بالدولار'),'number',t('Unknown','غير معروف'))}{input('output_price',t('Output USD / 1M','سعر مليون رمز إخراج بالدولار'),'number',t('Unknown','غير معروف'))}</div>
 <details><summary>{t('Advanced parameters','خيارات متقدمة')}</summary><div className="fields">{[['version','API version'],['organization','Organization ID'],['deployment','Deployment'],['context','Context (0 = unknown)'],['maximum','Output tokens'],['temperature','Temperature'],['top_p','Top P'],['timeout','Timeout (s)']].map(([k,l],i)=>input(k,l,i>=3?'number':'text'))}</div>
 <Field label={t('Model catalogue, one per line','قائمة النماذج')}><textarea value={p.catalogue.join('\n')} onChange={e=>patch({catalogue:e.target.value.split('\n')})}/></Field>
 <Toggle label={t('Stream response to server','بث الرد للخادم')} value={p.stream} onChange={stream=>patch({stream})}/>
 {['Text','Translation','Reasoning','Structured output','Speech','Streaming','Local inference'].map(k=><Toggle key={k} label={k} value={p.capabilities.includes(k)} onChange={v=>patch({capabilities:v?[...p.capabilities,k]:p.capabilities.filter((c:string)=>c!==k)})}/>)}</details>
 <div className="row flex-wrap"><Button disabled={busy} variant="primary" onClick={()=>run('save')}><Check/>{t('Save','حفظ')}</Button><Button disabled={busy||!p.model} onClick={()=>run('test')}>{t('Save and test generation','حفظ واختبار التوليد')}</Button>
 {p.id&&<button className="icon danger end" title={t('Delete','حذف')} onClick={async()=>{if(confirm(t('Delete this configuration?','حذف الإعدادات؟'))){await api('/ai/providers/'+p.id,'DELETE');C(empty('Ollama',urls.Ollama));load()}}}><Trash2/></button>}</div>
 <small>{t('A generation test can incur charges. Blank sampling parameters use model defaults. Enter 0 for verified free inference.','قد يترتب على الاختبار رسوم. استخدم صفرًا للخدمات المجانية المؤكدة.')}</small>
 {p.id&&<div className="row flex-wrap"><select value={task} onChange={e=>T(e.target.value)}><ActionOptions/></select><Button onClick={async()=>{await api('/ai/profiles?id='+p.id+'&task='+encodeURIComponent(task),'PUT');notify(t('Default saved','تم حفظ الافتراضي'))}}>{t('Set as default for task','تعيين افتراضي للمهمة')}</Button></div>}
 </div></div></div>
}
