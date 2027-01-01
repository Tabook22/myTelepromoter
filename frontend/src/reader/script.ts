import type {JSONContent} from '@tiptap/react'
import type {Script} from '../shared'
export const cue=/^\[(?:PAUSE(?:\s+[\d٠-٩.]+s?)?|BREATH|SMILE|LOOK AT CAMERA|EMPHASIS|CHANGE SLIDE|SHOW IMAGE|QUESTION|ANSWER|توقف(?:\s+[\d٠-٩.]+ث?)?|تنفس|ابتسم|انظر للكاميرا|تأكيد|غير الشريحة|اعرض الصورة|سؤال|إجابة)\]$/i
// Seconds asked for by a pause cue. A bare [PAUSE] is one second. Zero for every other cue
export function pauseSeconds(raw:string){
 const m=raw.match(/^\[(?:PAUSE|توقف)(?:\s+([\d٠-٩.]+))?/i)
 if(!m)return 0
 const v=m[1]?Number(m[1].replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-0x660))):1
 return Number.isFinite(v)?clamp(v,0,60):1
}
export type Word={raw:string,index:number,sentence:number,para:number,speaker:string,block:string}
export function parse(s:Script){
 const words:Word[]=[],speakers=new Set<string>(),sections:{index:number,name:string}[]=[],questions:number[]=[],rests=new Map<number,number>()
 let speaker='',sentence=0
 const blocks:JSONContent[]=[]
 const visit=(node:JSONContent)=>{if(['paragraph','heading','codeBlock'].includes(node.type||'')){
 blocks.push(node);for(const c of node.content||[])if(c.type==='hardBreak')blocks.push(node)
 }else node.content?.forEach(visit)}
 if(s.formatted_content)visit(s.formatted_content)
 const lines=s.plain_text.split('\n').map((raw,para)=>{
 const block=blocks[para]
 const label=raw.match(/^([\p{L}\p{M}\w .'-]{1,35}):(?:\s+|$)/u)?.[1]
 if(label){speaker=label;speakers.add(label);raw=raw.slice(label.length+1).trimStart()}
 if(block?.type==='heading'||/^# |^\[(QUESTION|سؤال)\]/i.test(raw))sections.push({index:words.length,name:raw})
 if(/\[(QUESTION|سؤال)\]/i.test(raw)||/[?؟]\s*$/.test(raw))questions.push(words.length)
 const start=words.length
 const segments=block?.content||[]
 let spanIndex=0,offset=label?label.length+1:0
 const parts=raw.split(/(\[[^\]\n]{1,36}\])/g).flatMap(chunk=>cue.test(chunk)?[chunk]:chunk.split(/(\s+)/)).filter(Boolean).map(part=>{
 offset+=part.length
 const rest=cue.test(part)?pauseSeconds(part):0
 if(rest)rests.set(words.length,(rests.get(words.length)||0)+rest)
 if(cue.test(part)||!/[\p{L}\p{N}]/u.test(part))return {raw:part,index:-1,cue:cue.test(part)}
 while(spanIndex<segments.length-1&&offset-part.length>=(segments[spanIndex].text?.length||0)){offset-=segments[spanIndex].text?.length||0;spanIndex++}
 const marks=segments[spanIndex]?.marks?.map(m=>m.type)||[]
 const w={marks,raw:part,index:words.length,para,sentence,speaker,block:block?.attrs?.pf||String(para)}
 words.push(w);if(/[.!?؟…]["”’)]*$/.test(part))sentence++
 return w})
 sentence++
 return {label,speaker,parts,start,dir:block?.attrs?.dir,raw}
 })
 // A pause is held before the word at its index. Before the first or after the last word there is nothing to hold
 const pauses=[...rests].filter(([index])=>index>0&&index<words.length).map(([index,seconds])=>({index,seconds}))
 return {words,lines,speakers:Array.from(speakers),sections,questions,pauses}
}
export type Book=ReturnType<typeof parse>
export const clamp=(v:number,min:number,max:number)=>Math.min(Math.max(v,min),max)
export const pausesAfter=(book:Book,position:number)=>book.pauses.reduce((sum,p)=>p.index>position?sum+p.seconds:sum,0)
// Words per minute that read the given words, with their pauses, in the given time. Null when the pauses alone fill it
export function fitSpeed(words:number,pauses:number,seconds:number){return seconds>pauses?Math.max(1,Math.round(words*60/(seconds-pauses))):null}
export function adjacent(words:Word[],index:number,key:'sentence'|'para',delta:number){
 let i=index
 while(words[i]&&words[i][key]===words[index][key])i+=delta
 if(delta<0)while(i>0&&words[i-1][key]===words[i][key])i--
 return clamp(i,0,words.length-1)
}
export const defaults={size:54,font:'Inter Variable',weight:550,letter:0,spacing:0,height:1.55,gap:28,align:'start',direction:'auto',width:76,left:0,right:0,top:0,bottom:0,
 text:'#f5f5f5',bg:'#050505',accent:'#facc15',completed:'#777777',upcoming:'#eeeeee',opacity:65,
 zone:35,above:6,below:10,guide:'arrows',focus:'sentence',highlight:true,line:false,
 wpm:140,pps:0,countdown:0,ramp:0,smoothing:150,mirror:false,flip:false,rotate:false,orientation:'auto',camera:false,cursor:false,hide:true,awake:true,timer:true,pauses:true,beep:false,hold:350,sensitivity:5,
 speaker:'',colors:{} as Record<string,string>,safe:3,transparent:false,resX:1920,resY:1080,live:false}
export type Display=typeof defaults
// Short lines close to the lens keep the reader's eyes near the camera
export const videoDefaults:Display={...defaults,size:38,width:56,zone:24,above:1,below:3,completed:'#b5b5b5',opacity:90,countdown:3}
export const keys:Record<string,string>={play:' ',faster:'ArrowUp',slower:'ArrowDown',previous:'ArrowLeft',next:'ArrowRight',back:'PageUp',forward:'PageDown',begin:'Home',end:'End',fullscreen:'f',mirror:'m',voice:'v',restart:'r',hide:'h',exit:'Escape',larger:'+',smaller:'-',record:'c',help:'?'}
export type Mode='follow'|'manual'|'auto'|'voice'
