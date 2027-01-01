import {it,expect} from 'vitest'
import {drag,fit,smallest} from './box'
const b={x:20,y:10,w:60,h:40}
it('moves but never leaves the screen',()=>{
 expect(drag(b,'move',5,5)).toEqual({x:25,y:15,w:60,h:40})
 expect(drag(b,'move',500,-500)).toEqual({x:40,y:0,w:60,h:40})
})
it('resizes from a corner and holds the opposite one',()=>{
 expect(drag(b,'se',10,10)).toEqual({x:20,y:10,w:70,h:50})
 expect(drag(b,'nw',10,5)).toEqual({x:30,y:15,w:50,h:35})
 const tiny=drag(b,'nw',500,500)
 expect(tiny).toMatchObject(smallest);expect(tiny.x+tiny.w).toBe(80);expect(tiny.y+tiny.h).toBe(50)
 expect(drag(b,'se',500,500)).toEqual({x:20,y:10,w:80,h:90})
})
it('repairs an impossible box',()=>expect(fit({x:90,y:-5,w:200,h:1})).toEqual({x:0,y:0,w:100,h:smallest.h}))
