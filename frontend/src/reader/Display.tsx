import {useState,useEffect} from 'react'
import {X,Pin,Save,Minus,Trash2} from 'lucide-react'
import {Button,Field,Options,Toggle,api,fonts,t,Data,state,notify} from '../shared'
import {Display,defaults,keys} from './script'
const ranges:[keyof Display,string,string,number,number,number?][]=[
 ['size','Font size','حجم الخط',16,200],['weight','Weight','الوزن',100,900,50],['letter','Letter spacing','تباعد الحروف',-2,12],['spacing','Word spacing','تباعد الكلمات',0,45],['height','Line height','ارتفاع السطر',1,3,.05],['gap','Paragraph gap','تباعد الفقرات',0,120],['width','Column %','عرض العمود',25,100],['left','Left %','اليسار',0,30],['right','Right %','اليمين',0,30],['top','Top %','الأعلى',0,40],['bottom','Bottom %','الأسفل',0,40],
 ['wpm','Words per minute','كلمة في الدقيقة',20,450],['pps','Pixels per second (0 = WPM)','بكسل بالثانية',0,300],['countdown','Countdown','العد التنازلي',0,60],['ramp','Speed ramp (s)','زمن تغير السرعة',0,6,.25],['zone','Reading zone %','موضع القراءة',15,80],['above','Lines above','السطور السابقة',0,12],['below','Lines below','السطور التالية',0,18],['opacity','Unread opacity','شفافية النص',10,100],['smoothing','Smoothing (ms)','السلاسة',0,800,10],['sensitivity','Voice sensitivity','حساسية الصوت',1,10],['hold','Wait before stopping (ms)','مهلة التوقف عند الصمت',150,1500,50]]
