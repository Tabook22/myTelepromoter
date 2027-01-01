import {test,expect,devices} from '@playwright/test'
import {spawn,execFileSync} from 'node:child_process'
import path from 'node:path'
// A second loopback address stands in for the Wi-Fi address, so no network port is opened
const port=+(process.env.PF_TEST_PORT||'8182')+200,secure=port+200,root=path.resolve('..')
test.use({launchOptions:{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']}})
test('a phone joins over the encrypted address and records with its camera',async({browser})=>{
 const win=process.platform==='win32'
 const server=spawn(path.join(root,win?'.venv/Scripts/python.exe':'.venv/bin/python'),['-m','backend.phone'],{cwd:root,stdio:'ignore',env:{...process.env,PF_PORT:''+port,PF_PHONE_PORT:''+secure,PF_PHONE_HOST:'127.0.0.2',PF_DATA:'.check/phone-'+Date.now()}})
 try{
 const pc=await (await browser.newContext()).newPage()
 await expect.poll(()=>pc.request.get('http://127.0.0.1:'+port+'/api/health').then(r=>r.status(),()=>0),{timeout:15000}).toBe(200)
 const link=pc.waitForResponse('**/api/auth/phone')
 await pc.goto('http://localhost:'+port+'/#phone')
 const {url}=await (await link).json()
 await expect(pc.getByText('https://127.0.0.2:'+secure)).toBeVisible()
 await pc.screenshot({path:'../.check/phone-pc.png'})
 const {defaultBrowserType,...pixel}=devices['Pixel 7']
 const phone=await (await browser.newContext({...pixel,ignoreHTTPSErrors:true})).newPage()
 await phone.goto('https://127.0.0.2:'+secure);await expect(phone.getByLabel('Email')).toBeVisible()
 await phone.goto('about:blank');await phone.goto(url)
 await phone.locator('.card').first().getByTitle('Record video',{exact:true}).tap()
 expect(await phone.evaluate(()=>isSecureContext)).toBe(true)
 await expect.poll(()=>phone.locator('video').first().evaluate((v:HTMLVideoElement)=>v.videoWidth)).toBeGreaterThan(0)
 await phone.getByRole('button',{name:/^Record/}).first().tap()
 await expect(phone.locator('.recBar')).toBeVisible({timeout:10000});await phone.waitForTimeout(1500)
 await phone.locator('.recBar').getByTitle(/^Stop/).tap()
 await expect(phone.getByText('Save video')).toBeVisible()
 await phone.screenshot({path:'../.check/phone-take.png'})
 }finally{if(win)execFileSync('taskkill',['/pid',''+server.pid,'/t','/f'],{stdio:'ignore'});else server.kill()}
})
