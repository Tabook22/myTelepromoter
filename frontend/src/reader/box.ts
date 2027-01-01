// The script's place on the camera picture, in percent of the screen
export type Box={x:number,y:number,w:number,h:number}
export type Corner='move'|'nw'|'ne'|'sw'|'se'
export const smallest={w:18,h:9}
const limit=(v:number,min:number,max:number)=>Math.min(Math.max(v,min),Math.max(min,max))
export function fit(b:Box):Box{const w=limit(b.w,smallest.w,100),h=limit(b.h,smallest.h,100);return {w,h,x:limit(b.x,0,100-w),y:limit(b.y,0,100-h)}}
export function drag(b:Box,part:Corner,dx:number,dy:number):Box{
 if(part==='move')return fit({...b,x:b.x+dx,y:b.y+dy})
 // The opposite corner stays where it is
 const right=b.x+b.w,bottom=b.y+b.h
 const x=part.endsWith('w')?limit(b.x+dx,0,right-smallest.w):b.x,y=part.startsWith('n')?limit(b.y+dy,0,bottom-smallest.h):b.y
 return {x,y,w:part.endsWith('e')?limit(b.w+dx,smallest.w,100-b.x):right-x,h:part.startsWith('s')?limit(b.h+dy,smallest.h,100-b.y):bottom-y}
}
// A phone held upright and a wide screen need different places, so each is remembered
export const boxDefaults:{wide:Box,tall:Box}={wide:{x:20,y:12,w:60,h:40},tall:{x:4,y:9,w:92,h:30}}
export const places:Record<'wide'|'tall',Record<string,Box>>={
 wide:{top:boxDefaults.wide,strip:{x:15,y:11,w:70,h:17},left:{x:2,y:12,w:32,h:58},right:{x:66,y:12,w:32,h:58},bottom:{x:20,y:58,w:60,h:38},full:{x:0,y:0,w:100,h:100}},
 tall:{top:boxDefaults.tall,strip:{x:4,y:9,w:92,h:13},left:{x:2,y:9,w:48,h:50},right:{x:50,y:9,w:48,h:50},bottom:{x:4,y:62,w:92,h:34},full:{x:0,y:0,w:100,h:100}}}
