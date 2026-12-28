(()=>{
const panel=document.createElement('dialog')
panel.id='asusPanel'
panel.innerHTML=`<style>
#asusPanel{box-sizing:border-box;width:min(660px,96vw);max-height:90dvh;padding:0;background:#101922;color:#f2f7fb;border:1px solid #344550;border-radius:20px;font:15px/1.55 system-ui,sans-serif;margin:auto}
#asusPanel::backdrop{background:#030a13ad}
#asusPanel section{padding:20px;display:block;margin:0;background:none;border:none}
#asusPanel .line{display:flex;align-items:center;gap:9px;flex-wrap:wrap;justify-content:space-between}
#asusPanel h2,#asusPanel h3{margin:0;color:white}
#asusPanel h3{font-size:16px;margin-top:20px}
#asusPanel small,#asusPanel .muted{color:#b2c4d2}
#asusPanel button{min-height:44px;padding:9px 13px;background:#293b48;border:1px solid #415666;color:white;border-radius:11px;font:inherit;cursor:pointer}
#asusPanel button:disabled{opacity:.45;cursor:default}
#asusPanel [data-op=produce]{background:#61ebc1;color:#052921;font-weight:700}
#asusPanel [data-op=stop]{color:#ffbaaf}
#asusPanel .metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:16px 0}
#asusPanel .metrics div{background:#1d2b37;border-radius:12px;padding:12px}
#asusPanel b{display:block;font-size:17px}
#asusPanel .controls{display:flex;flex-wrap:wrap;gap:8px}
#asusPanel .controls button{flex:auto}
#asusPanel .job{padding:10px 0;border-bottom:1px solid #31424c;overflow-wrap:anywhere}
#asusPanel .job span{color:#76e9ce}
#asusPanel .warn{color:#ffcd86;white-space:pre-line}
#asusPanel pre{white-space:pre-wrap;font:14px/1.6 system-ui;color:#bfd1df}
</style>
<section><div class="line"><h2>ควบคุม ASUS</h2><button id="axClose">ปิด</button></div>
<div id="axSeen" class="muted">กำลังตรวจสอบ…</div>
<div class="metrics"><div>การผลิต<b id="axPhase">—</b></div><div>โพสต์อัตโนมัติ<b id="axPost">—</b></div><div>หน้าต่าง Meta AI<b id="axMeta">—</b></div><div>Android<b id="axPhone">—</b></div></div>
<div class="controls"><button data-op="produce">ผลิตอย่างเดียว</button><button data-op="publish">ผลิตและเปิดโพสต์</button><button data-op="stop">หยุดรับงาน</button></div>
<p class="muted">เปลี่ยนโหมดแล้วระบบจะรอให้งานที่รับไว้เสร็จก่อน ปิดหน้าต่างนี้ได้โดยงานจะทำต่อ</p>
<div id="axWarn" role="status" class="warn"></div>
<div class="line"><h3>คิวผลิต</h3><button id="axReload">ตรวจอีกครั้ง</button></div><div id="axJobs"></div>
<h3>บันทึกล่าสุดจาก ASUS</h3><pre id="axLog"></pre></section>`
document.body.append(panel)
const el=id=>panel.querySelector('#ax'+id)
const buttons=[...panel.querySelectorAll('[data-op]')]
const states={idle:'หยุดอยู่',starting:'กำลังเริ่ม',produce:'กำลังรับงาน',publish:'กำลังรับงาน',stopping:'รอจบงานเดิม',error:'ต้องตรวจสอบ'}
const jobs={meta_ready:'รอ Meta AI',meta1:'ฉากที่ 1',meta2:'ฉากที่ 2',meta_draft:'รอพากย์',voicing:'กำลังพากย์',waiting:'รอข้อมูล',running:'เตรียมงาน',fix_ready:'รอแก้คลิป',fix_edit:'กำลังแก้ไข',fix_prep:'เตรียมแก้ไข',fix_queue:'รอคิวแก้ไข',meta_check:'ตรวจ Meta AI',voice_check:'ตรวจเสียง',failed:'เกิดข้อผิดพลาด'}
let data,busy=false,timer
function draw(d){
 data=d
 const x=d.info,live=d.online
 el('Seen').textContent=(live?'● ออนไลน์':'○ ออฟไลน์')+(d.seen?' · อัปเดต '+new Date(d.seen).toLocaleString('th-TH'):'')
 el('Seen').style.color=live?'#61ebc1':'#ffcd86'
 el('Phase').textContent=live?states[x.phase]||'รอสถานะ':'ไม่ทราบ'
 el('Post').textContent=!live?'ไม่ทราบ':x.phase==='publish'?'เปิด':x.phase==='stopping'?'กำลังหยุด':x.phase==='starting'?'กำลังเริ่ม':'ปิด'
 el('Meta').textContent=live&&['produce','publish','stopping'].includes(x.phase)?x.windows+' / 3 · ทำงาน '+x.working:'—'
 el('Phone').textContent=live?(x.android==='connected'?'เชื่อมต่อแล้ว':'ยังไม่พบ'):'—'
 el('Warn').textContent=!live?'เปิด ASUS Control บน ASUS ด้วยบัญชี Admin เดียวกัน':x.warning||((x.phase==='produce'||x.phase==='publish')&&!x.windows?'เปิด Chrome หน้าแรก Meta AI ภาษาอังกฤษบน ASUS':'')
 for(const b of buttons){
 b.disabled=!d.seen||(!live&&b.dataset.op!=='stop')||(b.dataset.op===d.mode&&x.phase!=='error')||(b.dataset.op==='publish'&&x.android!=='connected')
 if(b.dataset.op==='produce')b.textContent=x.phase==='error'?'ลองผลิตใหม่':'ผลิตอย่างเดียว'
 }
 el('Log').textContent=(x.log||[]).join('\n')||'ยังไม่มีบันทึก'
 const list=el('Jobs');list.replaceChildren()
 if(!d.jobs.length)list.textContent='ไม่มีงานในคิว'
 for(const j of d.jobs){
 const row=document.createElement('div');row.className='job'
 const s=document.createElement('span');s.textContent=(jobs[j.state]||j.state)+' · '
 row.append(s,document.createTextNode(j.name||'กำลังอ่านชื่อสินค้า'));list.append(row)
 }
}
async function refresh(op='view'){
 if(busy)return
 if(op==='publish'&&!confirm('เปิดโพสต์ผ่าน Android บน ASUS หรือไม่? งานที่อนุมัติและเข้าเงื่อนไขอาจเผยแพร่ทันที'))return
 busy=true;buttons.forEach(b=>b.disabled=true)
 try{
 const d=await window.asusRPC(op,op==='view'?{}:{rev:data.rev})
 draw(d)
 if(op!=='view')el('Warn').textContent='รับคำสั่งแล้ว รอ ASUS ยืนยันสถานะ'
 }catch{el('Warn').textContent='ตรวจสถานะไม่ได้หรือคำสั่งเปลี่ยนแล้ว กดตรวจอีกครั้ง';el('Seen').textContent='ขาดการเชื่อมต่อ'}
 finally{busy=false}
}
buttons.forEach(b=>b.onclick=()=>refresh(b.dataset.op))
el('Close').onclick=()=>panel.close()
el('Reload').onclick=()=>refresh()
panel.onclose=()=>{clearInterval(timer);if(location.hash==='#asus')history.replaceState(null,'',location.pathname)}
window.openAsus=()=>{if(panel.open)return;panel.showModal();refresh();timer=setInterval(()=>refresh(),10000)}
if(location.hash==='#asus')window.openAsus()
})()
