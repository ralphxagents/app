import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
mkdirSync('dist/app',{recursive:true})
writeFileSync('dist/app/index.html',readFileSync('dist/index.html','utf8').replace('<head>','<head><base href="/">').replace('RalphX — Agent permissions on X Layer','Agent desk · RalphX'))