const checks:[keyof Display,string,string][]=[['highlight','Current word','الكلمة الحالية'],['line','Highlight line','تمييز السطر'],['mirror','Mirror horizontally','عكس أفقي'],['flip','Mirror vertically','عكس رأسي'],['rotate','Rotate 180°','تدوير ١٨٠°'],['camera','Camera layout','وضع الكاميرا'],['cursor','Hide cursor','إخفاء المؤشر'],['hide','Auto-hide controls','إخفاء الأدوات تلقائيًا'],['awake','Keep screen awake','إبقاء الشاشة مضاءة'],['timer','Show timer','الوقت'],['pauses','Hold at [PAUSE] cues','التوقف عند إشارات [توقف]'],['beep','Countdown sound','صوت العد التنازلي']]
const starter:Record<string,Partial<Display>>={'Podcast Studio':{size:52},'YouTube Recording':{size:56,countdown:5},'Instagram Reels':{width:47,size:40},'University Lecture':{size:65,zone:45},'Live Interview':{focus:'paragraph',size:48},'Mobile Recording':{size:32,width:94},'Professional Mirror':{mirror:true}}
export function DisplayPanel({cfg,base=defaults,update,close,pin,pinned,boxed,fit,left,help}:{fit:(seconds:number)=>void,left:number,help:()=>void,boxed?:boolean,base?:Display,cfg:Display,update:(p:Partial<Display>)=>void,close:()=>void,pin:()=>void,pinned:boolean}){
 const [saved,S]=useState<Data[]>([]),[name,N]=useState(''),[mini,M]=useState(false),[time,setTime]=useState(left?String(left):'')
 const fetchAll=()=>api('/presets').then(S)
 useEffect(()=>{fetchAll()},[])
 function range([key,en,ar,min,max,step]:typeof ranges[number]){
 return <Field key={key} label={t(en,ar)+' · '+cfg[key]}><input type="range" min={min} max={max} step={step||1} value={Number(cfg[key])} onChange={e=>update({[key]:+e.target.value})}/></Field>}
 // In the text box these are set by its own size and place
 const shown=([key]:typeof ranges[number])=>!boxed||!['width','left','right','top','bottom','above','below'].includes(key)
 const select=(key:keyof Display,label:string,values:string[])=><Field label={label}><select value={String(cfg[key])} onChange={e=>update({[key]:e.target.value})}><Options values={values}/></select></Field>
 return <div className="floating box">
 <div className="row"><h3>{t('Studio settings','إعدادات الاستوديو')}</h3><button className={'icon end '+(pinned?'active':'')} title="Pin" onClick={pin}><Pin/></button><button className="icon" title="Collapse" onClick={()=>M(!mini)}><Minus/></button><button className="icon" title="Close" onClick={close}><X/></button></div>
 {!mini&&<>
 {range(ranges[0])}{range(ranges[11])}
 <form className="row fit" onSubmit={e=>{e.preventDefault();if(+time>0)fit(+time)}}><Field label={t('Finish the rest in (seconds)','إنهاء الباقي خلال (ثانية)')}><input type="number" min="1" max="36000" value={time} onChange={e=>setTime(e.target.value)}/></Field><Button disabled={!(+time>0)}>{t('Fit speed','ضبط السرعة')}</Button></form>
 <details open><summary>{t('Reading','القراءة')}</summary>
 {select('guide',t('Guide','الدليل'),['arrows','line','none'])}
 {select('focus',t('Focus','التركيز'),['word','sentence','paragraph','karaoke','focus'])}
 {ranges.slice(12).filter(shown).map(range)}</details>
 <details><summary>{t('Typography','الخط')}</summary>{select('font',t('Font','الخط'),fonts)}
 <p style={{fontFamily:cfg.font,fontSize:22}}>PromptFlow · مرحبًا بكم</p>
 {select('align',t('Alignment','المحاذاة'),['start','center','left','right','end'])}{select('direction',t('Direction','الاتجاه'),['auto','rtl','ltr'])}
 {ranges.slice(1,11).filter(shown).map(range)}
 {(['text','bg','accent','completed','upcoming'] as const).map((k,i)=><label key={k} className="row between">{t(['Text','Background','Active','Completed','Upcoming'][i],['النص','الخلفية','النشط','السابق','التالي'][i])}<input type="color" value={cfg[k]} onChange={e=>update({[k]:e.target.value})}/></label>)}</details>
 <details><summary>{t('Display','العرض')}</summary>{select('orientation',t('Orientation','الأبعاد'),['auto','portrait','landscape'])}{checks.map(([key,en,ar])=><Toggle key={key} label={t(en,ar)} value={!!cfg[key]} onChange={v=>update({[key]:v})}/>)}</details>
 <details><summary>{t('Presets','الإعدادات المسبقة')}</summary>
 <div className="row"><input className="min-w-0 flex-1" value={name} onChange={e=>N(e.target.value)} placeholder={t('Preset name','اسم الإعداد')}/><button title="Save preset" disabled={!name} onClick={async()=>{await api('/presets?name='+encodeURIComponent(name),'POST',cfg);N('');fetchAll()}}><Save/></button></div>
 {saved.map(p=><div className="row" key={p.id}><button className="line" onClick={()=>update(p.values)}>{p.name}</button><button title="Delete preset" onClick={async()=>{await api('/presets/'+p.id,'DELETE');fetchAll()}}><Trash2/></button></div>)}
 {Object.entries(starter).map(([name,d])=><button className="line" key={name} onClick={()=>update({...base,...d})}>{name}</button>)}</details>
 <Button onClick={()=>update(base)}>{t('Reset display','إعادة الضبط')}</Button><button className="link" onClick={help}>{t('Keyboard shortcuts','اختصارات لوحة المفاتيح')} (?)</button></>}
 </div>
}
const names:Record<string,[string,string]>={play:['Play or pause','تشغيل أو إيقاف'],faster:['Faster','أسرع'],slower:['Slower','أبطأ'],previous:['Previous sentence','الجملة السابقة'],next:['Next sentence','الجملة التالية'],back:['Previous paragraph','الفقرة السابقة'],forward:['Next paragraph','الفقرة التالية'],begin:['Go to the start','إلى البداية'],end:['Go to the end','إلى النهاية'],fullscreen:['Full screen','ملء الشاشة'],mirror:['Mirror','عكس'],voice:['Match my words on or off','مطابقة كلماتي'],restart:['Restart','بدء من جديد'],hide:['Hide or show controls','إخفاء الأدوات أو إظهارها'],exit:['Close panel or exit','إغلاق اللوحة أو الخروج'],larger:['Larger text','تكبير النص'],smaller:['Smaller text','تصغير النص'],record:['Record video','تسجيل فيديو'],help:['Show shortcuts','عرض الاختصارات']}
const keyName=(v:unknown)=>({' ':'Space',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Escape:'Esc'} as Record<string,string>)[String(v)]||String(v)
const label=(k:string)=>names[k]?t(...names[k]):k
export function ShortcutHelp({close}:{close:()=>void}){
 return <div className="floating box" role="region" aria-label={t('Keyboard shortcuts','اختصارات لوحة المفاتيح')}><div className="row between"><h3>{t('Keyboard shortcuts','اختصارات لوحة المفاتيح')}</h3><button className="icon" title={t('Close','إغلاق')} onClick={close}><X/></button></div>
 {Object.entries({...keys,...state().prefs.keys}).map(([k,v])=><div className="row between" key={k}><span>{label(k)}</span><kbd dir="ltr">{keyName(v)}</kbd></div>)}</div>}
export function Shortcuts(){const [map,C]=useState({...keys,...state().prefs.keys})
 return <details><summary>{t('Keyboard shortcuts','اختصارات لوحة المفاتيح')}</summary>{Object.entries(map).map(([k,v])=><label className="row between mb-2" key={k}>{label(k)}<input className="w-32" readOnly value={keyName(v)} onKeyDown={e=>{if(e.key==='Tab')return;if(['Shift','Control','Alt','Meta'].includes(e.key))return;e.preventDefault();const taken=Object.keys(map).find(o=>o!==k&&String(map[o]).toLowerCase()===e.key.toLowerCase());if(taken){notify(t('Already used for: ','مستخدم بالفعل: ')+label(taken));return}const next={...map,[k]:e.key};C(next);state().put('/settings',{keys:next})}}/></label>)}<Button onClick={()=>{C(keys);state().put('/settings',{keys})}}>{t('Reset','استعادة')}</Button></details>}
