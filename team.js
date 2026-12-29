(()=>{
const api='https://ydguqqlktbvssjsoxrsv.supabase.co/rest/v1/rpc/gv_team'
const $=id=>document.getElementById(id)
const levels={staff:'พนักงาน',supervisor:'ผู้ดูแล',admin:'Admin'}
let session=sessionStorage.gvsession||localStorage.gvsession
if(session)sessionStorage.gvsession=session
const localKey=location.hash.match(/^#pair=([a-f0-9]{48})$/)
if(localKey){sessionStorage.station=localKey[1];history.replaceState(null,'','/')}
async function request(op,payload={},credential=session,mobile=false){
 const route=mobile==='daily'?'gv_daily':mobile==='asus'?'gv_asus':mobile==='early'?'gv_early':mobile==='production'?'gv_production':mobile?'gv_mobile':'gv_team'
 const res=await fetch(api.replace('gv_team',route),{method:'POST',headers:{apikey:'sb_publishable_s_7d-CsObtAr6gTuRuTnog_aR2h1IlB','Content-Type':'application/json'},body:JSON.stringify({op,payload,credential}),cache:'no-store'})
 const data=await res.json()
 if(!res.ok){
 if(data.message==='denied'&&op!=='login'){forget();location.reload()}
 throw Error(({denied:'รหัสไม่ถูกต้องหรือบัญชีถูกระงับ',forbidden:'ไม่มีสิทธิ์เปลี่ยนงานนี้',stale:'มีงานรุ่นใหม่กว่า กรุณาตรวจรายการ'})[data.message]||'ไม่สามารถบันทึกข้อมูลได้')
 }
 return data
}
window.teamRPC=request
const authErrors={login:'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง หากกรอกผิด 6 ครั้งให้รอ 5 นาที',activation:'ลิงก์นี้ใช้แล้วหรือรหัสเดิมไม่ถูกต้อง กรุณาเข้าสู่ระบบหรือให้ Admin รีเซ็ต',current:'รหัสผ่านปัจจุบันไม่ถูกต้อง',username:'ใช้ a–z, 0–9, จุด ขีดกลาง หรือขีดล่าง 3–40 ตัว เริ่มด้วยตัวอักษรหรือตัวเลข',password:'รหัสผ่านต้องมีอย่างน้อย 8 ตัว และไม่เกิน 72 ไบต์',taken:'ชื่อผู้ใช้นี้มีคนใช้แล้ว'}
async function account(op,payload,credential=session||''){
 const r=await fetch(api.replace('gv_team','gv_account'),{method:'POST',cache:'no-store',headers:{apikey:'sb_publishable_s_7d-CsObtAr6gTuRuTnog_aR2h1IlB','Content-Type':'application/json'},body:JSON.stringify({op,payload,credential})})
 const result=await r.json()
 if(result.error)throw Error(authErrors[result.error]||'ทำรายการไม่ได้')
 if(!r.ok)throw Error('กรุณาเข้าสู่ระบบใหม่และตรวจสอบสิทธิ์')
 return result
}
function forget(){
 if(localStorage.gvsession===session)localStorage.removeItem('gvsession')
 sessionStorage.removeItem('gvsession')
}
const setup=location.hash.match(/^#setup=([a-f0-9]{64})$/)?.[1]
if(setup){history.replaceState(null,'',location.pathname);session=null}
const gate=document.createElement('div')
gate.className='gate'
document.body.prepend(gate)
const inputFields=(create=false)=>'<label>ชื่อผู้ใช้<input name="username" required autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="40" placeholder="เช่น somchai"></label><label>'+(create?'รหัสผ่านใหม่':'รหัสผ่าน')+'<input type="password" name="password" required autocomplete="'+(create?'new-password':'current-password')+'" placeholder="'+(create?'อย่างน้อย 8 ตัว':'กรอกรหัสผ่าน')+'"></label>'+(create?'<label>ยืนยันรหัสผ่าน<input type="password" name="again" required autocomplete="new-password"></label>':'')
function reveal(form){
 const show=form.querySelector('[name=show]')
 show.onchange=()=>form.querySelectorAll('[name=password],[name=again],[name=current]').forEach(x=>x.type=show.checked?'text':'password')
}
const toggle='<label class="check"><input type="checkbox" name="show"> แสดงรหัสผ่าน</label>'
function details(form){
 const data=Object.fromEntries(new FormData(form))
 if('again' in data&&data.again!==data.password)throw Error('รหัสผ่านทั้งสองช่องไม่ตรงกัน')
 return {username:data.username.trim().toLowerCase(),password:data.password,current:data.current,remember:!!data.remember}
}
function login(first=false){
 gate.innerHTML='<form><b>▶　GadgetVideo</b><h1>'+(first?(setup?'ตั้งบัญชี Admin':'ตั้งชื่อผู้ใช้ครั้งแรก'):'เข้าสู่ระบบ')+'</h1>'+
 (first&&!setup?'<label>รหัสเข้าใช้งานเดิม<input type="password" name="legacy" autocomplete="off" required placeholder="ใช้ครั้งเดียวเพื่อย้ายบัญชี"></label>':'')+
 inputFields(first)+toggle+'<label class="check"><input type="checkbox" name="remember"> จดจำฉัน 30 วันบนเครื่องนี้</label><button type="submit">'+(first?'บันทึกและเข้าสู่ระบบ':'เข้าสู่ระบบ')+'</button><p role="alert"></p><button type="button" class="textlink">'+(first?'กลับไปเข้าสู่ระบบ':'มีรหัสเดิม? ตั้งชื่อผู้ใช้ครั้งแรก')+'</button></form>'
 const form=gate.querySelector('form')
 reveal(form)
 if(setup&&first)form.elements.username.value='admin'
 form.querySelector('.textlink').onclick=()=>login(!first)
 form.onsubmit=async e=>{
 e.preventDefault()
 const submit=form.querySelector('[type=submit]'),msg=form.querySelector('[role=alert]')
 submit.disabled=true;msg.textContent='กำลังตรวจสอบ…'
 try{
 const d=details(form)
 if(first)await account('activate',d,setup||form.elements.legacy.value.trim())
 const result=await account('signin',d,'')
 if(d.remember)localStorage.gvsession=result.token
 else localStorage.removeItem('gvsession')
 sessionStorage.gvsession=result.token
 location.reload()
 }catch(err){msg.textContent=err.message;submit.disabled=false}
 }
}
login(!!setup)
function editAccount(person){
 const own=person?.id===teamUser.id
 const dialog=node('dialog','');dialog.className='passwordBox';document.body.append(dialog)
 dialog.innerHTML='<form><h2></h2>'+(!person?'<label>ชื่อพนักงาน<input name="label" maxlength="80" required></label>':'')+(own&&person.username?'<label>รหัสผ่านปัจจุบัน<input type="password" name="current" autocomplete="current-password" required></label>':'')+inputFields(true)+toggle+'<p role="alert"></p><button type="submit">บันทึก</button> <button type="button">ยกเลิก</button></form>'
 const form=dialog.querySelector('form')
 form.querySelector('h2').textContent=person?(own?'บัญชีของฉัน':'ตั้งบัญชีให้ '+person.label):'เพิ่มพนักงาน'
 form.elements.username.value=person?.username||''
 if(!person){const select=options('staff');select.name='level';form.querySelector('[role=alert]').before(select)}
 reveal(form)
 dialog.onclose=()=>dialog.remove()
 form.querySelector('[type=button]').onclick=()=>dialog.close()
 form.onsubmit=async e=>{
 e.preventDefault()
 const submit=form.querySelector('[type=submit]');submit.disabled=true
 try{
 const data=details(form)
 if(!person)Object.assign(data,{label:form.elements.label.value,level:form.elements.level.value})
 else data.id=person.id
 await account(own?'change':person?'reset':'create',data)
 dialog.close()
 if(own){forget();location.reload()}else await manage()
 }catch(err){form.querySelector('[role=alert]').textContent=err.message;submit.disabled=false}
 }
 dialog.showModal()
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
 const call=async(op,data)=>{try{await request(op,data);await manage()}catch(err){alert(err.message)}}
 modal.append(button('เพิ่มบัญชี',()=>editAccount(null)))
 for(const p of people){
 const row=node('div','');row.className='person'
 row.append(node('b',p.label+' · '+(p.username||'ยังไม่ได้ตั้งชื่อผู้ใช้')+' · '+(p.enabled?'ใช้งาน':'ระงับแล้ว')))
 const select=options(p.level)
 select.disabled=p.id===teamUser.id
 select.onchange=()=>{if(confirm('เปลี่ยนสิทธิ์ของ '+p.label+' และให้ออกจากระบบ?'))call('role',{id:p.id,level:select.value});else select.value=p.level}
 row.append(select)
 if(p.id!==teamUser.id){
 row.append(button(p.enabled?'ระงับ':'เปิดใช้',()=>{if(confirm('เปลี่ยนสถานะ '+p.label+'?'))call('enable',{id:p.id,enabled:!p.enabled})}),button(p.username?'รีเซ็ตรหัสผ่าน':'ตั้งชื่อผู้ใช้',()=>editAccount(p)))
 }
 modal.append(row)
 }
 const log=node('details','');log.append(node('summary','ประวัติการใช้งานล่าสุด'))
 const names=new Map(people.map(p=>[p.id,p.label]))
 for(const e of await request('events'))log.append(node('p',new Date(e.stamp).toLocaleString('th-TH')+' · '+names.get(e.actor)+' · '+({login:'เข้าสู่ระบบ',activate:'ย้ายบัญชี',create:'เพิ่มบัญชี',change:'เปลี่ยนรหัสผ่าน',reset:'รีเซ็ตรหัสผ่าน',add:'เพิ่ม',rotate:'เปลี่ยนรหัส',role:'เปลี่ยนสิทธิ์',enable:'เปลี่ยนสถานะ'}[e.action]||e.action)+' '+(names.get(e.subject)||'')))
 modal.append(log)
 if(!modal.open)modal.showModal()
}
async function start(){
 if(!session)return
 try{
 const me=window.teamUser=await request('me')
 window.canReview=['admin','supervisor'].includes(me.level)
 const h=document.querySelector('header');const library=node('a',location.pathname==='/clips.html'?'ตารางสินค้า':'ทำและตรวจคลิป');library.href=location.pathname==='/clips.html'?'/':'/clips.html';library.style.color='#83edcf';h.append(library);if(location.pathname!=='/mobile.html'){const a=node('a','ตรวจงานบนมือถือ ↗');a.href='/mobile.html';a.style.color='#83edcf';h.append(a)}
 h.append(node('span',me.label+' · '+levels[me.level]))
 h.append(button(me.username?'บัญชีของฉัน':'ตั้งชื่อผู้ใช้',()=>editAccount(me)))
 if(me.level==='admin'){
 const control=node('button','ควบคุม ASUS')
 control.type='button';control.style.color='#101922';control.style.background='#61ebc1'
 control.onclick=()=>window.openAsus?.()
 h.append(control)
 window.asusRPC=(op,payload)=>request(op,payload,undefined,'asus')
 const script=document.createElement('script');script.src='/asus.js?v=1';script.onerror=()=>control.textContent='โหลด ASUS ไม่ได้ กรุณารีเฟรช';document.body.append(script)
 }
 if(me.level==='admin'){const link=node('a','จัดการ Skill');link.href='/skills.html';link.style.color='#83edcf';h.append(link);}
 if(me.level==='admin'&&me.id==='76d90828-ec6b-462d-8631-1b7f13dfa9e3'){
 const modal=node('dialog','');modal.id='members';modal.onclose=()=>modal.replaceChildren();document.body.append(modal)
 h.append(button('จัดการพนักงาน',manage))
 }
 h.append(button('ออกจากระบบ',async()=>{forget();sessionStorage.removeItem('station');try{await request('logout')}finally{location.reload()}}))
 const previews=['captions','caption-preview']
 for(const path of (location.pathname==='/clips.html'?['clip-styles','media','revision-options','bulk-approve',...previews,'clips']:location.pathname==='/skills.html'?['skills']:location.pathname==='/mobile.html'?['clip-styles','notify','media','production','revision-options','bulk-approve',...previews,'mobile']:['clip-styles','notify','media','production','app','daily-limits','import-products','merge','station','workspace','review-sync'])){
 const version=path==='bulk-approve'?'bulktop2':[...previews,'mobile','clips'].includes(path)?'caption1915b':['clip-styles','production','app','daily-limits','import-products','workspace'].includes(path)?'daily1912':'styles1'
 await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=path+'.js?v='+version;s.onload=resolve;s.onerror=previews.includes(path)?resolve:reject;document.body.append(s)})
 }
 gate.remove();document.body.classList.remove('locked')
 setInterval(async()=>{try{const now=await request('me');if(now.level!==me.level)location.reload()}catch{document.body.classList.add('locked');location.reload()}},60000)
 }catch{gate.querySelector('[role=alert]').textContent='ตรวจสอบสิทธิ์ไม่สำเร็จ ลองเข้าสู่ระบบใหม่'}
}
start()
})()





