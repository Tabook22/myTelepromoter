import {useEffect,useState,useRef,lazy,Suspense} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutDashboard,Files,Star,MonitorPlay,Mic,AudioLines,Sparkles,Settings,PanelLeft,Menu,Search,Zap,Plus,Folder as FolderIcon,ChevronDown,LogOut,X,Play,Globe,ChevronRight,Boxes,Video,Smartphone} from 'lucide-react'
import {api,useStudio,state,Button,Field,Options,go,t,createScript,Modal,notify,languages,present} from './shared'
import {Library} from './Library'
import './style.css'
import {SpeechSettings} from './speech/Speech'
import {Reports} from './Reports'
import {cacheLibrary,clearLibrary,permitted} from './offline'
import {Providers} from './ai/Providers'
import {Shortcuts} from './reader/Display'
const Output=lazy(()=>import('./reader/Broadcast').then(m=>({default:m.Output})))
const PhoneLink=lazy(()=>import('./Phone').then(m=>({default:m.PhoneLink})))
const Pair=lazy(()=>import('./Phone').then(m=>({default:m.Pair})))
const Studio=lazy(()=>import('./reader/Studio'))
const Editor=lazy(()=>import('./Editor').then(m=>({default:m.Editor})))
function Login(){
 const [reg,R]=useState(false)
 return <main className="login"><form className="box" onSubmit={async e=>{e.preventDefault();await api('/auth/'+(reg?'register':'login'),'POST',Object.fromEntries(new FormData(e.currentTarget)));await state().load()}}>
 <img width="44" src="/logo.svg"/><h1>PromptFlow Studio</h1>
 {reg&&<Field label={t('Name','الاسم')}><input name="name" required/></Field>}
 <Field label={t('Email','البريد الإلكتروني')}><input type="email" name="email" required/></Field>
 <Field label={t('Password (10+ characters)','كلمة المرور (١٠ أحرف على الأقل)')}><input name="password" type="password" minLength={10} required/></Field>
 {reg&&<Field label={t('Server invitation','رمز الدعوة')}><input type="password" name="invite" required/></Field>}
 <Button variant="primary">{reg?t('Register','تسجيل'):t('Sign in','دخول')}</Button>
 <button type="button" className="link" onClick={()=>R(!reg)}>{reg?t('Back to sign in','تسجيل الدخول'):t('Create an account','إنشاء حساب')}</button>
 <button type="button" onClick={()=>state().set({prefs:{ui:t('ar','en')}})}>{t('العربية','English')}</button></form></main>
}
function SettingsPage(){
 const {put,prefs,user}=useStudio()
 return <div className="wrap"><h1>{t('Settings','الإعدادات')}</h1><div className="box mt-6 max-w-2xl">
 <h2>{t('General','عام')}</h2>
 <Field label={t('Interface language','لغة الواجهة')}><select value={prefs.ui||'en'} onChange={e=>put('/settings',{ui:e.target.value})}><Options values={{en:'English',ar:'العربية'}}/></select></Field>
 <Field label={t('Default script language','لغة النص الافتراضية')}><select value={prefs.language||'en-US'} onChange={e=>put('/settings',{language:e.target.value})}><Options values={languages}/></select></Field>
 <h2>{t('Appearance','المظهر')}</h2>
 <Field label={t('Theme','السمة')}><select value={prefs.theme||'dark'} onChange={e=>put('/settings',{theme:e.target.value})}><Options values={{dark:t('Dark','داكن'),light:t('Light','فاتح'),contrast:t('High contrast','تباين عالٍ'),custom:t('Custom','مخصص')}}/></select></Field>
 {prefs.theme==='custom'&&['accent','bg','panel','fg'].map(k=><Field key={k} label={k}><input type="color" defaultValue={prefs[k]} onBlur={e=>put('/settings',{[k]:e.target.value})}/></Field>)}
 <Shortcuts/>
 {user?.email!=='@local'&&<label className="row"><input type="checkbox" defaultChecked={!!permitted(user)} onChange={async e=>{if(e.target.checked){localStorage.setItem('pf-device',user!.id);await cacheLibrary(state())}else{localStorage.removeItem('pf-device');await clearLibrary()}}}/>{t('Store scripts offline on this trusted device. Anyone using this browser profile can read them offline.','حفظ النصوص على هذا الجهاز الموثوق. يمكن لمستخدمي المتصفح قراءتها دون اتصال.')}</label>}
 {user?.email!=='@local'&&<Button onClick={async()=>{await api('/auth/logout','POST');localStorage.removeItem('pf-device');await clearLibrary();location.reload()}}><LogOut/>{t('Sign out','خروج')}</Button>}
 </div></div>
}
function Workspace(){
 const {scripts,folders,user,selected,page,folder,refresh,put,offline}=useStudio()
 const [small,B]=useState(false),[mobile,M]=useState(false),[q,Q]=useState(''),[modal,show]=useState(''),[quick,T]=useState('')
 const search=useRef<HTMLInputElement>(null)
 const current=scripts.find(s=>s.id===selected)
 function quickStart(prompter:'text'|'video'){show('');state().set({prompter});createScript(quick,'Studio',quick.trim().slice(0,40));T('')}
 
 
 useEffect(()=>{const shortcut=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search.current?.focus()}};window.addEventListener('keydown',shortcut);return()=>window.removeEventListener('keydown',shortcut)},[])
 useEffect(()=>{if(location.hash==='#phone')show('phone')},[])
 useEffect(()=>{M(false);if(!['Dashboard','Library','Favourites'].includes(page))Q('')},[page,folder])
 const nav=(key:string,name:string,I:typeof Files,count?:number)=> <button key={key} className={'nav '+(!folder&&page===key?'selected':'')} title={name} onClick={()=>{M(false);Q('');if(['Studio','Video','Rehearsal','Assistant','phone'].includes(key)){show(key)}else go(key)}}><I/><span>{name}</span>{count!==undefined&&<small>{count}</small>}</button>
 if(current&&['Studio','Rehearsal'].includes(page)) return <Suspense fallback={<div className="empty">…</div>}><Studio s={current} rehearsal={page==='Rehearsal'}/></Suspense>
 return <div className={'layout '+(small?'slim ':'')+(mobile?'open':'')}>
 {mobile&&<div className="scrim" onClick={()=>M(false)}/>}
 <aside><div className="brand"><img src="/logo.svg" alt=""/><strong>Prompt<span>Flow</span><em>STUDIO</em></strong><button title={t('Collapse sidebar','طي القائمة')} className="icon end" onClick={()=>{B(!small);M(false)}}><PanelLeft/></button></div>
 <nav>
 <h4>{t('Workspace','مساحة العمل')}</h4>
 {nav('Dashboard',t('Dashboard','لوحة التحكم'),LayoutDashboard)}
 {nav('Library',t('Script library','مكتبة النصوص'),Files,scripts.length)}
 {nav('Favourites',t('Favourites','المفضلة'),Star)}
 {nav('Studio',t('Text prompter','ملقّن نصي'),MonitorPlay)}
 {nav('Video',t('Video prompter','ملقّن فيديو'),Video)}
 {['localhost','127.0.0.1'].includes(location.hostname)&&nav('phone',t('Film with phone','التصوير بالهاتف'),Smartphone)}
 {nav('Reports',t('Rehearsals','التدريبات'),AudioLines)}
 {nav('Assistant',t('AI assistant','المساعد الذكي'),Sparkles)}
 <div className="divider"/>
 <h4>{t('Folders','المجلدات')}<button className="icon end" title={t('New folder','مجلد جديد')} onClick={()=>show('folder')}><Plus/></button></h4>
 {folders.map(f=><button className={'nav '+(folder===f.id?'selected':'')} key={f.id} title={f.name} onClick={()=>{Q('');go('Library',undefined,f.id);M(false)}}><FolderIcon style={{color:f.color}} fill={f.color+'22'}/><span>{f.name}</span></button>)}
 </nav>
 <div className="lower">
 {nav('Providers',t('AI providers','مزودو الذكاء'),Boxes)}
 {nav('Speech',t('Speech recognition','التعرف على الكلام'),Mic)}
 {nav('Settings',t('Settings','الإعدادات'),Settings)}
 <button className="identity row" onClick={()=>go('Settings')}><b>{user?.name.split(' ').slice(0,2).map((n:string)=>n[0]).join('')}</b><span>{user?.name}<small>{user?.email==='@local'?t('Local workspace','مساحة محلية'):user?.email}</small></span><ChevronRight className="end"/></button>
 </div></aside>
 <main><header className="row">
 <button aria-label="Menu" className="icon hamburger" onClick={()=>M(true)}><Menu/></button>
 <label className="search row"><Search/><input ref={search} placeholder={t('Search scripts…','ابحث في النصوص…')} value={q} onChange={e=>{Q(e.target.value);if(page!=='Library'||folder)go('Library')}}/>{q?<button onClick={()=>Q('')}><X/></button>:<kbd>Ctrl K</kbd>}</label>
 <button className="row shortcut end" onClick={()=>show('quick')}><Zap/>{t('Quick prompt','عرض سريع')}</button><div className="vertical"/>
 <button className="row locale" onClick={()=>put('/settings',{ui:t('ar','en')})}><Globe/>{t('EN','عربي')}<ChevronDown/></button>
 </header>
 {offline&&<div className="offline">{t('Offline · saved on this device','غير متصل · محفوظ على هذا الجهاز')} <button className="link" onClick={()=>location.reload()}>{t('Reconnect and sync','اتصال ومزامنة')}</button></div>}
 <Suspense fallback={<div className="empty">…</div>}>
 {current&&['Editor','Assistant'].includes(page)?<Editor key={current.id} s={current} assistant={page==='Assistant'}/>:
 page==='Reports'?<Reports/>:page==='Providers'?<Providers/>:page==='Speech'?<SpeechSettings/>:page==='Settings'?<SettingsPage/>:
 <Library key={page+folder} query={q}/>}
 </Suspense>
 </main>
 {modal==='folder'?<Modal title={t('New folder','مجلد جديد')} close={()=>show('')}><form className="row" onSubmit={async e=>{e.preventDefault();const f=await api('/folders','POST',Object.fromEntries(new FormData(e.currentTarget)));await refresh();show('');go('Library',undefined,f.id)}}><input type="color" name="color" defaultValue="#2dd4bf"/><input className="min-w-0 flex-1" name="name" required placeholder={t('Folder name','اسم المجلد')}/><Button variant="primary">{t('Create','إنشاء')}</Button></form></Modal>:
 modal==='phone'?<Modal title={t('Film with your phone','التصوير بهاتفك')} close={()=>{history.replaceState(null,'',location.pathname);show('')}}><Suspense fallback={<div className="empty">…</div>}><PhoneLink/></Suspense></Modal>:
 modal==='quick'?<Modal title={t('Quick prompt','عرض سريع')} close={()=>show('')}><textarea dir="auto" rows={9} placeholder={t('Paste your script here…','الصق نصك هنا…')} value={quick} onChange={e=>T(e.target.value)}/><Button className="mt-4" variant="primary" disabled={!quick.trim()} onClick={()=>quickStart('text')}><Play/>{t('Save and present','حفظ وتقديم')}</Button><Button className="mt-4 ms-2" disabled={!quick.trim()} onClick={()=>quickStart('video')}><Video/>{t('Save and record video','حفظ وتسجيل فيديو')}</Button></Modal>:
 modal&&<Modal title={t('Choose a script','اختر نصًا')} close={()=>show('')}>{modal==='Assistant'&&<Button onClick={()=>{show('');createScript('','Assistant')}}><Plus/>{t('New script','نص جديد')}</Button>}{scripts.map(s=><button className="line" key={s.id} onClick={()=>{show('');if(modal==='Studio'||modal==='Video')present(s,modal==='Video'?'video':'text');else go(modal,s)}}>{s.title}</button>)}{!scripts.length&&<button className="line" onClick={()=>show('quick')}>{t('Quick prompt','عرض سريع')}</button>}</Modal>}
 </div>
}
function App(){
 const {load,prefs,user,notice,offline}=useStudio()
 useEffect(()=>{load();const onError=(e:PromiseRejectionEvent)=>notify(e.reason);window.addEventListener('unhandledrejection',onError);return()=>window.removeEventListener('unhandledrejection',onError)},[])
 useEffect(()=>{const root=document.documentElement;root.dir=t('ltr','rtl');root.lang=t('en','ar');root.dataset.theme=prefs.theme||'dark';for(const key of ['bg','panel','fg','accent'])root.style.setProperty('--'+key,prefs.theme==='custom'?prefs[key]||'':'')},[prefs])
 return <>{user?<Workspace/>:user===null?<Login/>:<div className="empty">{offline?<Button onClick={load}>Reconnect</Button>:'…'}</div>}{notice&&<div role="status" className="toast" onClick={()=>state().set({notice:''})}>{notice}</div>}</>
}
// The saved copy opens first. When a newer one takes over right after opening, show it straight away
if(navigator.serviceWorker?.controller)navigator.serviceWorker.addEventListener('controllerchange',()=>{if(performance.now()<15000&&['Dashboard','Library'].includes(state().page))location.reload()},{once:true})
createRoot(document.getElementById('root')!).render(/^#(presenter|remote)\//.test(location.hash)?<Suspense><Output/></Suspense>:location.hash.startsWith('#pair/')?<Suspense><Pair/></Suspense>:<App/>)
