import {test,expect} from '@playwright/test'
import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import path from 'node:path'
test('a newer version replaces the saved copy without refreshing by hand',async({page})=>{
 const types:Record<string,string>={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'}
 let version=1
 const server=createServer((q,r)=>{let file=q.url!.split('?')[0];if(file==='/')file='/index.html';const full=path.resolve('dist','.'+file)
 if(file.startsWith('/api/')){r.writeHead(401,{'Content-Type':'application/json'}).end('{}');return}
 if(!existsSync(full)){r.writeHead(404).end();return}
 r.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'})
 r.end(file==='/sw.js'?readFileSync(full,'utf8')+'\n//'+version:file==='/index.html'?readFileSync(full,'utf8').replace('<head>','<head><meta name="v" content="'+version+'">'):readFileSync(full))})
 await new Promise<void>(ok=>server.listen(0,'127.0.0.1',ok))
 try{
 const url='http://127.0.0.1:'+(server.address() as {port:number}).port+'/'
 await page.goto(url);await page.evaluate(()=>navigator.serviceWorker.ready)
 await page.reload();expect(await page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true)
 await page.goto('about:blank');version=2
 let loads=0;page.on('load',()=>loads++)
 await page.goto(url+'#phone')
 await expect.poll(()=>loads,{timeout:10000}).toBe(2)
 expect(page.url()).toContain('#phone')
 await page.waitForTimeout(1500);expect(loads).toBe(2)
 }finally{server.closeAllConnections();server.close()}
})
