const mobileRPC=(op,payload={})=>teamRPC(op,payload,undefined,true)
async function sendMedia(type,data,files){
 const job=crypto.randomUUID(),parts={},size=510*1024
 for(const [k,f] of Object.entries(files)){
 if(!f?.size||f.size>size*96)throw Error('ไฟล์ว่างหรือเกิน 47 MB')
 parts[k]={count:Math.ceil(f.size/size),size:f.size,type:f.type.split(';')[0]}
 }
 await mobileRPC('begin',{job,type,version:data.version||0,parts,data})
 try{
 for(const [kind,f] of Object.entries(files)){
 let next=0
 async function upload(){while(next<parts[kind].count){
 const seq=next++
 const bytes=await new Promise((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',').pop());r.onerror=fail;r.readAsDataURL(f.slice(seq*size,(seq+1)*size))})
 await mobileRPC('chunk',{job,kind,seq,bytes})
 }}
 await Promise.all([upload(),upload(),upload()])
 }
 await mobileRPC('finish',{job});return job
 }catch(e){await mobileRPC('cancel',{job}).catch(()=>{});throw e}
}
async function readMedia(job,kind,part,needed=()=>true){
 const chunks=[];let next=0
 async function load(){while(next<part.count){if(!needed())throw Error('cancelled')
 const seq=next++,str=await mobileRPC('read',{job,kind,seq})
 chunks[seq]=Uint8Array.from(atob(str),c=>c.charCodeAt(0))
 }}
 await Promise.all([load(),load(),load()])
 const blob=new Blob(chunks,{type:part.type})
 if(blob.size!==part.size)throw Error('รับไฟล์ไม่ครบ')
 return blob
}
async function makeCover(clip){
 const v=document.createElement('video'),url=URL.createObjectURL(clip)
 v.muted=true;v.playsInline=true
 try{
 await new Promise((ok,fail)=>{v.onloadeddata=ok;v.onerror=()=>fail(Error('อ่านคลิปไม่ได้'));v.src=url})
 if(!v.videoWidth)throw Error('วิดีโอไม่มีภาพ');const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight
 c.getContext('2d').drawImage(v,0,0)
 return await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.94))
 }finally{URL.revokeObjectURL(url)}
}

