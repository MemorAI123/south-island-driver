import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const port=Number(process.env.PORT||8193)
createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost')
  if(u.pathname!=='/'&&u.pathname!=='/index.html'){res.writeHead(404).end();return}
  try{
    const file=await readFile(new URL('./南岛自驾模拟器.html',import.meta.url))
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(file)
  }catch{res.writeHead(503).end('Run npm run build')}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'))
