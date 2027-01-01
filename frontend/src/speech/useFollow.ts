import {useEffect,useRef,useState} from 'react'
import {state,t} from '../shared'
import {SpeechActivity} from './activity'
export function useFollow(active:boolean,hold:number,sensitivity:number,shared:()=>MediaStreamTrack|undefined,onFail:(reason:string)=>void){
 const [info,I]=useState({speaking:false,level:0})
 const speaking=useRef(false),detector=useRef(new SpeechActivity()),latest=useRef({shared,onFail})
 latest.current={shared,onFail};detector.current.hold=hold;detector.current.sensitivity=sensitivity
 useEffect(()=>{
 if(!active)return
 let off=false,own:MediaStream|undefined,ctx:AudioContext|undefined,id=0
 const stop=()=>{off=true;clearInterval(id);own?.getTracks().forEach(x=>{x.onended=null;x.stop()});ctx?.close().catch(()=>{});speaking.current=false;I({speaking:false,level:0})}
 const fail=(reason:string)=>{if(!off){stop();latest.current.onFail(reason)}}
 async function listen(){
 // While filming, use the camera's own sound: some phones mute one of two separate captures
 let track=latest.current.shared()
 if(!track){
 if(!navigator.mediaDevices?.getUserMedia)throw Error('unavailable')
 const device=state().speech.deviceId,audio={echoCancellation:false,noiseSuppression:true,autoGainControl:false}
 own=await navigator.mediaDevices.getUserMedia({audio:device?{...audio,deviceId:{ideal:device}}:audio})
 if(off){own.getTracks().forEach(x=>x.stop());return}
 track=own.getAudioTracks()[0]
 track.onended=()=>fail(t('Microphone disconnected','انقطع اتصال الميكروفون'))
 }
 ctx=new AudioContext();await ctx.resume()
 if(off)return
 const low=ctx.createBiquadFilter(),high=ctx.createBiquadFilter(),meter=ctx.createAnalyser(),data=new Float32Array(2048)
 // Keep the range of a voice; drop rumble and hiss
 low.type='highpass';low.frequency.value=120;high.type='lowpass';high.frequency.value=4000;meter.fftSize=2048
 ctx.createMediaStreamSource(new MediaStream([track])).connect(low).connect(high).connect(meter)
 let painted=0
 id=window.setInterval(()=>{
 meter.getFloatTimeDomainData(data)
 const now=performance.now(),level=Math.sqrt(data.reduce((a,v)=>a+v*v,0)/data.length),was=speaking.current
 speaking.current=detector.current.feed(level,now)
 if(was!==speaking.current||now-painted>120){painted=now;I({speaking:speaking.current,level})}
 },40)
 }
 listen().catch(()=>fail(t('No microphone access. The text will scroll at a steady speed instead.','لا يمكن الوصول إلى الميكروفون. سيتحرك النص بسرعة ثابتة.')))
 return stop
 },[active])
 return {...info,now:speaking}
}
