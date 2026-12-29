// Same events and resonators as the running scene, rendered on an
// offline Web Audio graph to author the optional audio track of the film.
import {eventRow} from './kontakte.mjs'
import {Klang} from './klang29.ts'
import {sequence} from './bewegung.mjs'
export async function make(u:unknown){
 const run=sequence(u,0)
 const tones=new Klang()
 const events=eventRow(u,run)
 const data=await tones.film(events,18)
 const hits=run.hits
 const stats={hits,ticks:events.filter(e=>'tick'in e).map(e=>e.at),full:run.total}
 return {data,stats}
}
