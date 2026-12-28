const bar=document.createElement('div')
bar.className='tools'
bar.innerHTML='<input type="search" placeholder="ค้นหาสินค้า สี รุ่น หรือลิงก์" aria-label="ค้นหาสินค้า"><select aria-label="สถานะงาน"><option>ทุกสถานะ</option><option>พร้อมผลิต</option><option>รอตรวจ</option><option>ต้องแก้</option><option>ผ่าน</option><option>เก็บใน Drive แล้ว</option></select><span role="status"></span><button id="importOld">นำเข้างานเดิม</button>'
document.querySelector('.bar').after(bar)
const [query,filter,summary,importBtn]=bar.children
function applyFilter(){
 let n=0
 rows.forEach((r,i)=>{
 const tr=el('list').rows[i]
 if(!tr)return
 const found=[...fields,'tiktok','shopee'].some(k=>String(r[k]||'').toLowerCase().includes(query.value.trim().toLowerCase()))
 const state=filter.value
 tr.hidden=!found||!(state==='ทุกสถานะ'||state===r.status||(state==='พร้อมผลิต'&&tr.cells[6].textContent===state&&!r.clip)||(state==='เก็บใน Drive แล้ว'&&r.archive?.version===r.version))
 if(!tr.hidden)n++
 })
 summary.textContent='แสดง '+n+' รายการ'
}
query.oninput=filter.onchange=applyFilter
el('add').addEventListener('click',()=>{query.value='';filter.selectedIndex=0;applyFilter()})
new MutationObserver(applyFilter).observe(el('list'),{childList:true,subtree:true})
if(teamUser.level!=='admin')importBtn.remove();let sender
importBtn.onclick=()=>{sender=window.open('https://khaklong.com/transfer.html','_blank');if(!sender)el('info').textContent='กรุณาอนุญาตหน้าต่างป๊อปอัป'}
window.addEventListener('message',event=>{
 if(teamUser.level!=="admin"||event.origin!=='https://khaklong.com'||!sender||event.source!==sender||event.data?.type!=='kh-import'||!Array.isArray(event.data.records))return
 const reply=message=>{el('info').textContent=message;sender.postMessage({type:'kh-result',message},event.origin)}
 const ids=new Set(rows.map(x=>x.id))
 const items=event.data.records.filter(x=>x&&/^[a-f0-9-]{36}$/.test(x.id)&&!ids.has(x.id)).sort((a,b)=>a.number-b.number)
 if(!items.length)return reply('ไม่มีงานใหม่ · เก็บข้อมูลที่มีอยู่ไว้ครบ')
 const tx=db.transaction('products','readwrite')
 const store=tx.objectStore('products')
 items.forEach((r,i)=>{r.number=rows.length+i+1;store.add(r)})
 tx.onabort=()=>reply('คัดลอกไม่ได้ ตรวจพื้นที่จัดเก็บ · ต้นฉบับยังอยู่')
 tx.oncomplete=()=>{
 rows.push(...items);render();filter.selectedIndex=0;query.value=''
 el('list').rows[rows.length-items.length]?.scrollIntoView({block:'center'})
 reply('คัดลอกแล้ว '+items.length+' รายการ · ปิดหน้าต่างนี้ได้')
 }
})
