(()=>{
const box=document.getElementById('notifySwitch')
if(!box||!['admin','supervisor'].includes(teamUser.level))return
box.hidden=false
const [off,on]=box.querySelectorAll('button'),msg=document.getElementById('pushMessage')
const rpc=(op,sub)=>teamRPC(op,sub.toJSON(),undefined,true)
const supported=navigator.serviceWorker&&window.Notification&&typeof Notification.requestPermission==='function'
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone
const key='BMrUxIfRdRA0_NLr54OvMz9q7GYusnTUIvmTzzFA7CLyN3cFVrCiBsma_71shg0h883-U0Iyn8hD47ytwAbIsgI'
const applicationServerKey=Uint8Array.from(atob(key.replaceAll('-','+').replaceAll('_','/')+'='),c=>c.charCodeAt(0))
let stage='',busy=false,active=null,seq=0,ready
function worker(){
 if(!ready)ready=navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).catch(e=>{ready=null;throw e})
 return ready
}
function timed(task){
 let timer
 return Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),15000)})]).finally(()=>clearTimeout(timer))
}
function display(value,text=''){
 active=value
 off.setAttribute('aria-pressed',String(value===false))
 on.setAttribute('aria-pressed',String(value===true))
 msg.dataset.error=String(!!text&&!busy);msg.textContent=text
}
function problem(){
 if(ios&&!standalone)return 'บน iPhone หรือ iPad ให้เปิดใน Safari แตะแชร์ → เพิ่มไปยังหน้าจอโฮม แล้วเปิดจากไอคอนเพื่อเปิดแจ้งเตือน'
 if(!supported)return 'เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน ลองเปิดใน Chrome หรือ Safari'
 if(Notification.permission==='denied')return 'สิทธิ์แจ้งเตือนถูกปิดอยู่ กรุณาอนุญาตในการตั้งค่าของเครื่องหรือเว็บไซต์ แล้วลองอีกครั้ง'
}
async function refresh(){
 if(busy)return
 const id=++seq
 const issue=problem()
 if(issue)return display(false,issue)
 try{
 const sw=await timed(worker())
 const sub=Notification.permission==='granted'&&await timed(sw.pushManager.getSubscription())
 const enabled=!!sub&&(await timed(rpc('push_status',sub))).active===true
 if(id===seq)display(enabled)
 }catch{if(id===seq)display(null,'ตรวจสถานะไม่ได้ กรุณาตรวจการเชื่อมต่อแล้วเลือกอีกครั้ง')}
}
async function change(enable){
 if(busy)return
 const issue=problem()
 if(enable&&issue){display(false,issue);window.alert(issue);return}
 busy=true;seq++;box.disabled=true
 display(active,enable?'กำลังเปิดแจ้งเตือน…':'กำลังปิดแจ้งเตือน…')
 try{
 stage='ขอสิทธิ์แจ้งเตือน'
 if(enable&&Notification.permission!=='granted'&&await timed(Notification.requestPermission())!=='granted')return display(false,problem()||'ยังไม่ได้อนุญาตให้แจ้งเตือน')
 stage='เชื่อมบริการแจ้งเตือน'
 const sw=await timed(worker())
 if(!sw.pushManager)throw Error('unsupported')
 stage='ลงทะเบียนเครื่อง'
 const sub=await timed(enable?sw.pushManager.subscribe({userVisibleOnly:true,applicationServerKey}):sw.pushManager.getSubscription())
 stage='บันทึกสถานะบนเว็บไซต์'
 if(sub){
 await timed(rpc(enable?'subscribe':'unsubscribe',sub))
 const result=await timed(rpc('push_status',sub))
 if(result.active!==enable)throw Error('verify')
 }
 display(enable,enable?'เปิดแล้ว · เครื่องนี้จะรับแจ้งเตือนเมื่อคลิปพร้อมตรวจ':'ปิดแจ้งเตือนสำหรับบัญชีนี้บนเครื่องนี้แล้ว')
 }catch(e){
 display(null,stage+'ไม่สำเร็จ · '+(problem()||(e.name==='NotAllowedError'?'กรุณาอนุญาตการแจ้งเตือนของเว็บไซต์ก่อน':e.message==='timeout'?'เชื่อมต่อช้า กรุณาเลือกอีกครั้ง':'ยืนยันสถานะไม่ได้ กรุณาลองอีกครั้ง · '+e.name)))
 msg.dataset.error='true'
 }finally{busy=false;box.disabled=false}
}
off.onclick=()=>change(false)
on.onclick=()=>change(true)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
refresh()
})()
