import {useRef} from 'react'
import type {PointerEvent as Press} from 'react'
import {Move,Minimize2,Palette,Type,X,AArrowDown,AArrowUp} from 'lucide-react'
import {Button,Field,Options,fonts,t} from '../shared'
import {Box,Corner,boxDefaults,drag,fit,places} from './box'
import {Display,videoDefaults} from './script'
import {shotDefaults,Shot} from './recording'
export const boxStyle=(b:Box)=>({left:b.x+'%',top:b.y+'%',width:b.w+'%',height:b.h+'%'})
// Handles around the script. They sit beside the text, so scrolling and tapping words still work.
export function BoxFrame({box,change,bigger,smaller,style,styling,minimize}:{box:Box,change:(b:Box)=>void,bigger:()=>void,smaller:()=>void,style:()=>void,styling:boolean,minimize:()=>void}){
 const from=useRef<{x:number,y:number,box:Box}|null>(null)
 const handle=(part:Corner)=>({
 onPointerDown:(e:Press)=>{e.currentTarget.setPointerCapture(e.pointerId);from.current={x:e.clientX,y:e.clientY,box}},
 onPointerMove:(e:Press)=>{const f=from.current;if(f)change(drag(f.box,part,(e.clientX-f.x)*100/innerWidth,(e.clientY-f.y)*100/innerHeight))},
 onPointerUp:()=>{from.current=null},onPointerCancel:()=>{from.current=null}})
 // Keep the tools clear of the top bar and the control deck
 const top=box.y*innerHeight/100,bottom=(box.y+box.h)*innerHeight/100
 const place=bottom<innerHeight-290?'below':top>125?'above':'inside'
 return <div className="boxFrame" style={boxStyle(box)}>
 {(['nw','ne','sw','se'] as const).map(c=><i key={c} className={'corner '+c} title={t('Drag to resize','اسحب لتغيير الحجم')} {...handle(c)}/>)}
 <div className={'boxTools row '+place} dir="ltr">
 <span className="icon grip" role="img" aria-label={t('Drag to move the text','اسحب لنقل النص')} title={t('Drag to move the text','اسحب لنقل النص')} {...handle('move')}><Move/></span>
 <button className="icon" title={t('Smaller text','نص أصغر')} onClick={smaller}><AArrowDown/></button>
 <button className="icon" title={t('Larger text','نص أكبر')} onClick={bigger}><AArrowUp/></button>
 <button className={'icon '+(styling?'active':'')} title={t('Text style','مظهر النص')} onClick={style}><Palette/></button>
 <button className="icon" title={t('Minimize text','تصغير النص')} onClick={minimize}><Minimize2/></button></div></div>
}
export function MiniText({box,restore}:{box:Box,restore:()=>void}){
 return <button className="miniText row" style={{left:`min(${box.x}%, 100% - 150px)`,top:`clamp(80px, ${box.y}%, 100% - 290px)`}} onClick={restore}><Type/>{t('Show text','إظهار النص')}</button>
}
export function TextPanel({cfg,update,shot,film,box,change,tall,more,close}:{cfg:Display,update:(p:Partial<Display>)=>void,shot:Shot,film:(p:Partial<Shot>)=>void,box:Box,change:(b:Box)=>void,tall:boolean,more:()=>void,close:()=>void}){
 const names:Record<string,string>={top:t('Top','أعلى'),strip:t('Thin strip','شريط رفيع'),left:t('Left','يسار'),right:t('Right','يمين'),bottom:t('Bottom','أسفل'),full:t('Full screen','كامل الشاشة')}
 const slide=(label:string,value:number,min:number,max:number,on:(v:number)=>void,unit='')=><Field label={label+' · '+Math.round(value)+unit}><input type="range" min={min} max={max} value={Math.round(value)} onChange={e=>on(+e.target.value)}/></Field>
 const color=(label:string,value:string,on:(v:string)=>void)=><label className="row between">{label}<input type="color" value={value} onChange={e=>on(e.target.value)}/></label>
 return <section className="box floating sheet"><div className="row between"><h3>{t('Text on screen','النص على الشاشة')}</h3><button className="icon" title={t('Close','إغلاق')} onClick={close}><X/></button></div>
 <div className="places">{Object.entries(places[tall?'tall':'wide']).map(([k,b])=><Button key={k} onClick={()=>change(b)}>{names[k]}</Button>)}</div>
 {slide(t('Font size','حجم الخط'),cfg.size,16,120,size=>update({size}),'px')}
 <Field label={t('Font','الخط')}><select value={cfg.font} onChange={e=>update({font:e.target.value})}><Options values={fonts}/></select></Field>
 {slide(t('Thickness','سُمك الخط'),cfg.weight,300,900,weight=>update({weight}))}
 {color(t('Text color','لون النص'),cfg.text,text=>update({text,upcoming:text}))}
 {color(t('Current word color','لون الكلمة الحالية'),cfg.accent,accent=>update({accent}))}
 {color(t('Background color','لون الخلفية'),shot.back,back=>film({back}))}
 {slide(t('Background strength (0 = clear)','قوة الخلفية (٠ = شفافة)'),shot.shade,0,100,shade=>film({shade}),'%')}
 {slide(t('Width','العرض'),box.w,18,100,w=>change(fit({...box,w})),'%')}
 {slide(t('Height','الارتفاع'),box.h,9,100,h=>change(fit({...box,h})),'%')}
 {slide(t('Left to right','من اليسار إلى اليمين'),box.x,0,100-box.w,x=>change(fit({...box,x})),'%')}
 {slide(t('Top to bottom','من الأعلى إلى الأسفل'),box.y,0,100-box.h,y=>change(fit({...box,y})),'%')}
 <div className="row flex-wrap"><Button onClick={()=>{change(boxDefaults[tall?'tall':'wide']);film({shade:shotDefaults.shade,back:shotDefaults.back});const {font,weight,text,upcoming,accent}=videoDefaults;update({font,weight,text,upcoming,accent,size:tall?27:videoDefaults.size})}}>{t('Reset','استعادة')}</Button><Button onClick={more}>{t('More settings','إعدادات أخرى')}</Button></div></section>
}
