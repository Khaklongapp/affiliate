const bar=document.createElement('div')
bar.className='tools'
bar.innerHTML='<input type="search" placeholder="ค้นหาสินค้า สี รุ่น หรือลิงก์" aria-label="ค้นหาสินค้า"><select aria-label="สถานะงาน"><option>ทุกสถานะ</option><option>พร้อมผลิต</option><option>รอตรวจ</option><option>ต้องแก้</option><option>ผ่าน</option><option>เก็บใน Drive แล้ว</option></select><span role="status"></span>'
document.querySelector('.bar').after(bar)
const [query,filter,summary]=bar.children
function applyFilter(){
 let n=0
 rows.forEach((r,i)=>{
 const tr=el('list').rows[i]
 if(!tr)return
 const found=[...fields,'tiktok','shopee'].some(k=>String(r[k]||'').toLowerCase().includes(query.value.trim().toLowerCase()))
 const state=filter.value
 tr.hidden=cancelledProduct(r.id)||!found||!(state==='ทุกสถานะ'||state===r.status||(state==='พร้อมผลิต'&&tr.cells[6].textContent===state&&!r.clip)||(state==='เก็บใน Drive แล้ว'&&r.archive?.version===r.version))
 if(!tr.hidden)n++
 })
 summary.textContent='แสดง '+n+' รายการ'
}
query.oninput=filter.onchange=applyFilter
el('add').addEventListener('click',()=>{query.value='';filter.selectedIndex=0;applyFilter()})
new MutationObserver(applyFilter).observe(el('list'),{childList:true,subtree:true})
applyFilter()
