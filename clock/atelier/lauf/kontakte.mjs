// K29 · discrete sounds of the mechanism. Model contacts, never a
// recording of the Celle bells. Times are seconds on the camera clock.
export function palletEvents(u,run){
 const phase=u.cycle,swing=u.assumed.swing,period=swing*2
 const stops=[]
 for(let i=1;i<phase.length-1;i++){
  // The wheel leaves one pallet, advances, then recoils on the other.
  // The local peak at this reversal gives the landing sample.
  if(phase[i][1]>phase[i-1][1]&&phase[i][1]>phase[i+1][1]){
   stops.push([i*period/(phase.length-1),i])
  }
 }
 if(stops.length!==2)throw new Error('two pallet contacts expected')
 const first=run.frame(0).sec,last=run.frame(run.total).sec
 const ticks=[]
 for(let j=Math.floor(first/period);j<=Math.floor(last/period);j++){
  for(const [phaseTime,index] of stops){
   const sec=j*period+phaseTime
   if(sec<first||sec>last)continue
   let at=sec+run.lead
   if(sec<0){
    // Invert the very same eased and accelerated approach as the scene.
    let lo=0,hi=run.lead
    for(let i=0;i<32;i++){
     const x=.5*(lo+hi),a=(run.lead-x)/run.lead
     if(x-run.lead-236*a*a*(3-2*a)<sec)lo=x
     else hi=x
    }
    at=.5*(lo+hi)
   }
   const v=Math.max(0,1-at/run.lead)
   const speed=1+236*6*v*(1-v)/run.lead
   ticks.push({at,sec,index,left:index<phase.length/2,speed})
  }
 }
 return ticks
}
export function eventRow(u,run){
 return [...palletEvents(u,run).map(v=>({at:v.at,tick:v})),...run.hits.map((at,i)=>({at,bell:i+1}))].sort((a,b)=>a.at-b.at)
}
