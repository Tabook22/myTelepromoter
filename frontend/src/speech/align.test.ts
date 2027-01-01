import {it,expect} from 'vitest'
import {parse} from '../reader/script'
import {Alignment} from './align'
import type {Script} from '../shared'
function reader(text:string){return new Alignment(parse({plain_text:text} as Script).words)}
it.each([
 ["Today we're building a tool.",'today we are building a tool',4],
 ['في مدينة مسقط اليوم','في مدينة مسقط اليوم',3],
 ['مرحباً بكم في درس Python اليوم','مرحبا بكم في درس python اليوم',5],
 ['أَهْـلًا وَسَهْلًا في عُمان ٢٠٢٦','اهلا وسهلا في عمان 2026',4],
 ['we have 25 students','we have twenty five students',3],
 ['welcome to the classroom','welcome to the clasroom',3],
])('matches %s',(script,speech,end)=>expect(reader(script).feed(speech).position).toBe(end))
it('holds on silence for ten seconds and side conversations then recovers',()=>{
 const a=reader('today we tell a story about school buses and roads')
 a.feed('today we tell')
 for(let ms=0;ms<10000;ms+=100)expect(a.feed('').position).toBe(2)
 for(const comment of ['cough','where is your phone','let me write something else'])expect(a.feed(comment).matched).toBe(false)
 expect(a.feed('a story about school').position).toBe(6)
})
it('skips five words then a sentence and permits a repeat',()=>{
 const a=reader('here we start one two three four five moving along now. Entire sentence to skip. Welcome home to our land.')
 a.feed('here we start')
 expect(a.feed('moving along now').position).toBe(10)
 expect(a.feed('welcome home to our land').position).toBe(19)
 expect(a.feed('moving along now').position).toBe(10)
})
it('does not leap to identical paragraphs and respects manual reset',()=>{
 const a=reader('Welcome back to our show.\nAnother day has come.\nWelcome back to our show.')
 expect(a.feed('welcome back to our show').position).toBe(4)
 a.reset(9);expect(a.feed('welcome back to our show').position).toBe(13)
})
it('rejects guest transcript and noise',()=>{
 const a=reader('HOST: Start right here.\nGUEST: I like that answer.\nHOST: What comes after this?')
 expect(a.feed('I like that answer',true,'HOST').matched).toBe(false)
 expect(a.feed('what comes after',true,'HOST').position).toBe(9)
})
it('measures local matching independent of script length',()=>{
 const a=reader('one two three four five six seven eight nine ten '.repeat(1000))
 const durations=[]
 for(let i=0;i<200;i++){a.reset(4870);const t=performance.now();a.feed('one two three four five six seven');durations.push(performance.now()-t)}
 console.log('10k words, 200 samples, p95 ms',durations.sort((a,b)=>a-b)[189])
 expect(a.position).toBe(4876)
})
