import {build} from 'esbuild'
import fs from 'node:fs'
const result=await build({entryPoints:['foundation.js'],bundle:true,minify:true,write:false})
const notices=['post-quantum','hashes'].map(x=>fs.readFileSync('node_modules/@noble/'+x+'/LICENSE','utf8')).join('\n')
fs.writeFileSync('RalphX.html',fs.readFileSync('foundation.html','utf8').replace('/*APP*/',()=>result.outputFiles[0].text)+'<!--'+notices+'-->')
