import {cacheLibrary,offlineScript,readLibrary,reconcile,permitted} from './offline'
import {create} from 'zustand'
import * as Dialog from '@radix-ui/react-dialog'
import {X} from 'lucide-react'
import type {ReactNode,ButtonHTMLAttributes} from 'react'
import type {JSONContent} from '@tiptap/react'
import {cva,type VariantProps} from 'class-variance-authority'
import {twMerge} from 'tailwind-merge'
import {Slot} from '@radix-ui/react-slot'

export type Data=Record<string,any>
export type Script={id:string,title:string,plain_text:string,formatted_content:JSONContent,language:string,direction:string,folder_id:string|null,tags:string[],target:number,word_count:number,estimated_duration:number,is_favourite:boolean,last_reading_position:number,last_read:string|null,updated_at:string,revision:number}
export type Folder={id:string,name:string,color:string}
export const fonts=['Inter Variable','Roboto Variable','Open Sans Variable','Arial','Atkinson Hyperlegible','Cairo Variable','Tajawal','IBM Plex Sans Arabic','Noto Sans Arabic Variable','Noto Naskh Arabic Variable','Amiri','Almarai']
export const languages:Record<string,string>={'en-US':'English (US)','en-GB':'English (UK)',ar:'العربية الفصحى','ar-OM':'العربية (عُمان)','ar-SA':'العربية (السعودية)','ar-AE':'العربية (الإمارات)','ar-EG':'العربية (مصر)','ar-KW':'العربية (الكويت)',mul:'Arabic + English',fr:'Français',de:'Deutsch',es:'Español',it:'Italiano',hi:'हिन्दी',ur:'اردو',tr:'Türkçe',zh:'中文',pt:'Português'}
export function lang(l:string){return l.startsWith('en')?'English':l.startsWith('ar')?'العربية':languages[l]||l}
export function clock(n:number){return [Math.floor(n/60),Math.floor(n%60)].map(x=>String(x).padStart(2,'0')).join(':')}
export const path=(s:Script)=>'/scripts/'+s.id
export class RequestError extends Error{constructor(public status:number,msg:string){super(msg)}}
export async function api<T=any>(url:string,method='GET',body?:unknown):Promise<T>{
 const file=body instanceof FormData
 const res=await fetch('/api'+url,{method,headers:file?{}:{'Content-Type':'application/json'},body:file?body:JSON.stringify(body)})
 const data=await res.json().catch(()=>null)
 if(!res.ok||data===null)throw new RequestError(res.status,data?.detail||res.statusText||'Studio unavailable')
 return data
}
type Studio={user?:Data|null,scripts:Script[],folders:Folder[],sessions:Data[],reports:Data[],prefs:Data,speech:Data,page:string,prompter:'text'|'video',selected?:string,folder?:string,notice:string,offline:boolean,
 go:(page:string,s?:Script,folder?:string)=>void,load:()=>Promise<void>,refresh:()=>Promise<void>,put:(url:string,d:Data)=>Promise<void>,save:(s:Partial<Script>)=>Promise<Script>,set:(p:Partial<Studio>)=>void}
export const useStudio=create<Studio>((set,get)=>({scripts:[],folders:[],reports:[],sessions:[],prefs:{},speech:{},page:'Dashboard',prompter:'text',notice:'',offline:false,set,
 go:(page,s,folder)=>{set({page,selected:s?.id,folder});window.scrollTo(0,0)},
 load:async()=>{try{const user=await api('/auth');if(permitted(user))await reconcile(user,api);const [prefs,speech]=await Promise.all([api('/settings'),api('/speech/settings')]);await get().refresh();set({user,prefs,speech,offline:false});await cacheLibrary(get())}catch(e){if(e instanceof RequestError&&e.status===401)set({user:null});else {const snap=await readLibrary().catch(()=>null);if(snap&&permitted(snap.user)&&!(e instanceof RequestError))set({...snap,offline:true});else{set({offline:true});notify(e)}}}},
 refresh:async()=>{const [scripts,folders,sessions,reports]=await Promise.all(['/scripts','/folders','/sessions','/rehearsals'].map(u=>api(u)));set({scripts,folders,sessions,reports});await cacheLibrary(get())},
 put:async(url,d)=>{const key=url==='/settings'?'prefs':'speech';const value={...get()[key],...d};set({[key]:value});if(!get().offline)await api(url,'PUT',value);await cacheLibrary(get())},
 save:async(s)=>{let v:Script
 try{if(get().offline)throw new TypeError('Offline')
 v=await api(s.id?'/scripts/'+s.id:'/scripts',s.id?'PUT':'POST',s)}
 catch(err){if(err instanceof RequestError||!permitted(get().user))throw err;v=offlineScript(s,get().scripts.find(x=>x.id===s.id));set({offline:true})}
 set({scripts:[v,...get().scripts.filter(x=>x.id!==v.id)]});await cacheLibrary(get());return v}
}))
export const state=useStudio.getState
let timer:number
export function notify(e:unknown){clearTimeout(timer);state().set({notice:e instanceof Error?e.message:String(e)});timer=window.setTimeout(()=>state().set({notice:''}),5000)}
export function t(en:string,ar:string){return state().prefs.ui==='ar'?ar:en}
export const go=(page:string,s?:Script,folder?:string)=>state().go(page,s,folder)
export function present(s:Script,prompter:'text'|'video'='text'){state().set({prompter});go('Studio',s)}
export async function createScript(plain_text='',page='Editor',title=t('Untitled script','نص بدون عنوان')){
 const s=await state().save({title,plain_text,language:state().prefs.language||'en-US',folder_id:state().folder||null})
 go(page,s)
}
export async function duplicate(s:Script){const v=await state().save({...s,id:undefined,is_favourite:false,title:s.title+t(' (copy)',' (نسخة)')});go('Editor',v)}
export function Options({values}:{values:string[]|Record<string,string>}){return <>{Object.entries(Array.isArray(values)?Object.fromEntries(values.map(v=>[v,v])):values).map(([k,v])=><option value={k} key={k}>{v}</option>)}</>}
export function Modal({title,close,children,wide=false}:{title:string,close:()=>void,children:ReactNode,wide?:boolean}){
 return <Dialog.Root open onOpenChange={o=>!o&&close()}><Dialog.Portal><Dialog.Overlay className="shade"/><Dialog.Content aria-describedby={undefined} className={'modal '+(wide?'wide':'')}><div className="row between mb-5"><Dialog.Title>{title}</Dialog.Title><Dialog.Close className="icon" aria-label={t('Close','إغلاق')}><X/></Dialog.Close></div>{children}</Dialog.Content></Dialog.Portal></Dialog.Root>
}
const styles=cva('btn inline-flex items-center justify-center gap-2 font-medium transition-colors disabled:opacity-50',{variants:{variant:{default:'outlineBtn',primary:'primary',ghost:'ghost',danger:'danger'}},defaultVariants:{variant:'default'}})
export function Button({className,variant,asChild,...props}:ButtonHTMLAttributes<HTMLButtonElement>&VariantProps<typeof styles>&{asChild?:boolean}){const Comp=asChild?Slot:'button';return <Comp className={twMerge(styles({variant}),className)} {...props}/>}
export function Field({label,children}:{label:string,children:ReactNode}){return <label className="field"><span>{label}</span>{children}</label>}
export function Toggle({label,value,onChange}:{label:string,value:boolean,onChange:(v:boolean)=>void}){return <label className="row between toggle">{label}<input type="checkbox" checked={!!value} onChange={e=>onChange(e.target.checked)}/></label>}
