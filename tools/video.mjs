import {createInterface} from 'node:readline'
import {spawnSync} from 'node:child_process'
import {exportJob,fps} from './export-paths.mjs'

const versions=new Map([['1','v5.1'],['移镜版','v5.1'],['漫游版','v5.1'],['v5.1','v5.1'],
 ['2','v3.1'],['横摇版','v3.1'],['v3.1','v3.1']])
async function choose(){
 console.log('请选择要导出的自动演示版本\n  1  移镜版 v5.1\n  2  横摇版 v3.1')
 const input=createInterface({input:process.stdin,output:process.stdout})
 try{
   process.stdout.write('输入 1 或 2，按回车确认 > ')
   for await(const line of input){
     const version=versions.get(line.trim().toLowerCase())
     if(version)return version
     process.stdout.write('请选择 1 或 2 > ')
   }
 }finally{input.close()}
}
const args=process.argv.slice(2),dry=args.includes('--dry-run')
const choices=args.filter(a=>a!=='--dry-run')
const version=choices.length===0?await choose():choices.length===1&&versions.get(choices[0].toLowerCase())
if(!version){
 console.error('未选择有效版本，已取消。可使用 npm run video -- v5.1 或 npm run video -- v3.1')
 process.exit(1)
}
const {duration,moviePath}=exportJob(version)
console.log(version,duration+' s',Math.round(duration*fps)+' 帧',moviePath)
if(!dry){
 for(const script of ['build.cjs','tools/render.mjs','tools/soundtrack.mjs','tools/encode.mjs']){
   const result=spawnSync(process.execPath,[script,version],{stdio:'inherit'})
   if(result.error)throw result.error
   if(result.status!==0)process.exit(result.status??1)
 }
}
