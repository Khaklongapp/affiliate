;(()=>{
 const form=document.getElementById('dailyLimits')
 if(!form||window.teamUser?.level!=='admin')return
 const submit=form.querySelector('[type=submit]'),retry=form.querySelector('[type=button]')
 const status=form.querySelector('[role=status]')
 const channels=['tiktok','shopee'],limits=[0,50,100,150,200]
 const field=key=>form.elements.namedItem(key)
 const counter=key=>document.getElementById(field(key).id+'Count')
 const value=key=>Number(field(key).value)
 const label=n=>n?n+' โพสต์':'ไม่จำกัด'
 const validCount=n=>Number.isSafeInteger(n)&&n>=0
 const format=n=>n.toLocaleString('th-TH')
 let current=null,request=0,busy='',error='',conflict=false,saved=false
 const edited=key=>current&&current[key].limit!==value(key)
 function draw(){
  const dirty=channels.some(edited)
  if(!dirty)conflict=false
  for(const key of channels){
   field(key).disabled=!current||busy==='save'
   if(!current){
    counter(key).textContent=error?'ยังไม่มีข้อมูล':'กำลังโหลด…'
    continue
   }
   const {used,waiting}=current[key]
   counter(key).textContent='ใช้แล้ว '+format(used)+' · รอ '+format(waiting)
   counter(key).dataset.waiting=String(waiting>0)
  }
  submit.disabled=!dirty||busy==='save'
  submit.textContent=busy==='save'?'กำลังบันทึก…':'บันทึกโควตา'
  retry.hidden=!error||!!busy
  status.parentElement.dataset.error=String(!!error||conflict)
  status.textContent=error||(conflict
   ?'โควตาถูกแก้จากเครื่องอื่น ตอนนี้ TikTok '+label(current.tiktok.limit)+' และ Shopee '+label(current.shopee.limit)+' กรุณาตรวจตัวเลือกก่อนบันทึก'
   :dirty?'ยังไม่ได้บันทึกการเปลี่ยนแปลง':saved?'บันทึกโควตาแล้ว':'')
 }
 async function sync(save=false){
  if(busy==='save'||(!save&&busy)||(save&&!channels.some(edited)))return
  const id=++request
  busy=save?'save':'get'
  saved=false
  if(save)error=''
  draw()
  let reload=false
  try{
   const payload=save?{revision:current.revision,tiktok:value('tiktok'),shopee:value('shopee')}:{}
   const next=await teamRPC(busy,payload,undefined,'daily')
   if(id!==request)return
   if(!validCount(next?.revision)||!channels.every(k=>limits.includes(next[k]?.limit)&&validCount(next[k].used)&&validCount(next[k].waiting)))throw Error('invalid')
   // Use the server day and counters. Keep any unsaved field, even if edited during the request.
   for(const key of channels){
    if(!save&&edited(key)){
     if(next[key].limit!==current[key].limit&&next[key].limit!==value(key))conflict=true
    }else field(key).value=String(next[key].limit)
   }
   current=next
   form.dataset.day=next.day
   error='';saved=save
  }catch(e){
   if(id!==request)return
   reload=save&&e.message.includes('มีงานรุ่นใหม่กว่า')
   if(reload)conflict=true
   error=save?'ยังบันทึกโควตาไม่ได้ กรุณาตรวจการเชื่อมต่อแล้วลองใหม่'
     :current?'อัปเดตโควตาไม่ได้ กำลังแสดงข้อมูลล่าสุดที่โหลดไว้':'โหลดโควตาไม่ได้ ใช้ตารางสินค้าได้ตามปกติ'
  }finally{
   if(id===request){
    busy=''
    draw()
    if(reload)sync()
   }
  }
 }
 for(const key of channels){
  for(const limit of limits)field(key).add(new Option(label(limit),String(limit)))
  field(key).onchange=()=>{saved=false;draw()}
 }
 retry.onclick=()=>sync()
 form.onsubmit=e=>{e.preventDefault();sync(true)}
 form.hidden=false
 sync()
 const refresh=()=>{if(!document.hidden)sync()}
 document.addEventListener('visibilitychange',refresh)
 setInterval(refresh,60000)
})()
