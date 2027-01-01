import {test,expect,type Locator} from '@playwright/test'
test.use({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
test('script box moves and resizes by finger, also while recording',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{const c=document.createElement('canvas');c.width=640;c.height=360;const p=c.getContext('2d')!;setInterval(()=>{p.fillStyle='#345';p.fillRect(0,0,640,360)},40);return c.captureStream(25)}})
 await page.goto('/');await page.locator('.card').first().getByTitle('Record video',{exact:true}).tap()
 const cdp=await page.context().newCDPSession(page)
 const box=page.locator('.textBox'),at=async()=>(await box.boundingBox())!
 const swipe=async(target:Locator,dx:number,dy:number)=>{
  const b=(await target.boundingBox())!,x=b.x+b.width/2,y=b.y+b.height/2
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
  for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/8,y:y+dy*i/8}]});await page.waitForTimeout(16)}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 }
 const both=async()=>{
  const a=await at();await swipe(page.locator('.corner.se'),-80,-60)
  const b=await at();expect(b.width).toBeCloseTo(a.width-80,0);expect(b.height).toBeCloseTo(a.height-60,0)
  await swipe(page.getByTitle('Drag to move the text'),30,70)
  const c=await at();expect(c.x).toBeCloseTo(b.x+30,0);expect(c.y).toBeCloseTo(b.y+70,0);expect(c.width).toBeCloseTo(b.width,0)
 }
 await expect(page.locator('.boxFrame')).toBeVisible()
 // Dragging the box must not scroll the script inside it
 const word=()=>page.evaluate(()=>{const s=document.querySelector('.script')!,l=s.querySelector('.lit')!;return [...s.querySelectorAll('*')].indexOf(l)}),before=await word();await both();await swipe(page.getByTitle('Drag to move the text'),0,-200)
 await page.waitForTimeout(400);expect.soft(await word()).toBe(before)
 await page.getByTitle('Text style').tap();await page.getByText('Top',{exact:true}).tap();await page.getByTitle('Close',{exact:true}).tap()
 await page.getByRole('button',{name:/^Record/}).first().tap()
 await expect(page.locator('.recBar')).toBeVisible({timeout:10000})
 await expect(page.locator('.boxFrame')).toBeHidden({timeout:10000})
 await page.touchscreen.tap(195,560)
 await expect(page.locator('.boxFrame')).toBeVisible();await both()
 // A slow drag keeps its handles for as long as the finger is down
 const grip=(await page.getByTitle('Drag to move the text').boundingBox())!,x=grip.x+grip.width/2,y=grip.y+grip.height/2,start=await at()
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
 for(let i=1;i<=20;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-i*2}]});await page.waitForTimeout(200)}
 await expect(page.locator('.boxFrame')).toBeVisible({timeout:500})
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 expect((await at()).y).toBeCloseTo(start.y-40,0)
 expect(errors).toEqual([])
})
