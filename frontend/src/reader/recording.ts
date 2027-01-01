import {boxDefaults} from './box'
export const shotDefaults={camera:'',facing:'user',mic:'',sound:true,quality:'1080',selfie:true,fill:false,shade:45,back:'#000000',box:boxDefaults}
export type Shot=typeof shotDefaults
export type Take={id:string,url:string,blob:Blob,seconds:number,name:string,saved:boolean,from:number}
export const sizes:Record<string,[number,number,number]>={'720':[1280,720,5e6],'1080':[1920,1080,10e6],'2160':[3840,2160,35e6]}
// MP4 first because phones and editors open it directly. H.264 levels cap the frame size, so 4K needs a higher one.
export function pickType(longSide:number,supported:(type:string)=>boolean){
 const avc=longSide>1920?'avc1.640033':'avc1.64002A'
 return ['video/mp4;codecs='+avc+',mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(supported)||''
}
export function fileName(title:string,type:string,date=new Date()){
 const two=(n:number)=>String(n).padStart(2,'0')
 const clean=title.replace(/[\\/:*?"<>|\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().slice(0,60).replace(/[. ]+$/,'')||'Recording'
 return clean+' '+date.getFullYear()+'-'+two(date.getMonth()+1)+'-'+two(date.getDate())+' '+two(date.getHours())+'.'+two(date.getMinutes())+'.'+two(date.getSeconds())+(type.includes('mp4')?'.mp4':'.webm')
}
export function constraints(shot:Shot,exact=true):MediaStreamConstraints{
 const [width,height]=sizes[shot.quality]||sizes['1080']
 return {
 video:{...(exact&&shot.camera?{deviceId:{exact:shot.camera}}:{facingMode:{ideal:shot.facing}}),width:{ideal:width},height:{ideal:height},frameRate:{ideal:30}},
 audio:shot.sound?{...(exact&&shot.mic?{deviceId:{exact:shot.mic}}:{}),echoCancellation:false,noiseSuppression:true,autoGainControl:true}:false
 }
}
