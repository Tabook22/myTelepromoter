import {it,expect} from 'vitest'
import {pickType,fileName,constraints,shotDefaults} from './recording'
it('prefers MP4, raises the level for 4K and falls back to WebM',()=>{
 expect(pickType(1920,()=>true)).toBe('video/mp4;codecs=avc1.64002A,mp4a.40.2')
 expect(pickType(3840,()=>true)).toContain('avc1.640033')
 expect(pickType(1920,t=>t.startsWith('video/webm'))).toBe('video/webm;codecs=vp9,opus')
 expect(pickType(1920,()=>false)).toBe('')
})
it('builds safe file names and keeps Arabic titles',()=>{
 const date=new Date(2027,0,2,3,4,5)
 expect(fileName('My: script / one?','video/mp4',date)).toBe('My script one 2027-01-02 03.04.05.mp4')
 expect(fileName('مرحبا','video/webm',date)).toBe('مرحبا 2027-01-02 03.04.05.webm')
 expect(fileName('???','video/webm',date)).toMatch(/^Recording /)
})
it('uses a chosen camera exactly but drops it on fallback',()=>{
 const shot={...shotDefaults,camera:'a',mic:'b'}
 expect(constraints(shot).video).toMatchObject({deviceId:{exact:'a'}})
 expect(constraints(shot,false).video).toMatchObject({facingMode:{ideal:'user'}})
 expect(constraints({...shot,sound:false}).audio).toBe(false)
})
