import {readFile,writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {memoDocument} from './src/memo.js'
const read=path=>readFile(path,'utf8')
const bundle=await build({entryPoints:['src/main.js'],bundle:true,write:false,format:'iife',target:'es2021',legalComments:'inline',minify:true})
const memoCSS=await read('src/memo.css')
const awaitedCSS=await read('src/style.css')+'\n'+memoCSS
await writeFile('新西兰南岛自驾新手备忘录.html',memoDocument(memoCSS))
const html=(await read('src/layout.html')).replace('/* CSS */',()=>awaitedCSS).replace('/* JS */',()=>bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')).replace('<!-- licenses -->','<!--\n'+await read('node_modules/three/LICENSE')+'\n-->')
await writeFile('南岛自驾模拟器.html',html)
console.log('已生成离线版南岛自驾模拟器',Math.round(Buffer.byteLength(html)/1024),'KiB')
