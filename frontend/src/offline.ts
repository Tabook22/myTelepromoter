import {set,get,del} from 'idb-keyval'
import type {Data,Script} from './shared'
import {parse} from './reader/script'
const key='pf-private-library'
export const clearLibrary=()=>del(key)
export const readLibrary=()=>get<Data>(key)
export function permitted(user?:Data|null){return user&&(user.email==='@local'||localStorage.getItem('pf-device')===user.id)}
export async function cacheLibrary(source:Data){
 const {user,scripts,folders,sessions,reports,prefs,speech}=source
 if(!permitted(user))return
 await set(key,{user,scripts,folders,sessions,reports,prefs,speech})
}
export function offlineScript(draft:Partial<Script>,old?:Script):Script{
 const plain_text=draft.plain_text||''
 const formatted_content=draft.formatted_content||{type:'doc',content:plain_text.split('\n').map(text=>({type:'paragraph',content:text?[{type:'text',text}]:[]}))}
 const s={title:'Untitled script',language:'en-US',tags:[],direction:'auto',is_favourite:false,folder_id:null,last_reading_position:0,last_read:null,target:0,...old,...draft,plain_text,formatted_content,id:draft.id||'offline-'+crypto.randomUUID(),updated_at:new Date().toISOString(),revision:old?.revision||0,word_count:0,estimated_duration:0,pending:true}
 s.word_count=parse(s).words.length;s.estimated_duration=Math.ceil(s.word_count*60/140)
 return s
}
// Sync only for the same authenticated user. Never overwrite a conflicting server edit.
export async function reconcile(user:Data,api:(url:string,method:string,body:unknown)=>Promise<any>){
 const snapshot=await readLibrary()
 if(!snapshot||user.id!==snapshot.user.id)return
 for(const s of snapshot.scripts){
 if(!s.pending)continue
 let result
 try{result=await api(s.id.startsWith('offline-')?'/scripts':'/scripts/'+s.id,s.id.startsWith('offline-')?'POST':'PUT',s)}
 catch(err){if(![404,409].includes((err as Data).status))throw err
 result=await api('/scripts','POST',{...s,title:s.title.slice(0,210)+' (offline copy)',folder_id:null})}
 const old=s.id;Object.assign(s,result,{pending:false})
 for(const r of snapshot.sessions)if(r.script_id===old)r.script_id=result.id
 await set(key,snapshot)
 }
 for(const r of snapshot.sessions){
 if(!r.pending)continue
 try{await api('/sessions','POST',r)}catch(err){if((err as Data).status!==404)throw err}
 r.pending=false;await set(key,snapshot)
 }
}
