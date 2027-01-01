import {it,expect} from 'vitest'
import {SpeechActivity} from './activity'
const step=40
// Syllables about four times a second with short gaps, like running speech
const talk=(volume:number,room:number)=>(time:number)=>Math.max(room*(1+.1*Math.sin(time)),volume*Math.abs(Math.sin(time*Math.PI/250)))
const quiet=(room:number)=>(time:number)=>room*(1+.15*Math.sin(time/7))
function run(a:SpeechActivity,from:number,ms:number,sound:(t:number)=>number){const seen:boolean[]=[];for(let t=from;t<from+ms;t+=step)seen.push(a.feed(sound(t),t));return seen}
const share=(seen:boolean[])=>seen.filter(Boolean).length/seen.length
it.each([['quiet microphone',.02,.001],['normal voice',.08,.002],['loud voice beside a fan',.2,.02]])('moves with speech and waits in pauses: %s',(_,volume,room)=>{
 const a=new SpeechActivity()
 run(a,0,1200,quiet(room))
 expect(share(run(a,1200,12000,talk(volume,room)))).toBeGreaterThan(.95)
 const pause=run(a,13200,10000,quiet(room))
 expect(pause.slice(0,15).at(-1)).toBe(false)
 expect(share(pause.slice(15))).toBe(0)
 expect(run(a,23200,400,talk(volume,room)).indexOf(true)*step).toBeLessThan(200)
})
it('settles when a steady noise begins and ignores a single click',()=>{
 const a=new SpeechActivity()
 run(a,0,2000,quiet(.001))
 expect(a.feed(.3,2000)).toBe(false)
 expect(share(run(a,2040,2000,quiet(.001)))).toBe(0)
 expect(share(run(a,4040,9000,quiet(.03)).slice(-25))).toBe(0)
})
it('keeps going for the chosen pause length',()=>{
 const a=new SpeechActivity(900)
 run(a,0,2000,talk(.1,.001))
 const pause=run(a,2000,1500,quiet(.001))
 expect(pause[Math.floor(600/step)]).toBe(true);expect(pause.at(-1)).toBe(false)
})
