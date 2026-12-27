const prodRPC=(op,payload={})=>teamRPC(op,payload,undefined,'production')
const states=new Map(),starting=new Set()
function statusFor(job){
 if(job?.state?.startsWith('fix_'))return ({fix_queue:'เข้าคิวแก้แล้ว',fix_prep:'กำลังเตรียมแก้',fix_ready:'รอสร้างคลิปใหม่',fix_edit:'รอรวมงานแก้',fix_render:'กำลังรวมงานแก้',fix_check:'ตรวจงานแก้บนคอม'})[job.state]||'กำลังแก้'
 if(job?.state==='voicing')return 'กำลังพากย์ด้วย VoxCPM2'
 if(job?.state==='voice_check')return 'ตรวจบทและเสียงบนคอม'
 if(job?.state?.startsWith('meta'))return ({meta_ready:'รอ Meta AI',meta1:'Meta AI · ฉาก 1/2',meta2:'Meta AI · ฉาก 2/2',meta_check:'ตรวจ Meta AI บนคอม',meta_draft:'รอพากย์เสียง'})[job.state]||'ตรวจสถานะ'
 if(job?.state==='failed'&&job.capture==='failed')return 'ตรวจลิงก์ TikTok · ลองใหม่'
 if(job?.state==='waiting'&&!job.photo&&!job.capture)return 'กำลังดึงรูปจาก TikTok'
 if(!job)return 'เปิดงาน'
 if(job.state==='waiting'&&!job.photo&&job.capture)return job.capture==='failed'?'ดึงรูปไม่ได้ · ลองอีกครั้ง':'กำลังดึงรูปสินค้า'
 if(job.state==='waiting')return !job.photo?(job.guide?'รอรูป':'รอรูปและ Skill'):job.guide?'เข้าคิวแล้ว':'รอ Skill'
 return ({running:'กำลังผลิต',prepared:'เตรียมคำสั่งแล้ว',failed:'ลองอีกครั้ง',review:'ตรวจงาน'})[job.state]||'เปิดงาน'
}
async function asPhoto(file){
 if(!file)return null
 const bitmap=await createImageBitmap(file)
 const c=document.createElement('canvas'),scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height))
 c.width=bitmap.width*scale;c.height=bitmap.height*scale
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);bitmap.close()
 return c.toDataURL('image/jpeg',.87).split(',')[1]
}
async function confirmDraft(row){
 try{
 await prodRPC('confirm_showcase',{data:{id:row.id,tiktok:row.tiktok,variant:row.variant||''}})
 row.showcase=true;save(row)
 }catch{el('productionInfo').textContent='ยังยืนยัน Showcase ไม่สำเร็จ กรุณาลองอีกครั้ง'}
 refresh()
}
async function startJob(row,draft=false){
 const job=states.get(row.id),msg=el('productionInfo')
 if(job?.state?.startsWith('fix_')){msg.textContent=statusFor(job);return}
 if(row.status==='รอตรวจ'||row.status==='ผ่าน'||(job?.state==='review'&&row.status!=='ต้องแก้')){location.href='/clips.html';return}
 if(starting.has(row.id))return
 if(row.draftProduct&&!row.showcase&&job?.state==='failed')draft=true
 if((!draft&&!row.showcase)||!valid(row.tiktok,'tiktok.com')){msg.textContent='แถว '+row.number+' · ใส่ลิงก์ TikTok และติ๊ก Showcase';return}
 if(job?.state?.startsWith('meta')){msg.textContent=statusFor(job);return}
 if(job?.state==='running'){msg.textContent='งานนี้กำลังผลิตอยู่';return}
 starting.add(row.id);refresh()
 try{
 const data=Object.fromEntries(['id','number',...fields,'coverName','coverFeature','coverPlace','showcase'].map(k=>[k,row[k]]))
 if(draft||row.draftProduct)data.fromLookup=true; if(draft)data.showcase=false
 if(!data.name||!row.image)data.name='กำลังดึงข้อมูล TikTok'
 const j=await prodRPC('start',{data,photo:data.name==='กำลังดึงข้อมูล TikTok'?null:await asPhoto(row.image)})
 if(draft){row.draftProduct=true;save(row)}
 states.set(row.id,j)
 msg.textContent='แถว '+row.number+' · '+statusFor(j)+(!j.photo&&!j.capture?' · รอค้นหา':'')+(!j.guide?' · งานจะเริ่มเมื่อ Admin อัปโหลด Skill':'')
 }catch(err){msg.textContent='เปิดงานไม่ได้ · '+err.message}finally{starting.delete(row.id);refresh()}
}
async function pull(){
 const list=await prodRPC('list')
 if(location.pathname!=='/mobile.html'&&window.gVTableReady){for(const r of rows){const j=list.find(x=>x.product===r.id);if(j&&el('productionInfo').textContent.startsWith('แถว '+r.number+' · '))el('productionInfo').textContent='แถว '+r.number+' · '+statusFor(j)+(j.capture==='failed'?' หรือแนบรูปเอง':'')}}
 states.clear();list.forEach(j=>states.set(j.product,j))
 if(location.pathname==='/mobile.html'){
 for(const n of document.querySelectorAll('[data-fix]')){const j=states.get(n.dataset.fix);if(j)n.textContent='รุ่น '+j.seq+' · '+statusFor(j)}
 for(const btn of document.querySelectorAll('[data-launch]'))btn.textContent=statusFor(states.get(btn.dataset.launch))
 return
 }
 if(!window.gVTableReady)return
 let dirty=false
 for(const row of rows){
 if(!row.tiktok)continue
 const item=list.find(j=>j.draftLink===row.tiktok&&(j.variant||'')===(row.variant||''))
 if(!item)continue
 if(item.product!==row.id){
 if(states.has(row.id)||rows.some(r=>r.id===item.product))continue
 const tx=db.transaction('products','readwrite')
 tx.objectStore('products').delete(row.id)
 row.id=item.product;tx.objectStore('products').put(row)
 dirty=true
 }
 if(!row.draftProduct||row.showcase!==item.confirmed||item.draftName!==row.name){
 Object.assign(row,{draftProduct:true,showcase:item.confirmed,name:item.draftName})
 save(row);dirty=true
 }
 }
 if(dirty)render()
 if(rows.some(r=>states.get(r.id)?.state==='review'&&!r.clip)){
  const data=await teamRPC('list')
  for(const r of rows){
   const j=states.get(r.id)
   if(j?.state!=='review'||r.clip)continue
   const x=data.find(t=>t.id===r.id)
   if(x&&x.version===j.seq&&(x.status!==r.status||x.version!==r.version||x.clipName!==r.clipName)){
    Object.assign(r,{clipName:x.clipName,name:x.name||r.name,shopee:x.shopee||r.shopee,version:x.version,status:x.status,revision:x.revision,note:x.note});save(r);render()
   }
  }
 }
 refresh()
}
if(location.pathname==='/mobile.html'){
 window.launchProduct=(item,parent)=>{
 const button=document.createElement('button');button.dataset.launch=item.data.id;button.textContent=statusFor(states.get(item.data.id))
 button.onclick=async()=>{
 const j=states.get(item.data.id)
 if(j&&j.state!=='failed'&&j.state!=='review'&&j.capture!=='failed'){document.getElementById('notice').textContent=statusFor(j);return}
 if(j?.state?.startsWith('meta')){document.getElementById('notice').textContent=statusFor(j);return}
 if(j?.state==='review'){document.querySelector('#tabs button')?.click();return}
 button.disabled=true
 try{const data={...item.data}
 const r=await prodRPC('start',{data});states.set(item.data.id,r);button.textContent=statusFor(r);document.getElementById('notice').textContent=item.data.name+' · '+button.textContent}
 catch(e){document.getElementById('notice').textContent=e.message}finally{button.disabled=false}
 }
 parent.append(button)
 }
}
pull().catch(()=>{})
setInterval(()=>{if(!document.hidden)pull().catch(()=>{})},12000)




