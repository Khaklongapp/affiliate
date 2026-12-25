(()=>{
const api='https://ydguqqlktbvssjsoxrsv.supabase.co/rest/v1/rpc/gv_team'
const $=id=>document.getElementById(id)
const levels={staff:'พนักงาน',supervisor:'ผู้ดูแล',admin:'Admin'}
let session=sessionStorage.gvsession
const localKey=location.hash.match(/^#pair=([a-f0-9]{48})$/)
if(localKey){sessionStorage.station=localKey[1];history.replaceState(null,'','/')}
async function request(op,payload={},credential=session,mobile=false){
 const res=await fetch(mobile?api.replace('gv_team','gv_mobile'):api,{method:'POST',headers:{apikey:'sb_publishable_s_7d-CsObtAr6gTuRuTnog_aR2h1IlB','Content-Type':'application/json'},body:JSON.stringify({op,payload,credential}),cache:'no-store'})
 const data=await res.json()
 if(!res.ok){
 if(data.message==='denied'&&op!=='login'){sessionStorage.removeItem('gvsession');location.reload()}
 throw Error(({denied:'รหัสไม่ถูกต้องหรือบัญชีถูกระงับ',forbidden:'ไม่มีสิทธิ์เปลี่ยนงานนี้',stale:'มีงานรุ่นใหม่กว่า กรุณาตรวจรายการ'})[data.message]||'ไม่สามารถบันทึกข้อมูลได้')
 }
 return data
}
window.teamRPC=request
const gate=document.createElement('div')
gate.className='gate'
gate.innerHTML='<form><b>▶　GadgetVideo</b><h1>เข้าสู่ระบบทีม</h1><p>ใช้รหัสส่วนตัวที่ได้รับจาก Admin</p><label>รหัสเข้าใช้งาน<input type="password" required autocomplete="current-password" placeholder="วางรหัสของคุณที่นี่"></label><button>เข้าสู่ระบบ</button><p role="alert"></p></form>'
document.body.prepend(gate)
const form=gate.querySelector('form'),message=form.lastElementChild
form.onsubmit=async e=>{
 e.preventDefault();form.querySelector('button').disabled=true
 try{const r=await request('login',{},form.querySelector('input').value.trim());sessionStorage.gvsession=r.token;location.reload()}
 catch(err){message.textContent=err.message;form.querySelector('button').disabled=false}
}
function node(tag,text){const x=document.createElement(tag);x.textContent=text;return x}
function button(text,f){const x=node('button',text);x.type='button';x.onclick=f;return x}
function options(value){
 const s=node('select','')
 for(const [v,t] of Object.entries(levels))s.add(new Option(t,v,false,v===value))
 return s
}
async function manage(){
 const modal=$('members')
 const people=await request('members')
 modal.replaceChildren(button('ปิด',()=>modal.close()),node('h2','จัดการพนักงาน'))
 const label=node('input','');label.placeholder='ชื่อพนักงาน';label.maxLength=80
 const role=options('staff')
 const call=async(op,data)=>{
 try{
 const result=await request(op,data)
 await manage()
 if(result.code){
 const code=node('input','');code.readOnly=true;code.value=result.code;code.onclick=()=>code.select()
 const box=node('div','รหัสใหม่แสดงครั้งเดียว · ส่งให้เจ้าของบัญชีเป็นการส่วนตัว')
 box.className='newcode';box.append(code,button('คัดลอกรหัส',async e=>{await navigator.clipboard.writeText(result.code);e.target.textContent='คัดลอกแล้ว'}))
 modal.prepend(box)
 }
 }catch(err){alert(err.message)}
 }
 modal.append(label,role,button('เพิ่มบัญชี',()=>{if(label.value.trim())call('add',{label:label.value.trim(),level:role.value})}))
 for(const p of people){
 const row=node('div','');row.className='person'
 row.append(node('b',p.label+' · '+(p.enabled?'ใช้งาน':'ระงับแล้ว')))
 const select=options(p.level)
 select.disabled=p.id===teamUser.id
 select.onchange=()=>{if(confirm('เปลี่ยนสิทธิ์ของ '+p.label+' และให้ออกจากระบบ?'))call('role',{id:p.id,level:select.value});else select.value=p.level}
 row.append(select)
 if(p.id!==teamUser.id){
 row.append(button(p.enabled?'ระงับ':'เปิดใช้',()=>{if(confirm('เปลี่ยนสถานะ '+p.label+'?'))call('enable',{id:p.id,enabled:!p.enabled})}),button('ออกรหัสใหม่',()=>{if(confirm('ยกเลิกรหัสเดิมของ '+p.label+'?'))call('rotate',{id:p.id})}))
 }
 modal.append(row)
 }
 const log=node('details','');log.append(node('summary','ประวัติการใช้งานล่าสุด'))
 const names=new Map(people.map(p=>[p.id,p.label]))
 for(const e of await request('events'))log.append(node('p',new Date(e.stamp).toLocaleString('th-TH')+' · '+names.get(e.actor)+' · '+({login:'เข้าสู่ระบบ',add:'เพิ่ม',rotate:'เปลี่ยนรหัส',role:'เปลี่ยนสิทธิ์',enable:'เปลี่ยนสถานะ'}[e.action]||e.action)+' '+(names.get(e.subject)||'')))
 modal.append(log)
 if(!modal.open)modal.showModal()
}
async function start(){
 if(!session)return
 try{
 const me=window.teamUser=await request('me')
 window.canReview=me.level!=='staff'
 const h=document.querySelector('header');if(location.pathname!=='/mobile.html'){const a=node('a','ตรวจงานบนมือถือ ↗');a.href='/mobile.html';a.style.color='#83edcf';h.append(a)}
 h.append(node('span',me.label+' · '+levels[me.level]))
 if(me.level==='admin'){
 const modal=node('dialog','');modal.id='members';modal.onclose=()=>modal.replaceChildren();document.body.append(modal)
 h.append(button('จัดการพนักงาน',manage))
 }
 h.append(button('ออกจากระบบ',async()=>{sessionStorage.removeItem('gvsession');sessionStorage.removeItem('station');try{await request('logout')}finally{location.reload()}}))
 for(const path of (location.pathname==='/mobile.html'?['media','mobile']:['media','app','merge','station','workspace','review-sync'])){
 await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=path+'.js?v=android1';s.onload=resolve;s.onerror=reject;document.body.append(s)})
 }
 gate.remove();document.body.classList.remove('locked')
 setInterval(async()=>{try{const now=await request('me');if(now.level!==me.level)location.reload()}catch{document.body.classList.add('locked');location.reload()}},60000)
 }catch{message.textContent='ตรวจสอบสิทธิ์ไม่สำเร็จ ลองเข้าสู่ระบบใหม่'}
}
start()
})()

