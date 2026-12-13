import {execFileSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {duration,fps} from '../src/tour.mjs'
mkdirSync('output',{recursive:true})
const file='output/尊崇大三居-自动演示-v2-1080p30.mp4'
execFileSync('ffmpeg',[
 '-hide_banner','-loglevel','warning','-y','-r',String(fps),'-f','h264','-i','.cache/tour-v2.h264',
 '-f','f32le','-ar','48000','-ac','2','-i','.cache/tour-v2.f32',
 '-c:v','libx264','-threads','6','-preset','fast','-crf','17','-pix_fmt','yuv420p',
 '-maxrate','12M','-bufsize','24M','-g',String(2*fps),'-r',String(fps),
 '-af','loudnorm=I=-18:TP=-2:LRA=10','-ar','48000','-c:a','aac','-b:a','192k',
 '-metadata','title=尊崇大三居 · 154.8 m²','-t',String(duration),'-movflags','+faststart',file
],{stdio:'inherit'})
const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file]))
const [video,audio]=streams
if(video.width!==1920||video.height!==1080||+video.nb_frames!==Math.round(fps*duration)||video.avg_frame_rate!==fps+'/1'||
 Math.abs(+video.duration-duration)>.042||audio.channels!==2||Math.abs(+audio.duration-duration)>.05)
 throw Error('Invalid stream or duration')
console.log(file, video.nb_frames, video.duration, audio.duration)
