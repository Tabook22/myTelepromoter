import {memo,useLayoutEffect,useRef} from 'react'
import type {CSSProperties} from 'react'
import {Book,Display,clamp} from './script'
export const speakerColors=['#2dd4bf','#c4b5fd','#fb923c','#7dd3fc']
type Props={book:Book,cfg:Display,position:number,jump?:(i:number)=>void,output?:boolean,freeze?:boolean,rate?:number,back?:string}
const Text=memo(function Text({book,cfg}:{book:Book,cfg:Display}){
 return <>{book.lines.map(({label,dir,parts,speaker},i)=><p dir={cfg.direction==='auto'?dir||'auto':cfg.direction} key={i} style={{marginBottom:cfg.gap}}>
 {label&&<strong style={{color:cfg.colors[label]||speakerColors[book.speakers.indexOf(speaker)%4]}}>{label}: </strong>}
 {parts.map((part,j)=>part.index<0?('cue' in part&&part.cue?<em key={j}>{part.raw}</em>:part.raw):<span style={'marks' in part?{fontWeight:part.marks.includes('bold')?'bold':undefined,fontStyle:part.marks.includes('italic')?'italic':undefined,textDecoration:part.marks.includes('underline')?'underline':undefined}:undefined} data-word={part.index} key={j}>{part.raw}</span>)}</p>)}</>
})
const bright=(hex:string)=>{const n=parseInt(hex.slice(1),16);return ((n>>16)*299+(n>>8&255)*587+(n&255)*114)/1000>110}
export function Screen(props:Props){
 const {book,cfg:d,jump,output,back}=props,overlay=back!==undefined
 const sheet=useRef<HTMLDivElement>(null),latest=useRef(props)
 latest.current=props
 const zone=d.camera&&!overlay?20:d.zone
 const line=d.height*d.size
 const width=overlay?100:d.camera?Math.min(52,d.width):d.width
 const x=d.mirror!==d.rotate?-1:1,y=d.flip!==d.rotate?-1:1
 useLayoutEffect(()=>{
 const el=sheet.current!
 const spans=Array.from(el.querySelectorAll<HTMLElement>('[data-word]'))
 const n=spans.length
 if(!n)return
 let heights:number[]=[],current=-1,offset=0,frame=0,last=0,prevCSS='',anchor=0
 function measure(){
 heights=spans.map(e=>e.offsetTop+e.offsetHeight/2)
 const room=el.parentElement!.clientHeight
 // A box can be as small as one line: keep the line being read fully inside it
 anchor=overlay?Math.max(Math.min(room*zone/100,room-line*.55),Math.min(line*.55,room/2)):room*zone/100
 current=-1;prevCSS='';offset=heights[clamp(Math.floor(latest.current.position),0,n-1)]
 }
 function draw(time:number){
 const {position:p,freeze,rate}=latest.current
 const i=clamp(Math.floor(p),0,n-1)
 const dt=Math.min(64,time-last);last=time
 if(i!==current){
 const w=book.words[i]
 for(let j=0;j<n;j++){
 if(current>=0&&Math.abs(heights[j]-heights[current])>line*24&&Math.abs(heights[j]-heights[i])>line*24)continue
 const u=book.words[j]
 const active=(d.line&&heights[j]===heights[i])||(d.focus==='paragraph'?u.para===w.para:d.focus==='sentence'?u.sentence===w.sentence:d.focus==='focus'?heights[j]===heights[i]:j===i)
 const dim=d.speaker&&u.speaker&&d.speaker!==u.speaker
 const style=(j===i&&d.highlight||d.focus==='karaoke'&&j<=i)?'lit':active?'activeText':j<i?'done':'unread'
 const value=style+(dim?' other':'')
 if(spans[j].className!==value)spans[j].className=value
 }
 current=i
 }
 let target=heights[i]
 if(rate){
 let a=i,b=i+1
 while(a>0&&heights[a-1]===target)a--
 while(b<n&&heights[b]===target)b++
 if(b<n)target+=(heights[b]-target)*(p-a)/(b-a)
 }
 if(!freeze||latest.current.jump&&Math.abs(target-offset)>line*6)offset+=(target-offset)*(d.smoothing?1-Math.exp(-dt/d.smoothing):1)
 const css='translate3d(0,'+(anchor-offset).toFixed(2)+'px,0)'
 if(prevCSS!==css){el.style.transform=css;prevCSS=css}
 frame=requestAnimationFrame(draw)
 }
 const observer=new ResizeObserver(measure);observer.observe(el);observer.observe(el.parentElement!)
 measure();frame=requestAnimationFrame(draw)
 return()=>{observer.disconnect();cancelAnimationFrame(frame)}
 },[book,JSON.stringify(d),zone,line])
 const extra=output?d.safe:0
 const style={'--text':d.text,'--done':d.completed,'--upcoming':d.upcoming,'--lit':d.accent,'--dim':(d.focus==='focus'?12:d.opacity)/100,
 background:overlay||output&&d.transparent?'transparent':d.bg,transform:'scale('+x+','+y+')',paddingLeft:overlay?undefined:d.left+extra+'%',paddingRight:overlay?undefined:d.right+extra+'%',color:d.text} as CSSProperties
 return <div className={'screen '+d.orientation+(overlay?' overlay'+(bright(d.text)?'':' darkText'):'')} style={style} dir="ltr">
 <div className="readingWindow" style={overlay?{background:back}:{clipPath:'inset(max('+Math.min(d.top+extra,zone-1)+'%, calc('+zone+'% - '+(d.above+.55)*line+'px)) '+'0'+' max('+Math.min(d.bottom+extra,99-zone)+'%, calc('+(100-zone)+'% - '+(d.below+.55)*line+'px)) '+'0'+')'}}>
 <div className="script" ref={sheet} onClick={e=>{const id=(e.target as HTMLElement).dataset.word;if(id!==undefined)jump?.(+id)}}
 style={{width:width+'%',fontFamily:d.font+', "IBM Plex Sans Arabic", sans-serif',fontSize:d.size,fontWeight:d.weight,letterSpacing:d.letter,wordSpacing:d.spacing,lineHeight:d.height,textAlign:d.align as CSSProperties['textAlign']}}>
 <Text book={book} cfg={d}/></div></div>
 {d.guide!=='none'&&<div className={'guide '+d.guide} style={{top:overlay?`max(min(${zone}%, 100% - ${line*.55}px), min(${line*.55}px, 50%))`:zone+'%'}}/>}
 </div>
}
