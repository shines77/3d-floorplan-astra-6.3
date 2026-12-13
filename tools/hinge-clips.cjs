// Strip the WAV header once at build time. The offline player needs no
// requests or asynchronous audio decoding on the first door interaction.
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const clips={}
for(const key of ['room-open-alt','room-close','room-close-alt','cabinet-open',
                  'cabinet-open-alt','cabinet-close','cabinet-close-alt','swing']){
    const wav=readFileSync(join(__dirname,'../src/sounds',key+'.wav'))
    if(wav.toString('ascii',8,16)!=='WAVEfmt '||wav.readUInt16LE(20)!==1||
       wav.readUInt16LE(22)!==1||wav.readUInt32LE(24)!==24000||wav.readUInt16LE(34)!==16||
       wav.toString('ascii',36,40)!=='data'||wav.readUInt32LE(40)!==wav.length-44)
      throw Error(key+' must be 24 kHz mono PCM16 with a 44-byte WAV header')
    clips[key]=wav.subarray(44).toString('base64')
}
module.exports=clips
