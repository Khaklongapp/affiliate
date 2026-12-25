(async()=>{
const el=id=>document.getElementById(id)
if(teamUser.level!=='admin'){el('active').textContent='เฉพาะ Admin จัดการ Skill ได้';return}
const rpc=(op,payload)=>teamRPC(op,payload,undefined,'production')
let filename='SKILL.md'
function mode(){
 const s=el('body').value
 if(/^name: shopee-video-th\s*$/m.test(s)&&s.includes('## บท 20 วินาที')){el('mode').textContent='ส่งรูป ชื่อ รุ่น และหมายเหตุให้ Meta AI ผ่าน Chrome · 2 ฉาก × 10 วินาที · พากย์ไทยผ่าน gTTS พร้อมซับและปกจากเฟรมแรก · กำหนดบทในหมายเหตุด้วย บทพากย์: ข้อความ 5 ช่วง คั่นด้วย |';return true}
 const photo=/^engine:[ \t]*photo-video[ \t]*\r?$/mi.test(s)
 const duration=Number(s.match(/^seconds:\s*(\d+)\s*$/mi)?.[1]||16)
 el('mode').textContent=photo?'สร้างคลิปจากรูป · '+duration+' วินาที · ไม่มีเสียง':'เตรียมคำสั่งสำหรับ AI · ยังไม่สร้างคลิป'
 return !photo||duration>=3&&duration<=60
}
function show(r){
 filename=r.filename||'SKILL.md'
 el('active').textContent=r.id?'ใช้งานอยู่ · '+filename+' · เวอร์ชัน '+r.id:'ยังไม่ได้เปิดใช้ Skill'
 el('body').value=r.body||'';mode()
}
try{show(await rpc('active',{}));el('guide').hidden=false}catch(e){el('active').textContent=e.message;return}
el('body').oninput=mode
el('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 const s=f.size<=500000?await f.text():''
 if(!/\.(txt|md)$/i.test(f.name)||!s.trim()||s.length>120000||/[\x00\uFFFD]/.test(s)){el('result').textContent='เลือกไฟล์ข้อความ UTF-8 ไม่เกิน 120,000 ตัวอักษร';el('body').value='';return}
 filename=f.name;el('body').value=s;el('result').textContent='อ่านไฟล์แล้ว · ยังไม่ได้บันทึก';mode()
}
el('guide').onsubmit=async e=>{
 e.preventDefault()
 if(!mode()){el('result').textContent='กำหนดความยาว 3–60 วินาที';return}
 const btn=e.target.querySelector('button');btn.disabled=true
 try{show(await rpc('upload',{filename,body:el('body').value}));el('result').textContent='เปิดใช้ Skill แล้ว'}catch(err){el('result').textContent=err.message}finally{btn.disabled=false}
}
})()


