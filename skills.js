(async()=>{
const el=id=>document.getElementById(id)
if(teamUser.level!=='admin'){el('active').textContent='เฉพาะ Admin จัดการ Skill ได้';return}
const rpc=(op,payload)=>teamRPC(op,payload,undefined,'production')
async function speaker(){
 const msg=el('sampleStatus'),player=el('listen'),save=el('saveVoice'),clear=el('clearVoice'),file=el('sample')
 let payload=null
 const show=x=>{
  el('selectedVoice').textContent=x.audio?'ตัวอย่างที่ใช้อยู่ · '+x.filename:'ยังไม่มีตัวอย่าง กรุณาเลือกเสียงก่อนเริ่มงาน'
  player.hidden=clear.hidden=!x.audio
  if(x.audio)player.src='data:'+x.mime+';base64,'+x.audio
  else player.removeAttribute('src')
  save.disabled=true;file.value='';payload=null
 }
 async function update(op){
  file.disabled=save.disabled=clear.disabled=true
  try{show(await rpc(op,payload||{}));msg.textContent=op==='speaker'?'':'บันทึกแล้ว · มีผลเมื่อเริ่มพากย์งานถัดไป'}
  catch(e){msg.textContent=e.message;save.disabled=!payload}
  finally{file.disabled=clear.disabled=false}
 }
 file.onchange=async()=>{
  const f=file.files[0];payload=null;save.disabled=true
  if(!f)return
  const mime={m4a:'audio/mp4',mp3:'audio/mpeg',wav:'audio/wav'}[f.name.split('.').pop().toLowerCase()]
  if(!mime||f.size>4000000){msg.textContent='เลือก M4A, MP3 หรือ WAV ไม่เกิน 4 MB';return}
  file.disabled=true
  try{
   const data=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(f)})
   const src='data:'+mime+';base64,'+data
   const probe=new Audio()
   await new Promise((ok,no)=>{probe.onloadedmetadata=ok;probe.onerror=no;probe.preload='metadata';probe.src=src})
   if(!(probe.duration>=3&&probe.duration<=60))throw Error()
   player.src=src;player.hidden=false;payload={audio:data,filename:f.name,mime}
   msg.textContent='ฟังตัวอย่างก่อนบันทึก · '+probe.duration.toFixed(1)+' วินาที';save.disabled=false
  }catch{msg.textContent='ตรวจไฟล์เสียงอีกครั้ง ต้องยาว 3–60 วินาที'}
  finally{file.disabled=false}
 }
 save.onclick=()=>update('speaker_save')
 clear.onclick=()=>{if(confirm('ลบตัวอย่างหรือไม่ งานที่ต้องสร้างเสียงใหม่จะหยุดรอตรวจจนกว่าจะตั้งเสียงและเริ่มงานใหม่'))update('speaker_clear')}
 el('speaker').hidden=false;await update('speaker')
}
speaker()
el('posterExample').hidden=false
rpc('poster_sample',{}).then(x=>{el('posterImage').src='data:image/jpeg;base64,'+x.jpeg}).catch(()=>{el('posterImage').hidden=true})
let filename='SKILL.md'
function mode(){
 const s=el('body').value
 if(/^name: shopee-video-th\s*$/m.test(s)&&s.includes('## บท 20 วินาที')){el('mode').textContent='ส่งรูป ชื่อ รุ่น และหมายเหตุให้ Meta AI ผ่าน Chrome · 2 ฉาก × 10 วินาที · พากย์ไทยบนเครื่องด้วย VoxCPM2 พร้อมซับและปกแนวโปสเตอร์ · กำหนดบทในหมายเหตุด้วย บทพากย์: ข้อความ 5 ช่วง คั่นด้วย |';return true}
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


