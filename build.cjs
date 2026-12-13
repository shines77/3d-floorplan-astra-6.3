const fs=require('fs'), esbuild=require('esbuild')
const maps=Object.fromEntries(fs.readdirSync('src/maps').sort().map(name=>{
 const [id,ext]=name.split('.')
 const type=ext==='jpg'?'jpeg':'webp'
 return [id,'data:image/'+type+';base64,'+fs.readFileSync('src/maps/'+name).toString('base64')]
}))
const result=esbuild.buildSync({entryPoints:['src/app.js'],define:{__HINGES__:JSON.stringify(require('./tools/hinge-clips.cjs')),__RESIDENCE_MAPS__:JSON.stringify(maps)},bundle:true,write:false,minify:true,legalComments:'inline',format:'esm',target:'es2022'})
const ref=fs.readFileSync('floorplans/三室两厅两卫-尊崇大三居-户型平面图.jpg').toString('base64')
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync('dist/index.html',fs.readFileSync('src/view.html','utf8').replace('@plan',ref).replace('@script',()=>result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')).replace('@license',fs.readFileSync('node_modules/three/LICENSE','utf8')))
