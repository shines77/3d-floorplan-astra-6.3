import {existsSync} from 'node:fs'
import {tours} from '../src/tour.mjs'

// Offline sampling only. The interactive player uses its own display settings.
export const fps=60

export function exportJob(version){
 if(!Object.hasOwn(tours,version))throw Error('请指定演示版本 v5.1 或 v3.1')
 const base=`output/尊崇大三居-自动演示-${version}-1080p${fps}`
 let moviePath=base+'.mp4'
 for(let n=2;existsSync(moviePath);n++)moviePath=base+'-'+n+'.mp4'
 return {version,...tours[version],moviePath,
   videoPath:`.cache/tour-${version}-${fps}.h264`,
   audioPath:`.cache/tour-${version}.f32`}
}
