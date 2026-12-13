const fs=require('fs'), esbuild=require('esbuild')
const result=esbuild.buildSync({entryPoints:['src/app.js'],bundle:true,write:false,minify:true,legalComments:'inline',target:'es2020'})
const ref=fs.readFileSync('src/plan.jpg').toString('base64')
fs.writeFileSync('index.html',fs.readFileSync('src/view.html','utf8').replace('@plan',ref).replace('@script',()=>result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')).replace('@license',fs.readFileSync('node_modules/three/LICENSE','utf8')))

