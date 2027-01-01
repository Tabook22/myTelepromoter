import {defineConfig} from '@playwright/test'
import path from 'node:path'
const port=process.env.PF_TEST_PORT||'8182'
export default defineConfig({
 testDir:'./e2e',workers:1,timeout:30000,
 use:{baseURL:'http://127.0.0.1:'+port+'',screenshot:'only-on-failure'},
 webServer:{command:(process.platform==='win32'?'.venv\\Scripts\\python.exe':'.venv/bin/python')+' -m uvicorn backend.main:app --port '+port+' --no-access-log',cwd:path.resolve('..'),env:{PF_LOCAL:'1',PF_DATA:'.check/'+Date.now()+'-'+port,PF_HTTPS:'0',PF_ORIGIN:'http://127.0.0.1:'+port+''},url:'http://127.0.0.1:'+port+'/api/health',timeout:60000}
})
