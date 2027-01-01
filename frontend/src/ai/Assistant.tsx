import {useEffect,useState} from 'react'
import {diffWordsWithSpace} from 'diff'
import {X,Sparkles,Copy} from 'lucide-react'
import {type Editor} from '@tiptap/react'
import {Data,Button,Script,api,Field,t,Modal,go,notify,path} from '../shared'
import {ActionOptions,actions,Usage,money} from './Providers'

function paragraphs(text:string){return text.split('\n').map(line=>({type:'paragraph',content:line?[{type:'text',text:line}]:[]}))}
export default function Assistant({editor,s,close,flush}:{editor:Editor,s:Script,close:()=>void,flush:()=>Promise<Script>}){
 const [providers,L]=useState<Data[]>([]),[defaults,D]=useState<Data>({}),[task,T]=useState(actions[0][0]),[id,A]=useState(''),[busy,B]=useState(false),[params,C]=useState<Data>({duration:s.target||'',wpm:140,language:s.language}),[result,R]=useState<Data|null>(null),[accepted,U]=useState<number[]>([])
 useEffect(()=>{api('/ai/providers').then(({providers,defaults})=>{L(providers.filter((p:Data)=>p.enabled&&p.model));D(defaults)})},[])
 const p=providers.find(v=>id?v.id===id:v.model_id===defaults[task])
 const {from,to,empty}=editor.state.selection
 const input=empty?editor.getText():editor.state.doc.textBetween(from,to,'\n')
 const instructions=Object.entries(params).filter(([,v])=>v).map(([k,v])=>k+' = '+v).join('\n')
 const estimated=Math.ceil(new Blob([input,instructions]).size/3.4)+60
 async function generate(){
 if(!p)return
 B(true)
 try{
 const range=result?.range||{from,to,empty}
 const source=result?.source??input
 const original=editor.state.doc
 const data=await api('/ai/generate','POST',{id:p.id,task,text:source,instructions})
 R({...data,range,source,original});U([])
 }finally{B(false)}
 }
 const changes=result?diffWordsWithSpace(result.source,result.text,{maxEditLength:3000})||[{removed:true,added:false,value:result.source},{added:true,removed:false,value:result.text}]:[]
 async function apply(action:string){
 if(!result)return
 if(!editor.state.doc.eq(result.original)){notify(t('The script changed. Regenerate before applying.','تغير النص. أعد التوليد.'));return}
 await flush()
 await api(path(s)+'/versions?label=Before%20AI','POST')
 const text=action==='selected'?changes.filter((v,i)=>v.added?accepted.includes(i):v.removed?!accepted.includes(i):true).map(v=>v.value).join(''):result.text
 const content=paragraphs(text)
 if(action==='insert')editor.commands.insertContentAt(editor.state.doc.content.size,content)
 else if(!result.range.empty)editor.commands.insertContentAt(result.range,text.includes('\n')?content:text?{type:'text',text}:[])
 else editor.commands.setContent({type:'doc',content})
 await flush()
 if(action==='version')await api(path(s)+'/versions?label=AI%20revision','POST')
 R(null)
 }
 return <section className="box assistant"><div className="row between"><h3>{t('Writing assistant','مساعد الكتابة')}</h3><button className="icon" title="Close" onClick={close}><X/></button></div>
 <Field label={t('Action','المهمة')}><select value={task} onChange={e=>{T(e.target.value);A('')}}><ActionOptions/></select></Field>
 {providers.length?<Field label={t('Model','النموذج')}><select value={p?.id||''} onChange={e=>A(e.target.value)}><option value="">{t('Select a model','اختر نموذجًا')}</option>{providers.map(row=><option key={row.id} value={row.id}>{row.name} · {row.model} · {row.profile}</option>)}</select></Field>:<Button onClick={async()=>{await flush();go('Providers')}}>{t('Configure a provider','إعداد مزود')}</Button>}
 <details><summary>{t('Audience, style and timing','الجمهور والأسلوب والوقت')}</summary>
 {['audience','tone','purpose','duration','wpm','language','dialect','formality','creativity'].map((k,i)=><Field key={k} label={t(k==='duration'?'Duration (s)':k,['الجمهور','النبرة','الغرض','المدة (ث)','السرعة','اللغة','اللهجة','الرسمية','الإبداع'][i])}><input value={params[k]||''} onChange={e=>C({...params,[k]:e.target.value})}/></Field>)}</details>
 <Field label={t('Custom instructions','تعليمات إضافية')}><textarea rows={4} value={params.custom||''} onChange={e=>C({...params,custom:e.target.value})}/></Field>
 {p&&<small>{empty?t('Full script','النص الكامل'):t('Selection','التحديد')} · ≈{estimated} tokens · {t('Estimated up to','حتى نحو')} {money(p.input_price==null||p.output_price==null?null:(estimated*p.input_price+p.maximum*p.output_price)/1e6)}</small>}
 <Button variant="primary" disabled={busy||!p||(!input&&!params.custom)} onClick={generate}><Sparkles/>{busy?'…':t('Generate','توليد')}</Button>
 {result&&<Modal wide title={t('Review changes','مراجعة التغييرات')} close={()=>R(null)}>
 <div className="compare">{[result.source,result.text].map((v,i)=><div key={i}><h3>{i?t('Suggestion','الاقتراح'):t('Original','الأصل')}</h3><p dir="auto">{v}</p></div>)}</div>
 <details><summary>{t('Choose insertions and deletions','اختيار الإضافات والحذف')}</summary>
 {changes.map((part,i)=>part.added||part.removed?<label key={i} className={part.added?'active':'danger'}><input type="checkbox" checked={accepted.includes(i)} onChange={e=>U(e.target.checked?[...accepted,i]:accepted.filter(k=>i!==k))}/>{part.removed?<del>{part.value}</del>:<ins>{part.value}</ins>}</label>:part.value)}
 <Button disabled={!accepted.length} onClick={()=>apply('selected')}>{t('Accept selected','قبول المحدد')}</Button></details>
 <div className="row flex-wrap my-4"><Button variant="primary" onClick={()=>apply('accept')}>{result.range.empty?t('Accept changes','قبول'):t('Replace selection','استبدال المحدد')}</Button>
 <Button onClick={()=>apply('insert')}>{t('Insert below','إدراج أسفل')}</Button><Button onClick={()=>apply('version')}>{t('Save new version','حفظ إصدار جديد')}</Button><Button onClick={generate} disabled={busy}>{t('Regenerate','إعادة التوليد')}</Button>
 <Button onClick={async()=>{await navigator.clipboard.writeText(result.text);notify(t('Copied','تم النسخ'))}}><Copy/>{t('Copy','نسخ')}</Button><Button onClick={()=>R(null)}>{t('Reject','رفض')}</Button></div><Usage rows={[result.usage]}/></Modal>}
 </section>
}
