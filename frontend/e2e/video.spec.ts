import {test,expect,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'
async function blueCamera(page:Page){
 await page.addInitScript(()=>{
 navigator.mediaDevices.getUserMedia=async()=>{
 const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720
 const pen=canvas.getContext('2d')!;const paint=()=>{pen.fillStyle='#0000ff';pen.fillRect(0,0,1280,720)};paint();setInterval(paint,33)
 const audio=new AudioContext(),tone=audio.createOscillator(),out=audio.createMediaStreamDestination();tone.connect(out);tone.start()
 return new MediaStream([...canvas.captureStream(30).getTracks(),...out.stream.getTracks()])
 }})
}
// Largest distance from pure blue across frames sampled through an image or a video
const strayFromBlue=(page:Page,source:string)=>page.evaluate(async source=>{
 const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;const pen=canvas.getContext('2d',{willReadFrequently:true})!
 let worst=0
 const sample=(el:CanvasImageSource)=>{pen.drawImage(el,0,0,1280,720);const d=pen.getImageData(0,0,1280,720).data;for(let i=0;i<d.length;i+=4)worst=Math.max(worst,d[i],d[i+1],255-d[i+2])}
 if(source){const img=new Image();img.src=source;await img.decode();sample(img);return {worst,frames:1,width:0}}
 const v=document.querySelector<HTMLVideoElement>('.reviewVideo')!;v.muted=true
 let frames=0;v.currentTime=0;await v.play()
 while(!v.ended&&frames<25){await new Promise(r=>setTimeout(r,80));if(v.readyState>1){sample(v);frames++}}
 v.pause();return {worst,frames,width:v.videoWidth}
},source)
test('video prompter shows the script but records only the camera',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.setViewportSize({width:1280,height:720})
 await blueCamera(page)
 await page.goto('/')
 await page.locator('.card').first().getByTitle('Record video',{exact:true}).click()
 await expect(page.getByText('Record',{exact:true})).toBeEnabled()
 await page.getByTitle('Camera & recording').click()
 await page.getByLabel(/Countdown before recording/).fill('1')
 await page.getByTitle('Close',{exact:true}).click()
 await page.screenshot({path:'../.check/video.png'})
 await page.keyboard.press('c')
 await expect(page.getByText(/Stop · 00:0[12]/)).toBeVisible()
 await expect(page.getByTitle('Text prompter: text only')).toBeDisabled()
 const shot='data:image/png;base64,'+(await page.screenshot({clip:{x:320,y:100,width:640,height:200}})).toString('base64')
 expect((await strayFromBlue(page,shot)).worst).toBeGreaterThan(200)
 expect(Number(await page.getByLabel('Reading position').inputValue())).toBeGreaterThan(0)
 // Controls fade while filming, but stopping stays one tap away
 await expect(page.locator('.recBar')).toBeVisible({timeout:6000})
 await expect(page.locator('.deck')).toHaveCount(0)
 await page.getByTitle('Stop recording').click()
 await expect(page.getByText('Your recording')).toBeVisible()
 const film=await strayFromBlue(page,'')
 console.log('Recorded frames',film)
 expect(film.width).toBe(1280)
 expect(film.frames).toBeGreaterThan(5)
 expect(film.worst).toBeLessThan(40)
 const download=page.waitForEvent('download')
 await page.getByText('Save video').click()
 const file=await download
 expect(file.suggestedFilename()).toMatch(/\.(mp4|webm)$/)
 expect(readFileSync(await file.path()).length).toBeGreaterThan(1000)
 await expect(page.getByText('Not saved yet')).toHaveCount(0)
 expect(errors).toEqual([])
})
test('unsaved takes are protected and retakes resume at the same word',async({page})=>{
 await blueCamera(page)
 await page.goto('/')
 await page.locator('.card').first().getByTitle('Record video',{exact:true}).click()
 await expect(page.getByText('Record',{exact:true})).toBeEnabled()
 await page.getByTitle('Camera & recording').click()
 await page.getByLabel(/Countdown before recording/).fill('0')
 await page.getByTitle('Close',{exact:true}).click()
 await page.keyboard.press('Home');await page.locator('[data-word="4"]').click()
 await page.getByText('Record',{exact:true}).click()
 await page.waitForTimeout(1200)
 await page.getByTitle('Pause recording').click()
 const held=await page.locator('.recBtn').innerText()
 await page.waitForTimeout(1300)
 expect(await page.locator('.recBtn').innerText()).toBe(held)
 await page.getByTitle('Exit studio').click()
 await expect(page.getByText('Not saved yet')).toBeVisible()
 await page.getByText('Record another take').click()
 await expect(page.getByLabel('Reading position')).toHaveValue('4')
 let asked='';page.once('dialog',d=>{asked=d.message();d.dismiss()})
 await page.getByTitle('Exit studio').click()
 expect(asked).toContain('Leave without saving')
 await expect(page.locator('.studio')).toBeVisible()
})
test('a blocked camera explains itself and text type still works',async({page})=>{
 await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('no','NotAllowedError')}})
 await page.setViewportSize({width:390,height:844})
 await page.goto('/')
 await page.locator('.card').first().getByTitle('Record video',{exact:true}).click()
 await expect(page.getByRole('alert')).toContainText('Camera access is blocked')
 await page.getByRole('button',{name:'Try again'}).click()
 await page.getByTitle('Text prompter: text only').click()
 await expect(page.locator('.camera')).toHaveCount(0)
 await page.screenshot({path:'../.check/text-mobile.png'})
 await page.getByTitle('Play',{exact:true}).click()
 await expect(page.locator('.topbar')).toHaveCount(0,{timeout:6000})
 await page.screenshot({path:'../.check/text-clean.png'})
 const before=await page.locator('.lit').first().getAttribute('data-word')
 // The text keeps moving, so tap a position instead of waiting for a word to settle
 const word=(await page.locator('[data-word]').nth(Number(before)+6).boundingBox())!
 await page.mouse.click(word.x+word.width/2,word.y+word.height/2)
 await expect(page.locator('.topbar')).toBeVisible()
 // The tap that reveals controls must not lose the reader's place
 await page.keyboard.press('Space')
 expect(Number(await page.getByLabel('Reading position').inputValue())).toBeLessThan(Number(before)+6)
})
