const sending=new Set()
function queueReview(row){
 if(sending.has(row.id)||!row.clip||row.reviewJob)return
 sending.add(row.id)
 const v=row.version
 const set=text=>{if(row.version!==v)return;row.sendState=text;save(row);el('info').textContent='แถว '+row.number+' · '+text
 if(selected===row.id){el('sendState').textContent=text;el('retryReview').hidden=sending.has(row.id)||!!row.reviewJob}}
 async function upload(){
 set('กำลังส่งตรวจบนมือถือ')
 const data=Object.fromEntries(['id','number',...fields,'tiktok','shopee','sourceChannel','version','status','revision','note','showcase','imageJob'].map(k=>[k,row[k]]))
 const files={clip:row.clip,cover:row.coverFile||await makeCover(row.clip)}
 if(row.voiceFile)files.voice=row.voiceFile
 if(v!==row.version)return
 await teamRPC('sync',[data])
 const job=await sendMedia('review',data,files)
 if(v!==row.version)return
 row.reviewJob=job;set('ส่งตรวจแล้ว · เปิดหน้าตรวจงานเพื่ออนุมัติ')
 }
 upload().catch(e=>{set('ส่งตรวจไม่สำเร็จ · '+e.message)}).finally(()=>{sending.delete(row.id);if(v!==row.version)queueReview(row);else if(selected===row.id)el('retryReview').hidden=!!row.reviewJob})
}
el('retryReview').onclick=()=>queueReview(rows.find(x=>x.id===selected))
async function decisions(){
 const pending=rows.filter(r=>r.reviewJob&&r.status==='รอตรวจ')
 if(!pending.length)return
 const jobs=await mobileRPC('queue')
 for(const row of pending){
 const j=jobs.find(x=>x.job===row.reviewJob&&x.version===row.version)
 if(!j?.verdict)continue
 row.status=j.state==='approved'?'ผ่าน':'ต้องแก้'
 row.note=j.verdict.note||'';row.revision++;row.sendState='ตรวจแล้ว · '+row.status
 save(row);refresh();if(selected===row.id)show(row)
 }
}
setInterval(()=>decisions().catch(()=>{}),12000)

