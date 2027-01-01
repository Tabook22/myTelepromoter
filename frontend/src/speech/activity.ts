// Tells speech from silence by loudness alone, against a room level it keeps learning.
// Nothing is recognised or sent anywhere, so it works offline and in any language.
export class SpeechActivity{
 speaking=false
 private history:{time:number,level:number}[]=[]
 private last=-Infinity
 private loud=0
 constructor(public hold=350,public sensitivity=5){}
 get floor(){
 // Gaps between syllables reach down to the room level even during long speech
 if(this.history.length<20)return .0015
 const sorted=this.history.map(x=>x.level).sort((a,b)=>a-b)
 return Math.min(.06,Math.max(.0008,sorted[Math.floor(sorted.length*.1)]))
 }
 feed(level:number,time:number){
 this.history.push({time,level})
 while(this.history[0].time<time-8000)this.history.shift()
 const margin=4.6-this.sensitivity*.32,floor=this.floor
 const start=Math.max(.012-this.sensitivity*.0016,floor*margin)
 // Continuing needs less than starting, so soft word endings do not stutter
 if(level>=(this.speaking?start*.6:start)){
 this.loud++
 // Two samples in a row, so a click or a tap does not move the text
 if(this.speaking||this.loud>1){this.last=time;this.speaking=true}
 }else{this.loud=0;if(time-this.last>this.hold)this.speaking=false}
 return this.speaking
 }
}
