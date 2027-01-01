import {useRef,useState} from 'react'
import {ArrowRight,AudioLines,BookOpen,Clock3,Copy,Ellipsis,FileText,Filter,Globe2,Grid2X2,LayoutList,Mic,Pencil,Play,Plus,Presentation,Star,Trash2,Upload,Video} from 'lucide-react'
import {Button,Modal,Script,Options,clock,lang,t,useStudio,go,api,createScript,duplicate,present,notify} from './shared'
import {Artwork} from './Artwork'
import {motion} from 'motion/react'
function ago(date:string){
 const d=Math.max(0,(Date.now()-Date.parse(date))/60000)
 if(d<1)return t('Just now','الآن')
 const r=new Intl.RelativeTimeFormat(t('en','ar'),{numeric:'auto'})
 return d<60?r.format(-Math.floor(d),'minute'):d<1440?r.format(-Math.floor(d/60),'hour'):d<10080?r.format(-Math.floor(d/1440),'day'):new Date(date).toLocaleDateString(t('en','ar'),{day:'numeric',month:'short'})
}
function Card({s,remove}:{s:Script,remove:()=>void}){
 const {folders,save}=useStudio()
 const f=folders.find(x=>x.id===s.folder_id)
 const I=f?.name==='Podcast'?Mic:f?.name==='Presentations'?Presentation:f?.name==='Video scripts'?Video:FileText
 const [menu,show]=useState(false)
 const edit=()=>go('Editor',s)
 return <article className="card" onClick={edit}>
 <div className="row cardtop"><span className="badge" style={{color:f?.color||'var(--accent)'}} title={f?.name}><I/></span>
 <div className="row end tools" onClick={e=>e.stopPropagation()}><button className={'icon '+(s.is_favourite?'star':'')} title={t('Favourite','المفضلة')} aria-pressed={s.is_favourite} onClick={()=>save({...s,is_favourite:!s.is_favourite})}><Star fill={s.is_favourite?'currentColor':'none'}/></button>
 <button className="icon" title={t('More actions','خيارات إضافية')} onClick={()=>show(!menu)}><Ellipsis/></button>
 {menu&&<><div className="dismiss" onClick={()=>show(false)}/><div className="popover" onClick={()=>show(false)}><button onClick={edit}><Pencil/>{t('Edit','تعديل')}</button><button onClick={()=>go('Rehearsal',s)}><AudioLines/>{t('Rehearse','تدريب')}</button><button onClick={()=>duplicate(s)}><Copy/>{t('Duplicate','نسخ')}</button><button className="danger" onClick={remove}><Trash2/>{t('Delete','حذف')}</button></div></>}</div>
 </div>
 <div className="copy"><h3 dir="auto"><button onClick={edit}>{s.title}</button></h3><p dir="auto">{s.plain_text.slice(0,190)||t('Empty script','نص فارغ')}</p></div>
 <div className="meta"><span>{lang(s.language)}</span><i/>{s.word_count} {t('words','كلمة')}<i/><Clock3/>{clock(s.estimated_duration)}</div>
 <div className="row bottom"><small title={new Date(s.updated_at).toLocaleString()}>{ago(s.updated_at)}</small>
 <button className="icon end edit" title={t('Edit script','تعديل النص')} onClick={edit}><Pencil/></button><button className="icon present" title={t('Present','تقديم')} onClick={e=>{e.stopPropagation();present(s)}}><Play fill="currentColor"/></button><button className="icon present" title={t('Record video','تسجيل فيديو')} onClick={e=>{e.stopPropagation();present(s,'video')}}><Video/></button></div>
 </article>
}
export function Library({query}:{query:string}){
 const {scripts,folder,folders,page,refresh,sessions,reports,prefs,put,save}=useStudio()
 const home=page==='Dashboard'&&!query
 const [modal,open]=useState(''),[sort,sortBy]=useState('edited'),[filter,toggle]=useState(false),[tag,setTag]=useState(''),[language,L]=useState(''),[fav,F]=useState(false)
 const file=useRef<HTMLInputElement>(null),[over,O]=useState(false),[busy,B]=useState(false)
 async function importFiles(files:File[]){
 if(!files.length||busy)return
 B(true)
 const added:Script[]=[],failed:string[]=[]
 try{
 for(const f of files){
 const form=new FormData();form.set('file',f)
 try{let s=await api<Script>('/import','POST',form);if(folder)s=await save({...s,folder_id:folder});added.push(s)}
 catch(e){failed.push(f.name+': '+(e instanceof Error?e.message:e))}
 }
 if(added.length)await refresh()
 }finally{B(false)}
 if(failed.length)notify((added.length?added.length+t(' imported. ',' تم استيرادها. '):'')+t('Not imported: ','لم يتم استيراد: ')+failed.join(' · '))
 else if(added.length>1)notify(added.length+t(' scripts imported',' نصوص تم استيرادها'))
 if(added.length===1&&files.length===1)go('Editor',added[0])
 }
 const dragging=(e:React.DragEvent)=>e.dataTransfer.types.includes('Files')
 const last=scripts.filter(s=>s.last_read).sort((a,b)=>b.last_read!.localeCompare(a.last_read!))[0]
 const main=last||scripts[0],folderItem=folders.find(f=>f.id===folder)
 const filtered=scripts.filter(s=>(!folder||s.folder_id===folder)&&(!(page==='Favourites'||fav)||s.is_favourite)&&(!language||s.language===language)&&(!tag||s.tags.includes(tag))&&[s.title,s.plain_text,...s.tags].join(' ').toLowerCase().includes(query.toLowerCase()))
 if(sort==='title')filtered.sort((a,b)=>a.title.localeCompare(b.title))
 if(sort==='duration')filtered.sort((a,b)=>b.word_count-a.word_count)
 if(sort==='read')filtered.sort((a,b)=>(b.last_read||'').localeCompare(a.last_read||''))
 const list=prefs.layout==='list'
 const reading=sessions.filter(r=>r.wpm>0)
 return <div className="wrap" onDragOver={e=>{if(dragging(e)){e.preventDefault();O(true)}}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))O(false)}} onDrop={e=>{if(!dragging(e))return;e.preventDefault();O(false);importFiles([...e.dataTransfer.files])}}>
 {over&&<div className="dropzone"><Upload/>{t('Drop to import · TXT, Markdown, HTML, PDF, Word','أفلت للاستيراد · TXT وMarkdown وHTML وPDF وWord')}</div>}
 <div className="row between pagehead"><h1>{query?t('Search results','نتائج البحث'):home?t('Dashboard','لوحة التحكم'):folderItem?.name||(page==='Favourites'?t('Favourites','المفضلة'):t('Script library','مكتبة النصوص'))}</h1>
 <div className="row actions">
 {folderItem&&<button title={t('Remove folder','حذف المجلد')} className="icon" onClick={()=>open('folder')}><Trash2/></button>}
 <Button disabled={busy} onClick={()=>file.current?.click()}><Upload/>{busy?t('Importing…','جارٍ الاستيراد'):t('Import','استيراد')}</Button>
 <input type="file" multiple ref={file} hidden accept=".txt,.md,.markdown,.htm,.html,.pdf,.docx" onChange={e=>{const files=[...e.target.files||[]];e.target.value='';importFiles(files)}}/>
 <Button variant="primary" onClick={()=>createScript()}><Plus/>{t('New script','نص جديد')}</Button>
 </div></div>
 {home&&main&&<motion.section className="hero" initial={{opacity:0.6}} animate={{opacity:1}}>
 <Artwork/><div className="relative"><div className="eyebrow row"><AudioLines/>{last?t('Continue session','متابعة الجلسة'):t('Ready to present','جاهز للتقديم')}</div>
 <h2 dir="auto">{main.title}</h2>
 <div className="meta"><Globe2/>{lang(main.language)}<i/><FileText/>{main.word_count} {t('words','كلمة')}<i/><Clock3/>{clock(main.estimated_duration)}</div>
 {last&&<progress max={main.word_count||1} value={main.last_reading_position}/>}
 <div className="row"><Button variant="primary" onClick={()=>present(main)}><Play fill="currentColor"/>{last?t('Resume session','متابعة الجلسة'):t('Open studio','فتح الاستوديو')}</Button><Button className="heroEdit" onClick={()=>present(main,'video')}><Video/>{t('Record video','تسجيل فيديو')}</Button><Button className="heroEdit" onClick={()=>go('Editor',main)}><Pencil/>{t('Edit script','تعديل النص')}</Button></div>
 </div></motion.section>}
 <div className="row sectionhead">
 <h2>{home?t('Recent scripts','النصوص الأخيرة'):filtered.length+' '+t('scripts','نص')}</h2>
 {home&&<button className="link row" onClick={()=>go('Library')}>{t('View all','عرض الكل')} <ArrowRight/></button>}
 <div className="row end"><button className={'icon '+(filter||fav||tag||language?'active':'')} title={t('Filter and sort','تصفية وترتيب')} onClick={()=>toggle(!filter)}><Filter/></button><div className="switch"><button title={t('Grid','شبكة')} className={!list?'on':''} onClick={()=>put('/settings',{layout:'grid'})}><Grid2X2/></button><button title={t('List','قائمة')} className={list?'on':''} onClick={()=>put('/settings',{layout:'list'})}><LayoutList/></button></div></div>
 </div>
 {filter&&<div className="row flex-wrap mb-4"><select value={sort} onChange={e=>sortBy(e.target.value)}><Options values={{edited:t('Last edited','آخر تعديل'),read:t('Last presented','آخر عرض'),title:t('Title','العنوان'),duration:t('Duration','المدة')}}/></select>
 <select value={tag} onChange={e=>setTag(e.target.value)}><option value="">{t('All tags','الوسوم')}</option><Options values={[...new Set(scripts.flatMap(s=>s.tags))]}/></select>
 <select value={language} onChange={e=>L(e.target.value)}><option value="">{t('All languages','كل اللغات')}</option><Options values={[...new Set(scripts.map(s=>s.language))]}/></select>
 <button title={t('Favourites','المفضلة')} className={'icon '+(fav?'star':'')} onClick={()=>F(!fav)}><Star/></button></div>}
 <div className={list?'cards list':'cards'}>{filtered.slice(0,home?6:undefined).map(s=><Card key={s.id} s={s} remove={()=>open(s.id)}/>)}</div>
 {!filtered.length&&<div className="empty"><BookOpen/>{t('No scripts here yet','لا توجد نصوص هنا')}</div>}
 {home&&<><h2 className="mt-8 mb-4">{t('Studio activity','نشاط الاستوديو')}</h2><div className="stats">{[[scripts.length,t('Total scripts','عدد النصوص')],[clock(sessions.reduce((a,s)=>a+s.elapsed,0)),t('Reading time','وقت القراءة')],[reports.length,t('Rehearsals','التدريبات')],[Math.round(reading.reduce((a,s)=>a+s.wpm,0)/(reading.length||1)),t('Average WPM','متوسط السرعة')]].map(([v,k])=><div key={k}><b>{v}</b>{k}</div>)}</div>
 {reports.slice(0,3).map(r=><button className="line" key={r.id} onClick={()=>go('Reports')}>{r.metrics.title} · {ago(r.created_at)}</button>)}</>}
 {modal&&<Modal title={modal==='folder'?t('Remove folder and keep scripts?','حذف المجلد والاحتفاظ بالنصوص؟'):t('Delete this script and its versions?','حذف النص وإصداراته؟')} close={()=>open('')}><Button variant="danger" onClick={async()=>{await api(modal==='folder'?'/folders/'+folder:'/scripts/'+modal,'DELETE');await refresh();open('');if(modal==='folder')go('Library')}}><Trash2/>{t('Delete','حذف')}</Button></Modal>}
 </div>
}
