import {useState,useEffect,useRef} from 'react'
import {useEditor,EditorContent,Extension} from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {UniqueID} from '@tiptap/extension-unique-id'
import {TextStyleKit} from '@tiptap/extension-text-style'
import {Highlight} from '@tiptap/extension-highlight'
import {TextAlign} from '@tiptap/extension-text-align'
import {Placeholder} from '@tiptap/extension-placeholder'
import {AlignLeft,AlignRight,AlignCenter,Bold,Italic,Underline,Undo2,Redo2,List,ListOrdered,Replace,Download,History,Copy,Settings2,Play,Video,Sparkles,ArrowLeft,Check,Mic,Highlighter,Palette,Heading,Save} from 'lucide-react'
import {Script,Data,useStudio,clock,t,go,Button,Field,Modal,Options,api,fonts,languages,duplicate,path,notify,present} from './shared'
import {parse} from './reader/script'
const cues={en:['[PAUSE 1s]','[PAUSE 2s]','[PAUSE 5s]','[BREATH]','[SMILE]','[LOOK AT CAMERA]','[EMPHASIS]','[CHANGE SLIDE]','[SHOW IMAGE]','[QUESTION]','[ANSWER]'],ar:['[توقف 1ث]','[توقف 2ث]','[توقف 5ث]','[تنفس]','[ابتسم]','[انظر للكاميرا]','[تأكيد]','[غير الشريحة]','[اعرض الصورة]','[سؤال]','[إجابة]']}
import Assistant from './ai/Assistant'
const types=['paragraph','heading']
const Layout=Extension.create({name:'layout',addGlobalAttributes(){return [{types,attributes:{
 dir:{default:'auto',parseHTML:e=>e.dir||'auto'},gap:{default:12,renderHTML:a=>({style:'margin-bottom:'+Number(a.gap)+'px'})}
}}]}})
export function Editor({s,assistant=false}:{s:Script,assistant?:boolean}){
 const {folders,save}=useStudio()
 const [draft,D]=useState(s),[panel,P]=useState(assistant?'ai':''),[status,S]=useState('saved'),[find,F]=useState(''),[replacement,R]=useState(''),[versions,V]=useState<Data[]>([])
 const ref=useRef(s),dirty=useRef(false),timer=useRef(0),chain=useRef(Promise.resolve(s))
 function change(patch:Partial<Script>){dirty.current=true;ref.current={...ref.current,...patch};D(ref.current);S('saving');clearTimeout(timer.current);timer.current=window.setTimeout(()=>flush().catch(notify),650)}
 function flush(){
 clearTimeout(timer.current)
 if(!dirty.current)return chain.current
 dirty.current=false
 chain.current=chain.current.catch(()=>ref.current).then(async prev=>{
 const snapshot=ref.current
 try{const result=await save({...snapshot,revision:prev.revision});ref.current={...ref.current,revision:result.revision};if(!dirty.current)S('saved');return result}
 catch(e){dirty.current=true;S('error');throw e}
 });return chain.current
 }
 useEffect(()=>{const warn=(e:BeforeUnloadEvent)=>{if(dirty.current||status==='saving'){e.preventDefault();e.returnValue=true}};window.addEventListener('beforeunload',warn);return ()=>window.removeEventListener('beforeunload',warn)},[status])
 useEffect(()=>()=>{flush().catch(notify)},[])
 const editor=useEditor({extensions:[StarterKit.configure({link:false}),TextStyleKit,Highlight.configure({multicolor:true}),TextAlign.configure({types}),Layout,UniqueID.configure({types,attributeName:'pf'}),Placeholder.configure({placeholder:t('Start writing or paste your script…','اكتب أو الصق النص هنا…')})],content:s.formatted_content,shouldRerenderOnTransaction:true,
 onUpdate:({editor:e})=>change({formatted_content:e.getJSON(),plain_text:e.getText({blockSeparator:'\n'})})})
 if(!editor)return null
 const c=()=>editor.chain().focus()
 const block=editor.isActive('heading')?'heading':'paragraph'
 const content=draft.plain_text
 const book=parse(draft),count=book.words.length,rests=book.pauses.reduce((sum,p)=>sum+p.seconds,0)
 const history=async()=>{await flush();V(await api(path(s)+'/versions'));P('history')}
 const replace=()=>{
 if(!find)return
 const tr=editor.state.tr,found:number[]=[]
 editor.state.doc.descendants((n,pos)=>{if(n.isText){let i=0;while((i=n.text!.indexOf(find,i))>=0){found.push(pos+i);i+=find.length}}})
 for(const pos of found.reverse())tr.insertText(replacement,pos,pos+find.length)
 editor.view.dispatch(tr);notify(String(found.length)+t(' replacements',' استبدال'))
 }
 const tools:[typeof Bold,string,()=>unknown,string?][]=[
 [Undo2,t('Undo','تراجع'),()=>c().undo().run()],[Redo2,t('Redo','إعادة'),()=>c().redo().run()],
 [Bold,t('Bold','عريض'),()=>c().toggleBold().run(),'bold'],[Italic,t('Italic','مائل'),()=>c().toggleItalic().run(),'italic'],[Underline,t('Underline','تسطير'),()=>c().toggleUnderline().run(),'underline'],
 [Heading,t('Section heading','عنوان قسم'),()=>c().toggleHeading({level:2}).run(),'heading'],
 [List,t('Bullets','قائمة'),()=>c().toggleBulletList().run(),'bulletList'],[ListOrdered,t('Numbered list','قائمة مرقمة'),()=>c().toggleOrderedList().run(),'orderedList'],
 [AlignLeft,t('Left','يسار'),()=>c().setTextAlign('left').run()],[AlignCenter,t('Center','وسط'),()=>c().setTextAlign('center').run()],[AlignRight,t('Right','يمين'),()=>c().setTextAlign('right').run()],
 [Replace,t('Find and replace','بحث واستبدال'),()=>P('find')],[History,t('Version history','الإصدارات'),history],[Copy,t('Duplicate','نسخ'),async()=>duplicate(await flush())],[Download,t('Export','تصدير'),async()=>{await flush();P('export')}],[Settings2,t('Script settings','إعدادات النص'),()=>P('details')]]
 return <div className="wrap editor">
 <div className="row flex-wrap mb-5"><button className="icon" aria-label={t('Back','رجوع')} onClick={async()=>{await flush();go('Library')}}><ArrowLeft/></button>
 <input dir="auto" aria-label={t('Script title','عنوان النص')} className="titleInput" value={draft.title} onChange={e=>change({title:e.target.value})}/>
 <small>{status==='saved'?t('Saved','محفوظ'):status==='saving'?t('Saving…','جارٍ الحفظ'):t('Save failed','فشل الحفظ')}</small>
 {status==='error'&&<Button onClick={()=>duplicate(ref.current)}>{t('Save copy','حفظ نسخة')}</Button>}
 <Button onClick={()=>P(panel==='ai'?'':'ai')}><Sparkles/>{t('AI assistant','المساعد الذكي')}</Button>
 <Button title={t('Rehearse','تدريب')} onClick={async()=>go('Rehearsal',await flush())}><Mic/></Button>
 <Button title={t('Record video','تسجيل فيديو')} onClick={async()=>present(await flush(),'video')}><Video/></Button>
 <Button variant="primary" onClick={async()=>present(await flush())}><Play fill="currentColor"/>{t('Present','تقديم')}</Button></div>
 <div className="editlayout"><div className="paper">
 <div className="toolbar row flex-wrap">
 <select aria-label="Font" value={editor.getAttributes('textStyle').fontFamily||fonts[0]} onChange={e=>c().setFontFamily(e.target.value).run()}><Options values={fonts}/></select>
 <select aria-label="Size" value={editor.getAttributes('textStyle').fontSize||'20px'} onChange={e=>c().setFontSize(e.target.value).run()}><Options values={[12,14,16,18,20,24,28,32,36,48,64,80].map(v=>v+'px')}/></select>
 {tools.map(([I,name,action,active])=><button className={'icon '+(active&&editor.isActive(active)?'active':'')} key={name} title={name} onClick={action}><I/></button>)}
 <label className="icon colorpick" title={t('Text color','لون النص')}><Palette/><input type="color" onChange={e=>c().setColor(e.target.value).run()}/></label>
 <label className="icon colorpick" title={t('Highlight','تمييز')}><Highlighter/><input type="color" defaultValue="#a16207" onChange={e=>c().toggleHighlight({color:e.target.value}).run()}/></label>
 <select aria-label={t('Insert cue','إدراج إشارة')} title={t('Cues are shown but not read. Pauses stop the text at steady speed.','تظهر الإشارات ولا تُقرأ. يتوقف النص عند إشارة التوقف في السرعة الثابتة.')} value="" onChange={e=>c().insertContent(e.target.value+' ').run()}><option value="" disabled>{t('Insert cue','إدراج إشارة')}</option><Options values={cues[draft.language.startsWith('ar')?'ar':'en']}/></select>
 <select aria-label="Direction" value={editor.getAttributes(block).dir||'auto'} onChange={e=>c().updateAttributes(block,{dir:e.target.value}).run()}><Options values={['auto','rtl','ltr']}/></select>
 <select aria-label="Line spacing" value={editor.getAttributes('textStyle').lineHeight||'1.8'} onChange={e=>c().setLineHeight(e.target.value).run()}><Options values={['1','1.25','1.5','1.8','2','2.5']}/></select>
 <select aria-label="Paragraph spacing" value={editor.getAttributes(block).gap} onChange={e=>c().updateAttributes(block,{gap:+e.target.value}).run()}>{[0,6,12,18,24,36].map(n=><option key={n} value={n}>¶ {n}px</option>)}</select>
 </div>
 <EditorContent editor={editor}/>
 <div className="row flex-wrap footer"><span>{count} {t('words','كلمة')}</span><span>{content.length} {t('characters','حرف')}</span><span>{content.split('\n').length} ¶</span>{[120,140,160].map(n=><span key={n}>{clock(count*60/n+rests)} @ {n}</span>)}<button className="link end" onClick={()=>P('details')}>{t('Target','الهدف')} {clock(draft.target)}</button></div>
 </div>
 {panel==='ai'&&<Assistant s={s} editor={editor} flush={flush} close={()=>P('')}/>} 
 </div>
 {panel==='details'&&<Modal title={t('Script settings','إعدادات النص')} close={()=>P('')}><div className="fields">
 <Field label={t('Language','اللغة')}><select value={draft.language} onChange={e=>change({language:e.target.value})}><Options values={languages}/></select></Field>
 <Field label={t('Reading direction','اتجاه القراءة')}><select value={draft.direction} onChange={e=>change({direction:e.target.value})}><Options values={['auto','rtl','ltr']}/></select></Field>
 <Field label={t('Folder','المجلد')}><select value={draft.folder_id||''} onChange={e=>change({folder_id:e.target.value||null})}><option value="">—</option>{folders.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></Field>
 <Field label={t('Target seconds','المدة بالثواني')}><input type="number" min="0" value={draft.target} onChange={e=>change({target:+e.target.value})}/></Field>
 <Field label={t('Tags, comma separated','الوسوم مفصولة بفاصلة')}><input defaultValue={draft.tags.join(', ')} onChange={e=>change({tags:e.target.value.split(/[,،]/)})}/></Field>
 </div><Button className="mt-4" variant="primary" onClick={async()=>{await flush();P('')}}><Check/>{t('Done','تم')}</Button></Modal>}
 {panel==='find'&&<Modal title={t('Find and replace','بحث واستبدال')} close={()=>P('')}><div className="fields"><input placeholder={t('Find','بحث')} value={find} onChange={e=>F(e.target.value)}/><input placeholder={t('Replace','استبدال')} value={replacement} onChange={e=>R(e.target.value)}/><Button onClick={replace}>{t('Replace all','استبدال الكل')}</Button></div></Modal>}
 {panel==='history'&&<Modal title={t('Version history','الإصدارات')} close={()=>P('')}><Button onClick={async()=>{await api(path(s)+'/versions','POST');await history()}}><Save/>{t('Save version','حفظ إصدار')}</Button>{versions.map(v=><div key={v.id} className="line"><small>{new Date(v.created_at).toLocaleString()} · {v.label}</small><p dir="auto">{v.snapshot.plain_text.slice(0,120)}</p><Button onClick={()=>{editor.commands.setContent(v.snapshot.formatted_content);change(v.snapshot);P('')}}>{t('Restore','استرجاع')}</Button></div>)}</Modal>}
 {panel==='export'&&<Modal title={t('Export script','تصدير النص')} close={()=>P('')}>{['txt','md','pdf','docx'].map(f=><a className="line" key={f} href={'/api/export?id='+s.id+'&format='+f} download={draft.title+'.'+f}>{f.toUpperCase()}</a>)}</Modal>}
 </div>
}
