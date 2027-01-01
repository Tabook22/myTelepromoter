import {memo} from 'react'
// Fine, continuous ribbons. The viewBox scales independently of the text so the crests stay inside the banner.
export const Artwork=memo(function Artwork(){
 const threads=Array.from({length:85},(_,i)=>{
 const k=i/84
 const d='M -30 '+(163+k*60)+' C 100 '+(110+k*90)+' 118 '+(148-k*111)+' 235 '+(145-k*40)+' S 375 '+(280-k*126)+' 487 '+(131+k*6)+' S 604 '+(-56+k*272)+' 790 '+(116-k*114)
 return <path key={i} d={d} stroke="url(#silk)" strokeWidth={k<.15?1.3:.85} opacity={.2+.6*Math.pow(Math.cos(k*6),2)}/>})
 return <svg className="art" viewBox="0 0 760 250" preserveAspectRatio="none" aria-hidden="true">
 <defs>
 <linearGradient id="silk"><stop stopColor="#2bf1d0" stopOpacity="0"/><stop offset=".32" stopColor="#00b490"/><stop offset=".63" stopColor="#5dffe0"/><stop offset=".85" stopColor="#16ddce"/><stop offset="1" stopColor="#009eaa"/></linearGradient>
 <pattern id="dust" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".85" fill="#75fff4" opacity=".21"/></pattern>
 <radialGradient id="bloom"><stop stopColor="#00d5bf" stopOpacity=".23"/><stop offset="1" stopColor="#00a699" stopOpacity="0"/></radialGradient>
 </defs><rect width="100%" height="100%" fill="url(#dust)"/><ellipse cx="530" cy="121" rx="345" ry="165" fill="url(#bloom)"/>
 <g fill="none">{threads}{Array.from({length:42},(_,i)=><path key={i} d={'M0 '+(70+i*4)+' Q200 '+(304-i*4)+' 400 '+(126+i*1.4)+' T790 '+(202-i*3.8)} stroke="url(#silk)" strokeWidth=".65" opacity=".35"/>)}</g></svg>
})
