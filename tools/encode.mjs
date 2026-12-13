import {execFileSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {exportJob,fps} from './export-paths.mjs'
const {audioPath,videoPath,moviePath:file,duration}=exportJob(process.argv[2])
mkdirSync('output',{recursive:true})
execFileSync('ffmpeg',[
 '-hide_banner','-loglevel','warning','-n','-r',String(fps),'-f','h264','-i',videoPath,
 '-f','f32le','-ar','48000','-ac','2','-i',audioPath,
 '-c:v','libx264','-threads','6','-preset','fast','-crf','17','-pix_fmt','yuv420p',
 '-maxrate','24M','-bufsize','48M','-g',String(2*fps),'-r',String(fps),
 '-af','loudnorm=I=-18:TP=-2:LRA=10','-ar','48000','-c:a','aac','-b:a','192k',
 '-metadata','title=尊崇大三居 · 154.8 m²','-t',String(duration),'-movflags','+faststart',file
],{stdio:'inherit'})
const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file]))
const [video,audio]=streams
if(video.width!==1920||video.height!==1080||+video.nb_frames!==Math.round(fps*duration)||video.avg_frame_rate!==fps+'/1'||
 Math.abs(+video.duration-duration)>.042||audio.channels!==2||Math.abs(+audio.duration-duration)>.05)
 throw Error('Invalid stream or duration')
// Packet order can differ from presentation order when H.264 uses B-frames.
const times=execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','packet=pts',
 '-of','csv=p=0',file],{encoding:'utf8'}).trim().split(/\r?\n/).map(Number).sort((a,b)=>a-b)
const [num,den]=video.time_base.split('/').map(Number)
if(times.length!==Number(video.nb_frames)||times.some((pts,i)=>pts*num*fps!==i*den))
 throw Error('Missing or irregular presentation timestamps')
console.log(file, video.nb_frames, video.duration, audio.duration)
