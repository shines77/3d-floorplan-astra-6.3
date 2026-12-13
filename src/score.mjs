// Self-contained DSP shared by the export and the offline player's worker.
export function compose(rate,duration,onBar,score){
  const n=rate*duration,pcm=new Float32Array(n*2)
  const tau=Math.PI*2,bars=score?.bars??40,beat=score?.beat??duration/(4*bars)
  let seed=1551
  function noise(){seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/2147483648-1}
  // Reuse dry notes, leaving pan, dynamics and the end-of-track fade per voice.
  const notes=new Map()
  function voice(time,length,pan,volume,tone,id){
   const left=volume*Math.sqrt(1-pan),right=volume*Math.sqrt(1+pan)
   const start=Math.round(time*rate),end=Math.min(n,start+Math.floor(length*rate))
   if(start>=end)return
   let wave=notes.get(id)
   if(id!==undefined&&!wave){
     wave=new Float64Array(end-start)
     for(let i=0;i<wave.length;i++)wave[i]=tone(i/rate)
     notes.set(id,wave)
   }
   for(let i=start;i<end;i++){
     const sample=wave?wave[i-start]:tone((i-start)/rate)
     const value=sample*Math.min(1,(end-i)/(rate/60))
     pcm[i*2]+=value*left;pcm[i*2+1]+=value*right
   }
  }
  function key(at,midi,vol,pan,decay=1){
   const w=tau*440*2**((midi-69)/12)
   voice(at,4.8*decay,pan,vol,t=>{
     const a=w*t,d=Math.exp(-t/decay)
     return Math.min(1,t/.012)*d*(.72*Math.sin(a)+.28*Math.sin(a*1.0018)+
      .27*d*Math.sin(2.001*a)+.13*d*d*Math.sin(3.003*a)+.028*d**5*Math.sin(5.018*a))
   },midi+':'+decay)
  }
  const chords=[
   [38,54,57,61,64],[33,52,57,59,61],[35,50,54,57,61],[31,50,55,59,62],
   [40,55,59,62,66],[37,52,57,61,64],[31,50,54,59,62],[33,52,55,59,64]
  ]
  const motifs=[[69,73,76,74],[71,69,64],[66,69,73,71],[69,66,62],[67,71,74,76],[73,69,64],[66,71,69,66],[64,62,61]]
  for(let bar=0;bar<bars;bar++){
   const last=bar===bars-1,k=last?0:bar%8,start=bar*beat*4,c=chords[k]
   const kitchen=score?start+2*beat>=score.kitchen&&start<score.balcony:bar>=8&&bar<=15
   const quiet=score&&start>=score.night&&start<score.lights
   const vol=kitchen?.69:(score?quiet:bar>=28&&bar<32)?.83:1
   key(start,c[0],.067*vol,-.09,1.34)
   for(let j=1;j<5;j++){
     const midi=c[j],pan=(j-2.5)*.27,w=tau*440*2**((midi-69)/12)
     voice(start,4.9,pan,.012*vol,t=>Math.min(1,t/.79)*Math.min(1,(4.9-t)/1.85)*
       (Math.sin(w*t)+.5*Math.sin(w*t*.998)+.18*Math.sin(w*t*2.001)),midi)
     key(start+.034*j,midi,.024*vol,pan,.91)
   }
   if(last){key(start+.32,74,.063,0,1.65);onBar?.(bars);break}
   // Let the room switches breathe, then answer the melody an octave above
   // the pad as the apartment lights up. Keep the original piano pulse.
   if(score&&start>=score.lights&&start<score.dawn){
     key(start+beat,c[3]+12,.018,-.23,1.12)
     key(start+beat*3,c[4]+12,.022,.23,1.18)
   }
   const melody=motifs[k]
   const pattern=bar%3===0?[0,1.5,2.5,3.5]:[.5,1.5,2,3]
   for(let j=0;j<melody.length;j++){
     if(bar<2&&j>0||kitchen&&j%2||bar%8===7&&j>1)continue
     const note=melody[j]+(bar>=16&&bar<24?-12:0)
     key(start+beat*pattern[j]+.02*noise(),note,(.043+.006*noise())*vol*(quiet?.72:1),.22*noise(),1.06)
   }
   if(bar>2&&bar<bars-2&&!quiet){
     key(start+beat*2.5,c[2],.024*vol,-.33,.7)
     key(start+beat*3.5,c[3],.022*vol,.34,.75)
   }
   onBar?.(bar+1)
  }
  notes.clear()
  // Short stereo reflections with distinct delays for each ear.
  for(const [seconds,g] of [[.037,.17],[.071,.14],[.143,.13],[.263,.135],[.399,.11]]){
   const lag=Math.round(seconds*rate)*2
   for(let i=lag;i<pcm.length;i++)pcm[i]+=g*pcm[(i-lag)^1]
  }
  function finish(){
    for(let i=0;i<n;i++){
     const g=Math.max(0,Math.min(1,i/(rate*.31),(n-i)/(rate*2.18)))
     pcm[2*i]*=g;pcm[2*i+1]*=g
    }
  }
  return {pcm,tau,voice,noise,finish}
}
