import {useState,useRef,useEffect,useMemo} from 'react'
import {ArrowLeft,Play,Pause,RotateCcw,SkipForward,SkipBack,Maximize,FlipHorizontal,Settings2,Minus,Plus,Mic,Monitor,EyeOff,ListTree,X,Video,Type,Camera as CameraIcon,Square,Film} from 'lucide-react'
import {Script,Button,Field,api,state,go,notify,t,clock,Options} from '../shared'
import {parse,adjacent,clamp,pausesAfter,fitSpeed,keys,Display,defaults,videoDefaults,Mode} from './script'
import {Screen,speakerColors} from './Screen'
import {DisplayPanel,ShortcutHelp} from './Display'
import './reader.css'
import {cacheLibrary,permitted} from '../offline'
import {useBroadcast,Connections} from './Broadcast'
import {useVoice} from '../speech/Speech'
import {useFollow} from '../speech/useFollow'
import {useCamera,Preview,CameraPanel,Review} from './Camera'
import {shotDefaults,Shot} from './recording'
import {BoxFrame,MiniText,TextPanel,boxStyle} from './TextBox'
import type {Box} from './box'

export default function Studio({s:initial,rehearsal}:{s:Script,rehearsal:boolean}){
 const [s,setScript]=useState(initial)
 const book=useMemo(()=>parse(s),[s]),words=book.words,n=words.length
 const [kind,setKind]=useState<'text'|'video'>(rehearsal?'text':state().prompter),video=kind==='video'
 // Each type remembers its own look: big text on a plain screen, small text near the lens over the camera
 const [looks,C]=useState<Record<'text'|'video',Display>>(()=>{const {display,displayVideo}=state().prefs,small=innerWidth<700,now={speaker:'',live:false,direction:s.direction}
 return {text:{...defaults,...(small?{size:32,width:90}:{}),...display,...now},video:{...videoDefaults,...(small?{size:27,width:90}:{}),...displayVideo,...now}}})
 const cfg=looks[kind]
 const [shot,setShot]=useState<Shot>(()=>({...shotDefaults,...state().prefs.video}))
 const film=(patch:Partial<Shot>)=>setShot(prev=>({...prev,...patch}))
 const [tall,setTall]=useState(innerHeight>innerWidth),[mini,setMini]=useState(false),view=useState(0)[1]
 useEffect(()=>{const turn=()=>{setTall(innerHeight>innerWidth);view(n=>n+1)};window.addEventListener('resize',turn);return()=>window.removeEventListener('resize',turn)},[])
 const box=shot.box[tall?'tall':'wide'],setBox=(b:Box)=>setShot(prev=>({...prev,box:{...prev.box,[tall?'tall':'wide']:b}}))
 const away=video&&mini
 const cam=useCamera(video,shot,s.title,()=>{play(false);P('review')}),filming=cam.status!=='idle',armed=useRef(false)
 const [mode,M]=useState<Mode>(()=>state().prefs.mode||'follow'),[playing,play]=useState(false),[count,K]=useState(0),[panel,P]=useState(''),[pinned,Pin]=useState(false),[hidden,H]=useState(false)
 const start=clamp(rehearsal||s.last_reading_position>=n-1?0:s.last_reading_position,0,Math.max(0,n-1))
 const [position,A]=useState(start),[elapsed,E]=useState(0)
 const pos=useRef(start),elapsedMs=useRef(0),touch=useRef(0),idle=useRef(0),closed=useRef(false)
 // A [PAUSE] cue being held at steady speed
 const rest=useRef<{index:number,ms:number}|null>(null),[resting,showRest]=useState(0)
 const index=Math.min(n-1,Math.floor(position)),word=words[index]
 const avg=elapsed?Math.min(999,Math.round(Math.max(0,position-start)*60/elapsed)):0
 const remaining=Math.max(0,n-position)
 const pausing=mode==='auto'&&cfg.pauses
 const pausesLeft=pausing?pausesAfter(book,resting?index+1:position)+resting:0
 const timeLeft=remaining*60/(mode==='auto'&&!cfg.pps?cfg.wpm:avg||cfg.wpm)+pausesLeft
 const update=(patch:Partial<Display>)=>C(prev=>({...prev,[kind]:{...prev[kind],...patch}}))
 const move=(v:number)=>{rest.current=null;pos.current=clamp(v,0,Math.max(0,n-.001));A(pos.current)}
 function jump(v:number){move(v);voice.engine.reset(Math.max(0,Math.floor(pos.current)));if(!pinned&&panel!=='connections')P('')}
 const skip=(delta:number,key:'sentence'|'para'='sentence')=>jump(adjacent(words,index,key,delta))
 const consent=useRef(false)
 function authorize(){if(consent.current)return true
 const local=state().speech.engine==='local'
 consent.current=confirm(local?t('Allow microphone audio to be processed by your own server?','السماح بمعالجة الصوت على خادمك؟'):t('Allow microphone access? Audio may be sent to the browser vendor or the configured cloud transcription provider.','السماح بالميكروفون؟ قد يتم إرسال الصوت لمزود المتصفح أو مزود النسخ السحابي.'))
 return consent.current}
 // What the person picked. A missing microphone changes the mode for now, not this choice
 const chosen=useRef(mode)
 function changeMode(m:Mode){if(m==='voice'&&playing&&!authorize())return;M(m);chosen.current=m;K(0)}
 function toggle(){if(count||playing){armed.current=false;play(false);K(0);return}if(!n||mode==='voice'&&!authorize())return;if(position>=n-.01)jump(0);if(cfg.countdown&&elapsedMs.current===0)K(cfg.countdown);else play(true)}
 function record(){
 if(!video)return
 if(filming){cam.stop();play(false);return}
 if(count){toggle();return}
 if(!cam.stream){notify(t('The camera is not ready','الكاميرا غير جاهزة'));return}
 if(mode==='voice'&&!authorize())return
 if(n&&index>=n-1)jump(0)
 play(false);P('');armed.current=true
 if(cfg.countdown)K(cfg.countdown);else begin()
 }
 function begin(){if(armed.current){armed.current=false;if(!cam.start(pos.current))return}if(n)play(true)}
 function switchTo(next:'text'|'video'){if(filming||next===kind)return;armed.current=false;K(0);play(false);P('');setKind(next);state().set({prompter:next})}
 function restart(){jump(0);velocity.current=0;K(0);play(false);elapsedMs.current=0;E(0)}
 function full(){if(document.fullscreenElement)document.exitFullscreen().catch(notify);else if(document.fullscreenEnabled)document.documentElement.requestFullscreen().catch(notify);else {H(true);notify(t('Use Add to Home Screen for full screen','أضف التطبيق للشاشة الرئيسية'))}}
 const wpm=(delta:number)=>update({wpm:clamp(cfg.wpm+delta,20,450),pps:0})
 function fit(seconds:number){
 const ideal=fitSpeed(remaining,pausesLeft,seconds),speed=clamp(ideal??450,20,450)
 update({wpm:speed,pps:0})
 notify(ideal===speed?speed+t(' words per minute',' كلمة في الدقيقة'):t('That time is out of reach. Set to the closest speed: ','لا يمكن بلوغ هذه المدة. أقرب سرعة: ')+speed)
 }
 const size=(delta:number)=>update({size:clamp(cfg.size+delta,16,200)})
 const actions:Record<string,()=>void>={question:()=>jump(book.questions.find(q=>q>index)??book.questions[0]??index),play:toggle,faster:()=>wpm(5),slower:()=>wpm(-5),previous:()=>skip(-1),next:()=>skip(1),back:()=>skip(-1,'para'),forward:()=>skip(1,'para'),begin:()=>jump(0),end:()=>jump(n-1),fullscreen:full,mirror:()=>update({mirror:!cfg.mirror}),voice:()=>changeMode(mode==='voice'?'manual':'voice'),restart,hide:()=>H(!hidden),exit:()=>panel?P(''):exit(),record,help:()=>P(panel==='help'?'':'help'),larger:()=>size(2),smaller:()=>size(-2)}
 const latest=useRef(actions);latest.current=actions
 const startNow=useRef(begin);startNow.current=begin
 useEffect(()=>{const map={...keys,...state().prefs.keys}
 const onKey=(e:KeyboardEvent)=>{if(e.defaultPrevented||document.querySelector('[role=dialog]')||(e.key!=='Escape'&&(e.target as HTMLElement).closest('input,textarea,select,[contenteditable]'))||e.metaKey||e.ctrlKey||e.altKey)return
 const action=Object.keys(map).find(k=>map[k]===e.key||map[k]===e.key.toLowerCase())
 if(action){e.preventDefault();latest.current[action]?.()}}
 // A slider keeps the focus after it is dragged and would swallow the shortcuts
 const release=()=>{const el=document.activeElement;if(el instanceof HTMLInputElement&&el.type==='range')el.blur()}
 window.addEventListener('keydown',onKey);window.addEventListener('pointerup',release)
 return()=>{window.removeEventListener('keydown',onKey);window.removeEventListener('pointerup',release)}},[])
 const pointed=useRef(false)
 useEffect(()=>{if(!count)return
 if(cfg.beep&&window.AudioContext){const ctx=new AudioContext(),o=ctx.createOscillator(),gain=ctx.createGain();gain.gain.value=.06;o.connect(gain).connect(ctx.destination);o.start();o.stop(ctx.currentTime+.09);o.onended=()=>ctx.close()}
 const id=setTimeout(()=>{K(count-1);if(count===1)startNow.current()},1000);return()=>clearTimeout(id)},[count])
 useEffect(()=>{let lock:WakeLockSentinel|undefined,off=false
 async function acquire(){if(cfg.awake&&'wakeLock' in navigator&&document.visibilityState==='visible'){try{lock=await navigator.wakeLock.request('screen');if(off)lock.release()}catch{if(!state().notice)notify(t('Wake lock unavailable','تعذر إبقاء الشاشة مضاءة'))}}}
 acquire();document.addEventListener('visibilitychange',acquire);return()=>{off=true;lock?.release();document.removeEventListener('visibilitychange',acquire)}},[cfg.awake])
 const velocity=useRef(0)
 const follow=useFollow(mode==='follow'&&playing,cfg.hold,cfg.sensitivity,()=>video?cam.track():undefined,reason=>{notify(reason);M('auto')})
 useEffect(()=>{let id=0,last=performance.now(),paint=0
 const frame=(time:number)=>{
 const dt=Math.min(80,time-last);last=time
 if(playing)elapsedMs.current+=dt
 const auto=mode==='auto'
 // Follow: pick up at once with the voice and ease to rest when it stops
 if(mode==='follow')velocity.current=playing&&!away?clamp(velocity.current+(follow.now.current?dt/150:-dt/250),0,1):0
 else velocity.current=auto?(cfg.ramp?clamp(velocity.current+(playing&&!away?1:-1)*dt/(1000*cfg.ramp),0,1):Number(playing&&!away)):0
 if(rest.current&&!pausing)rest.current=null
 if(rest.current){
 if(playing&&!away&&(rest.current.ms-=dt)<=0){pos.current=rest.current.index;rest.current=null}
 }else if(velocity.current&&n){
 const pixels=(document.querySelector('.script')?.clientHeight||1)/n
 const rate=cfg.pps?cfg.pps/Math.max(1,pixels):cfg.wpm/60
 const next=Math.min(n-.001,pos.current+dt*.001*rate*velocity.current)
 const nextWord=words[Math.floor(next)]
 const stop=pausing?book.pauses.find(p=>p.index>pos.current&&p.index<=next):undefined
 if(stop){pos.current=stop.index-.001;rest.current={index:stop.index,ms:stop.seconds*1000}}
 else if(cfg.speaker&&nextWord?.speaker&&nextWord.speaker!==cfg.speaker){pos.current=next;velocity.current=0;play(false)}
 else pos.current=next
 if(next>=n-.001){velocity.current=0;play(false)}
 }
 if(time-paint>10){paint=time;A(pos.current);E(Math.floor(elapsedMs.current/1000));showRest(rest.current?Math.ceil(rest.current.ms/1000):0)}
 id=requestAnimationFrame(frame)}
 id=requestAnimationFrame(frame);return()=>cancelAnimationFrame(id)
 },[playing,cfg,mode,n,away,book])
 const revealed=useRef(0)
 const reveal=()=>H(was=>{if(was)revealed.current=performance.now();return false})
 useEffect(()=>{if(!cfg.hide||!playing||panel)return;const reset=(e?:Event)=>{if((e?.target as Element|null)?.closest?.('.recBar,.miniText'))return;reveal();clearTimeout(idle.current);idle.current=window.setTimeout(()=>H(true),3000)};reset();window.addEventListener('pointermove',reset);window.addEventListener('pointerdown',reset);return()=>{clearTimeout(idle.current);window.removeEventListener('pointermove',reset);window.removeEventListener('pointerdown',reset);reveal()}},[cfg.hide,playing,panel])
 function wheel(delta:number){if(!n)return
 if(mode==='auto'){play(false);velocity.current=0}
 const height=document.querySelector('.script')?.clientHeight||1
 jump(pos.current+delta*n/height*(cfg.flip!==cfg.rotate?-1:1))}
 function metrics(){
 const {seen,...measures}=voice.stats.current
 return {title:s.title,script_id:s.id,coverage:Math.round(100*(measures.spokenMs?seen.size:position)/Math.max(n,1)),wpm:avg,elapsed,target:s.target,...measures}
 }
 const payload=()=>({script_id:s.id,position:Math.max(0,index),elapsed:elapsedMs.current/1000,wpm:avg,mode,metrics:rehearsal?metrics():null})
 const latestData=useRef(payload);latestData.current=payload
 useEffect(()=>{const persist=()=>{if(!closed.current)navigator.sendBeacon('/api/sessions',new Blob([JSON.stringify(latestData.current())],{type:'application/json'}))};window.addEventListener('pagehide',persist);return()=>window.removeEventListener('pagehide',persist)},[])
 // Keep the look as it is changed, so closing the tab does not lose it
 const look=()=>({display:looks.text,displayVideo:looks.video,video:shot})
 const first=useRef(true)
 useEffect(()=>{if(first.current){first.current=false;return}const id=setTimeout(()=>{if(!closed.current)state().put('/settings',look()).catch(()=>{})},900);return()=>clearTimeout(id)},[looks,shot])
 async function exit(){
 if(closed.current)return
 if(filming){cam.stop();return}
 if(cam.unsaved&&!confirm(t('Leave without saving your recordings? They will be lost.','المغادرة دون حفظ التسجيلات؟ ستفقدها.')))return
 closed.current=true;play(false)
 if(document.fullscreenElement)document.exitFullscreen().catch(notify)
 try{if(state().offline)throw new TypeError('Offline')
 await api('/sessions','POST',payload());await state().put('/settings',{...look(),...(chosen.current==='manual'?{}:{mode:chosen.current})});await state().refresh()}catch(e){
 if(e instanceof TypeError&&permitted(state().user)){
 const saved={...payload(),pending:true,id:crypto.randomUUID(),created_at:new Date().toISOString()}
 state().set({offline:true,sessions:[saved,...state().sessions],reports:rehearsal?[saved,...state().reports]:state().reports,scripts:state().scripts.map(x=>x.id===s.id?{...x,last_read:saved.created_at,last_reading_position:index}:x)})
 await cacheLibrary(state())
 }else notify(e)
 }
 go(rehearsal?'Reports':'Dashboard')
 }
 const voice=useVoice(book,mode==='voice'&&playing,s.language,cfg.speaker,index,move,()=>play(false),video?cam.track:undefined)
 const {speaking,level,matched,confidence}=voice.info
 const session=useBroadcast(s,{position,playing,elapsed,remaining,total:n,wpm:cfg.wpm,mode,count,cfg,prompter:kind,recording:filming,tracking:mode==='follow'?follow.speaking?'Speaking':'Waiting':mode==='voice'?speaking?Math.round(confidence*100)+'%':'Listening':''},actions,next=>{setScript(next);move(Math.min(pos.current,Math.max(0,parse(next).words.length-1)))})
 return <div className={'studio '+kind+' '+(cfg.cursor&&hidden?'noCursor':'')} style={{background:video?'#000':cfg.bg}}>
 {video&&<Preview stream={cam.stream} error={cam.error} selfie={shot.selfie} fill={shot.fill} retry={cam.retry}/>}
 <div className="stage" onWheel={e=>wheel(e.deltaY)} onTouchStart={e=>touch.current=e.touches[0].clientY} onTouchMove={e=>{wheel(touch.current-e.touches[0].clientY);touch.current=e.touches[0].clientY}} onClickCapture={e=>{if(hidden||performance.now()-revealed.current<500){e.stopPropagation();H(false)}}} onClick={()=>{if(!pinned&&panel!=='connections')P('')}}>
 {!away&&<div className={video?'textBox':undefined} style={video?boxStyle(box):undefined}><Screen book={book} cfg={cfg} position={position} freeze={mode==='voice'&&playing&&!speaking} jump={jump} rate={mode==='auto'||mode==='follow'?cfg.wpm:0} back={video?`color-mix(in srgb, ${shot.back} ${shot.shade}%, transparent)`:undefined}/></div>}
 {!n&&<div className="empty">{t('Add some words before presenting','أضف نصًا قبل العرض')}<Button onClick={()=>go('Editor',s)}>{t('Edit script','تعديل النص')}</Button></div>}</div>
 {count>0&&<button onClick={toggle} className="count">{count}</button>}
 {away?<MiniText box={box} restore={()=>setMini(false)}/>:video&&!hidden&&!count&&!cam.error&&<BoxFrame box={box} change={setBox} bigger={actions.larger} smaller={actions.smaller} styling={panel==='text'} style={()=>P(panel==='text'?'':'text')} minimize={()=>{setMini(true);P('')}}/>}
 {!hidden&&<><div className="topbar row">
 <button title={t('Exit studio','خروج')} className="icon" onClick={exit}><ArrowLeft/></button><strong>{s.title}</strong>
 {rehearsal&&<small className="active">{t('Rehearsal','تدريب')}</small>}
 {!rehearsal&&<div className="switch end" role="group" aria-label={t('Prompter type','نوع الملقّن')}><button disabled={filming} aria-pressed={video} className={video?'on':''} title={t('Video prompter: camera with text on top','ملقّن فيديو: الكاميرا والنص فوقها')} onClick={()=>switchTo('video')}><Video/><span>{t('Video','فيديو')}</span></button><button disabled={filming} aria-pressed={!video} className={!video?'on':''} title={t('Text prompter: text only','ملقّن نصي: النص فقط')} onClick={()=>switchTo('text')}><Type/><span>{t('Text','نص')}</span></button></div>}
 <button className={'icon '+(rehearsal?'end':'')} title={t('Navigation','التنقل')} onClick={()=>P('nav')}><ListTree/></button>
 <button className={'icon '+(cfg.mirror?'active':'')} title={t('Mirror','عكس')} onClick={actions.mirror}><FlipHorizontal/></button>
 <button title={t('Remote & outputs','التحكم والعرض')} className={'icon '+(session.room?'active':'')} onClick={()=>P('connections')}><Monitor/></button>
 <button className="icon" title={t('Hide controls','إخفاء الأدوات')} onClick={()=>H(true)}><EyeOff/></button>
 <button className="icon" title={t('Full screen','ملء الشاشة')} onClick={full}><Maximize/></button></div>
 <div className="deck">
 {cfg.timer&&<div className="row timer" dir="ltr"><span>{clock(elapsed)} {s.target?' / '+clock(s.target):''}</span><span>{Math.ceil(remaining)} {t('words','كلمة')} · −{clock(timeLeft)}</span><span>{avg} WPM</span><span className="hidden sm:inline">{t('Finish','انتهاء')} {new Date(Date.now()+timeLeft*1000).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</span><span>{Math.round(position*100/Math.max(1,n))}%</span></div>}
 <input aria-label="Reading position" type="range" min="0" max={Math.max(0,n-1)} value={Math.max(0,index)} onChange={e=>jump(+e.target.value)}/>
 {video&&<div className="row filmRow" dir="ltr">
 <button className={'icon '+(panel==='camera'?'active':'')} title={t('Camera & recording','الكاميرا والتسجيل')} onClick={()=>P(panel==='camera'?'':'camera')}><CameraIcon/></button>
 <button disabled={!filming&&!cam.stream} className={'recBtn '+(filming?'on':'')} onClick={record}><i/>{filming?t('Stop','إيقاف')+' · '+clock(cam.seconds):t('Record','تسجيل')}</button>
 {filming?<button className="icon" title={cam.status==='paused'?t('Resume recording','استئناف التسجيل'):t('Pause recording','إيقاف التسجيل مؤقتًا')} onClick={cam.pause}>{cam.status==='paused'?<Video/>:<Pause/>}</button>:
 <button className={'icon '+(cam.unsaved?'star':'')} disabled={!cam.takes.length} title={t('Your recordings','تسجيلاتك')} onClick={()=>P('review')}><Film/></button>}</div>}
 <div className="transport row" dir="ltr">
 <select aria-label="Mode" value={mode} onPointerDown={()=>{pointed.current=true}} onKeyDown={()=>{pointed.current=false}} onChange={e=>{changeMode(e.target.value as Mode);if(pointed.current)e.target.blur()}}><Options values={{follow:t('Follow my voice','يتبع صوتي'),auto:t('Steady speed','سرعة ثابتة'),manual:t('Manual','يدوي'),voice:t('Match my words','مطابقة كلماتي')}}/></select>
 <button className={'icon '+(mode==='voice'?'active':'')} title={t('Voice tracking','تتبع الصوت')} onClick={actions.voice}><Mic/></button>
 <button title={t('Restart','بدء من جديد')} className="icon" onClick={restart}><RotateCcw/></button>
 <button title={t('Previous sentence','الجملة السابقة')} className="icon" onClick={actions.previous}><SkipBack/></button>
 <button disabled={!n} title={playing||count?t('Pause','إيقاف'):t('Play','تشغيل')} className="round" onClick={toggle}>{playing||count?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</button>
 <button title={t('Next sentence','الجملة التالية')} className="icon" onClick={actions.next}><SkipForward/></button>
 <div className="row adjust"><button title="Slower" className="icon" onClick={actions.slower}><Minus/></button><span>{cfg.pps||cfg.wpm} {cfg.pps?'px/s':'WPM'}</span><button title="Faster" className="icon" onClick={actions.faster}><Plus/></button></div>
 <div className="row adjust"><button title="Smaller" className="icon" onClick={actions.smaller}><Minus/></button><span>{cfg.size}px</span><button title="Larger" className="icon" onClick={actions.larger}><Plus/></button></div>
 <button title={t('Customize','تخصيص')} className="icon" onClick={()=>P(panel==='display'?'':'display')}><Settings2/></button>
 </div></div></>}
 {hidden&&filming&&<div className="recBar row" dir="ltr"><i className={cam.status}/><span>{clock(cam.seconds)}</span><button className="icon" title={cam.status==='paused'?t('Resume recording','استئناف التسجيل'):t('Pause recording','إيقاف التسجيل مؤقتًا')} onClick={cam.pause}>{cam.status==='paused'?<Video/>:<Pause/>}</button><button className="icon" title={t('Stop recording','إنهاء التسجيل')} onClick={record}><Square fill="currentColor"/></button></div>}
 {panel==='text'&&video&&<TextPanel cfg={cfg} update={update} shot={shot} film={film} box={box} change={setBox} tall={tall} more={()=>P('display')} close={()=>P('')}/>}
 {panel==='camera'&&video&&<CameraPanel cam={cam} shot={shot} update={film} countdown={cfg.countdown} setCountdown={countdown=>update({countdown})} close={()=>P('')}/>}
 {panel==='review'&&<Review cam={cam} close={()=>P('')} retake={from=>{P('');jump(from);elapsedMs.current=0;E(0)}}/>}
 {panel==='display'&&<DisplayPanel boxed={video} base={video?videoDefaults:defaults} cfg={cfg} update={update} close={()=>P('')} pinned={pinned} pin={()=>Pin(!pinned)} fit={fit} left={Math.max(0,s.target-elapsed)} help={()=>P('help')}/>}
 {panel==='help'&&<ShortcutHelp close={()=>P('')}/>}
 {panel==='nav'&&<div className="box floating"><div className="row between"><h3>{t('Navigation','التنقل')}</h3><button className="icon" onClick={()=>P('')}><X/></button></div>
 {book.speakers.length>0&&<><Field label={t('Track presenter only','تتبع المتحدث فقط')}><select value={cfg.speaker} onChange={e=>update({speaker:e.target.value})}><option value="">{t('All speakers','الجميع')}</option><Options values={book.speakers}/></select></Field>{book.speakers.map((sp,i)=><div key={sp} className="row between"><button onClick={()=>{const w=words.find(w=>w.index>index&&w.speaker===sp&&w.para!==word?.para);if(w)jump(w.index);else jump(words.find(w=>w.speaker===sp)?.index||0)}}>{sp}</button><input type="color" value={cfg.colors[sp]||speakerColors[i%4]} onChange={e=>update({colors:{...cfg.colors,[sp]:e.target.value}})}/></div>)}</>}
 {book.questions.length>0&&<Button onClick={()=>jump(book.questions.find(q=>q>index)??book.questions[0])}>{t('Next question','السؤال التالي')}</Button>}
 {[...book.sections,...book.lines.map(l=>({name:l.raw,index:l.start}))].map((l,i)=><button key={i} dir="auto" className="line" onClick={()=>jump(l.index)}>{l.name.slice(0,74)}</button>)}</div>}
 {mode==='follow'&&playing&&!panel&&<div className={'row voiceStatus follow '+(follow.speaking?'on':'')+(hidden?' small':'')} role="status"><Mic/>{!hidden&&<meter max=".15" value={follow.level}/>}<span>{follow.speaking?t('Following you','يتبعك'):t('Waiting for your voice','بانتظار صوتك')}</span></div>}
 {resting>0&&<div className={'row voiceStatus follow on'+(hidden?' small resting':'')} role="status"><Pause/><span>{t('Pause','توقف')} · {resting}</span></div>}
 {mode==='voice'&&!hidden&&<div className="row voiceStatus"><Mic/><meter max=".2" value={playing?level:0}/><span>{!playing?t('Paused','متوقف'):!speaking?t('Listening','استماع'):matched?Math.round(confidence*100)+'%':t('Finding place…','مطابقة…')}</span><button className="link" onClick={()=>jump(index)}>{t('Re-sync here','مزامنة هنا')}</button></div>}
 {panel==='connections'&&<Connections session={session} cfg={cfg} update={update} close={()=>P('')}/>}
 {session.code&&<div className="box floating"><h2>{t('Pair phone?','توصيل الهاتف؟')} {session.code}</h2><Button variant="primary" onClick={()=>session.accept(true)}>{t('Confirm matching code','تأكيد الرمز المتطابق')}</Button><Button onClick={()=>session.accept(false)}>{t('Reject','رفض')}</Button></div>}
 </div>
}
