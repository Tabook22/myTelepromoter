import {test,expect,type Page} from '@playwright/test'
import {existsSync,readFileSync} from 'node:fs'
// PF_VOICE can point to a speech recording; otherwise a tone pulsing like syllables stands in for a voice
const clip=process.env.PF_VOICE&&existsSync(process.env.PF_VOICE)?readFileSync(process.env.PF_VOICE).toString('base64'):''
async function voice(page:Page){
 await page.addInitScript(async clip=>{
 const w=window as any
 navigator.mediaDevices.getUserMedia=async(want:any)=>{
 const ctx=new AudioContext(),gain=ctx.createGain(),out=ctx.createMediaStreamDestination()
 gain.gain.value=0;gain.connect(out);w.talk=(on:boolean)=>{gain.gain.value=on?1:0}
 const room=ctx.createBufferSource(),noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),d=noise.getChannelData(0)
 for(let i=0;i<d.length;i++)d[i]=(Math.random()-.5)*.004
 room.buffer=noise;room.loop=true;room.connect(out);room.start()
 const speech=ctx.createBufferSource()
 if(clip)speech.buffer=await ctx.decodeAudioData(Uint8Array.from(atob(clip),c=>c.charCodeAt(0)).buffer)
 else{const b=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),s=b.getChannelData(0);for(let i=0;i<s.length;i++){const t=i/ctx.sampleRate;s[i]=.2*Math.sin(2*Math.PI*300*t)*Math.abs(Math.sin(Math.PI*4*t))};speech.buffer=b}
 speech.loop=true;speech.connect(gain);speech.start()
 const tracks=[...out.stream.getTracks()]
 if(want.video){const c=document.createElement('canvas');c.width=640;c.height=360;const p=c.getContext('2d')!;setInterval(()=>p.fillRect(0,0,640,360),40);tracks.push(...c.captureStream(25).getTracks())}
 return new MediaStream(tracks)
 }},clip)
}
for(const kind of ['Present','Record video'])test('text moves only while speaking: '+kind,async({page})=>{
 await voice(page);await page.goto('/')
 await page.locator('.card').first().getByTitle(kind,{exact:true}).click()
 const place=async()=>Number(await page.locator('.lit').first().getAttribute('data-word'))
 if(kind==='Present')await page.getByTitle('Play',{exact:true}).click()
 else{await expect(page.locator('.recBtn')).toBeEnabled();await page.locator('.recBtn').click();await page.waitForTimeout(3300)}
 await expect(page.getByText('Waiting for your voice')).toBeVisible()
 await page.waitForTimeout(1500);expect(await place()).toBe(0)
 const say=(on:boolean)=>page.evaluate(on=>(window as any).talk(on),on)
 await say(true);await page.waitForTimeout(4000)
 const spoken=await place();expect(spoken).toBeGreaterThan(5);expect(spoken).toBeLessThan(12)
 await say(false);await page.waitForTimeout(900)
 const rest=await place();expect(rest-spoken).toBeLessThan(4)
 await page.waitForTimeout(3000);expect(await place()).toBe(rest)
 await say(true);await page.waitForTimeout(2000);expect(await place()).toBeGreaterThan(rest+1)
 console.log(kind,{spoken,rest,resumed:await place()})
 if(kind!=='Present')await expect(page.locator('.recBar')).toBeVisible()
})
test('without a microphone the text scrolls at a steady speed',async({page})=>{
 await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('no','NotAllowedError')}})
 await page.goto('/')
 await page.locator('.card .present').first().click()
 await page.getByTitle('Play',{exact:true}).click()
 await expect(page.getByText(/No microphone access/)).toBeVisible()
 await expect.poll(async()=>Number(await page.locator('.lit').first().getAttribute('data-word'))).toBeGreaterThan(2)
 // One missing microphone must not switch voice following off for good
 await page.getByTitle('Exit studio').click()
 await page.locator('.card .present').first().click()
 await expect(page.getByLabel('Mode',{exact:true})).toHaveValue('follow')
})
