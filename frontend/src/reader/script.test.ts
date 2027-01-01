import {it,expect} from 'vitest'
import {parse,adjacent,pausesAfter,fitSpeed} from './script'
import type {Script} from '../shared'
it('preserves paragraph and sentence boundaries and excludes presenter cues',()=>{
 const b=parse({plain_text:'HOST: Hello there. How are you?\nGUEST: [SMILE] أهلاً [توقف ٢ث] بكم'} as Script)
 expect(b.words.map(w=>w.raw)).toEqual(['Hello','there.','How','are','you?','أهلاً','بكم'])
 expect(adjacent(b.words,0,'sentence',1)).toBe(2)
 expect(adjacent(b.words,4,'para',1)).toBe(5)
 expect(adjacent(b.words,6,'para',-1)).toBe(0)
})

it('times pause cues, merges neighbours and ignores them at the edges',()=>{
 const b=parse({plain_text:'[PAUSE 4s] One two [PAUSE 2s] [PAUSE] three\n[توقف ٣ث]\nfour [SMILE] five [PAUSE 9s]'} as Script)
 expect(b.pauses).toEqual([{index:2,seconds:3},{index:3,seconds:3}])
 expect(pausesAfter(b,0)).toBe(6)
 expect(pausesAfter(b,2)).toBe(3)
})
it('fits the speed to a time that includes pauses',()=>{
 expect(fitSpeed(120,0,60)).toBe(120)
 expect(fitSpeed(120,10,70)).toBe(120)
 expect(fitSpeed(120,70,60)).toBeNull()
})
