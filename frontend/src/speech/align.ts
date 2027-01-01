import {Word} from '../reader/script'

const numeral:Record<string,string>=Object.fromEntries('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ').map((n,i)=>[n,String(i)]))
const tens:Record<string,number>={twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90}
const contraction:Record<string,string>={"i'm":"i am","can't":"can not","won't":"will not","we're":"we are","it's":"it is","they're":"they are","let's":"let us","that's":"that is","you're":"you are","i've":"i have","we've":"we have","i'll":"i will","you'll":"you will"}
export function normalize(text:string){
 const raw=text.normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/[ىئ]/g,'ي').replace(/ؤ/g,'و').replace(/ة/g,'ه')
 .replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16)).replace(/[’‘]/g,"'").replace(/(?<=\d)[,٬](?=\d{3}\b)/g,'')
 .replace(/[a-z]+'[a-z]+/g,w=>contraction[w]||w.replace(/n't$/,' not')).replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g,(_,a,b)=>String(tens[a]+Number(numeral[b])))
 return (raw.match(/[\p{L}\p{N}]+/gu)||[]).map(w=>Object.hasOwn(numeral,w)?numeral[w]:Object.hasOwn(tens,w)?String(tens[w]):w)
}
function similarity(a:string,b:string,fuzzy:boolean){
 if(a===b)return 1
 if(!fuzzy||Math.min(a.length,b.length)<4||Math.max(a.length,b.length)>42||Math.abs(a.length-b.length)>2)return 0
 let d=Array.from({length:b.length+1},(_,i)=>i)
 for(let i=1;i<=a.length;i++){
 const next=[i]
 for(let j=1;j<=b.length;j++)next.push(Math.min(d[j]+1,next[j-1]+1,d[j-1]+Number(a[i-1]!==b[j-1])))
 d=next
 }
 const sim=1-d[b.length]/Math.max(a.length,b.length)
 return sim>=.74?sim:0
}
type Cell={score:number,hits:number,quality:number,gaps:number,first:number}
const zero:Cell={score:0,hits:0,quality:0,gaps:0,first:-1}
export class Alignment{
 position=0
 history:string[]=[]
 tokens:{token:string,word:Word}[]
 constructor(words:Word[],public fuzzy=true){this.tokens=words.flatMap(word=>normalize(word.raw).map(token=>({token,word})))}
 reset(position:number){this.position=position;this.history=[]}
 // A bounded local alignment must end on the latest recognized word.
 // Old matching prefixes cannot drag the display forward through an unrelated aside.
 feed(text:string,final=true,speaker=''){
 const spoken=normalize(text)
 const recent=[...this.history,...spoken].slice(-14)
 if(final)this.history=recent
 const hold={position:this.position,confidence:0,matched:false}
 if(!spoken.length)return hold
 let lo=0,hi=this.tokens.length
 while(lo<hi){const m=(lo+hi)>>1;if(this.tokens[m].word.index<this.position-36)lo=m+1;else hi=m}
 const window=this.tokens.slice(lo,lo+150).filter(t=>t.word.index<=this.position+68&&(!speaker||!t.word.speaker||t.word.speaker===speaker))
 let prev=Array<Cell>(window.length+1).fill(zero)
 let best=hold,rank=0
 for(let i=0;i<recent.length;i++){
 const curr=[zero]
 for(let j=0;j<window.length;j++){
 const {token,word}=window[j],sim=similarity(token,recent[i],this.fuzzy)
 const diag=prev[j]
 const candidate:Cell={score:diag.score+(sim?sim*2:-1.65),hits:diag.hits+Number(sim>0),quality:diag.quality+sim,gaps:diag.gaps+Number(!sim),first:diag.first<0?word.index:diag.first}
 const gap=prev[j+1].score>curr[j].score?prev[j+1]:curr[j]
 curr.push(gap.score-1.3>Math.max(0,candidate.score)?{...gap,score:gap.score-1.3,gaps:gap.gaps+1}:candidate.score>0?candidate:zero)
 if(i!==recent.length-1||!sim)continue
 const distance=word.index-this.position,near=Math.abs(distance)
 const need=distance>=0&&distance<=1?1:near<5?2:near<=24?3:5
 const confidence=candidate.quality/(candidate.hits+candidate.gaps*.7)
 if(candidate.hits<need||confidence<.68||candidate.hits===1&&(sim<1||token.length<2||recent.length>1&&distance!==1))continue
 if(distance<0&&candidate.hits<(near<=16?3:5))continue
 const value=candidate.score-.055*near-(distance<0?.45:0)
 if(value>rank){best={matched:true,position:word.index,confidence};rank=value}
 }
 prev=curr
 }
 if(best.matched)this.position=best.position
 return best
 }
}
