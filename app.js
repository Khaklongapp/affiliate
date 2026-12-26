const el=id=>document.getElementById(id);
const fields=['tiktok','shopee','name','variant','brief'];
const rows=[];
let db,selected,previewUrl;
const open=indexedDB.open(teamUser.id==='76d90828-ec6b-462d-8631-1b7f13dfa9e3'?'khaklong-video-1':'gv-'+teamUser.id,1);
open.onupgradeneeded=()=>open.result.createObjectStore('products',{keyPath:'id'});
open.onerror=()=>el('info').textContent='เปิดฐานข้อมูลไม่ได้ กรุณาตรวจสิทธิ์พื้นที่จัดเก็บ';
open.onsuccess=()=>{
 db=open.result;
 db.transaction('products').objectStore('products').getAll().onsuccess=e=>{
  rows.push(...e.target.result.sort((a,b)=>a.number-b.number));
  if(!rows.length)add(30);
  el('resetProducts').disabled=false;window.gVTableReady=true;render();
 };
};
function save(row){
 if(resettingProducts||!rows.includes(row))return;
 const transaction=db.transaction('products','readwrite');
 transaction.objectStore('products').put({...row,rendering:false});
 transaction.oncomplete=()=>el('saved').textContent='บันทึกแล้วในเบราว์เซอร์เครื่องนี้';
 transaction.onabort=()=>el('saved').textContent='บันทึกไม่ได้ ตรวจพื้นที่จัดเก็บ';
}
function add(count){
 for(let i=0;i<count;i++){
  const row={number:rows.length+1,id:crypto.randomUUID(),version:0,revision:0};
  rows.push(row);save(row);
 }
}
function valid(link,domain){
 try{
  const u=new URL(link);
  return u.protocol==='https:'&&u.pathname.length>1&&(u.hostname===domain||u.hostname.endsWith('.'+domain));
 }catch{return false}
}
function check(row){
 if(!row.tiktok)return 'รอลิงก์ TikTok';
 if(!row.showcase)return 'รอ Showcase';
 if(!row.image)return 'ค้นหาอัตโนมัติ';
 if(row.width<480||row.height<480)return 'รูปเล็ก · ตรวจซ้ำ';
 if(rows.some(x=>x!==row&&x.hash===row.hash))return 'รูปซ้ำ · ตรวจซ้ำ';
 if(!valid(row.tiktok,'tiktok.com'))return 'รอลิงก์ TikTok';
 if(!valid(row.shopee,'shopee.co.th')&&!valid(row.shopee,'shope.ee'))return 'รอลิงก์ Shopee';
 return row.showcase?'พร้อมผลิต':'รอ Showcase';
}
function refresh(){
 let ready=0;
 rows.forEach((row,i)=>{
  const cells=el('list').rows[i].cells;
  showShop(row);const box=cells[7].firstChild;
  box.disabled=!!states.get(row.id)&&states.get(row.id).state!=='failed'||!valid(row.tiktok,'tiktok.com');
  box.checked=!!row.showcase;
  const status=check(row);
  if(status==='พร้อมผลิต')ready++;
  cells[8].textContent=status;
  cells[8].className=status==='พร้อมผลิต'?'ready':'';
  const first=cells[9].firstChild
  first.disabled=starting.has(row.id)
  first.textContent=first.disabled?'กำลังส่ง…':row.status==='ต้องแก้'?'เปิดงานใหม่':row.status==='ผ่าน'||row.status==='รอตรวจ'?'ตรวจงาน':statusFor(states.get(row.id))
  if(states.get(row.id)?.photo&&!row.image)cells[8].textContent='มีรูปในคิว'
 });
 el('count').textContent=ready+' พร้อมผลิต / '+rows.length+' แถว';
}
function update(row,key,value){
 if(row[key]!==value&&['tiktok','shopee','variant'].includes(key))row.showcase=false;
 const changed=row[key]!==value
 if(changed&&key==='shopee'){delete row.autoShop;delete row.shopState}
 if(changed&&(key==='tiktok'||key==='variant')){
 if(row.autoShop&&row.autoShop===row.shopee)row.shopee=''
 delete row.autoShop;delete row.shopState
 }
 row[key]=value;
 if(changed&&['tiktok','variant'].includes(key))queueShop(row)
}
async function picture(row,file,cell){
 if(!file)return;
 try{
  const bitmap=await createImageBitmap(file);
  const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
  Object.assign(row,{width:bitmap.width,height:bitmap.height,image:file,hash:Array.from(new Uint8Array(hash)).join('-')});
  bitmap.close();
  save(row);render();if(states.get(row.id)?.photo===false)startJob(row);
  el('info').textContent='แถว '+row.number+' · '+row.width+' × '+row.height+' px';
 }catch{el('info').textContent='เปิดรูปไม่ได้ ลองใช้ JPG, PNG หรือ WebP'}
}
const thumbnails=[];
function render(){
 thumbnails.forEach(url=>URL.revokeObjectURL(url));
 thumbnails.length=0;
 el('list').replaceChildren();
 rows.forEach((row,i)=>{
  const tr=el('list').insertRow();
  const seq=tr.insertCell();seq.textContent=row.number;seq.title=row.by||teamUser.label;
  fields.forEach((field,j)=>{
   const input=document.createElement('input');
   if(field==='name')input.placeholder='ดึงจาก TikTok';
   input.value=row[field]||'';
   input.setAttribute('aria-label',field+' '+row.number);
   input.oninput=()=>{update(row,field,input.value.trim());save(row);refresh()};
   input.onkeydown=e=>{if(e.key==='Enter')el('list').rows[i+1]?.cells[j+1].firstChild.focus()};
   input.onpaste=e=>{
    const text=e.clipboardData.getData('text/plain').trimEnd();
    if(!/[\n\t]/.test(text))return;
    e.preventDefault();
    const lines=text.split(/\r?\n/);
    if(lines.length+i>rows.length)add(lines.length+i-rows.length);
    lines.forEach((line,k)=>{
     line.split('\t').forEach((v,n)=>{if(fields[j+n])update(rows[i+k],fields[j+n],v.trim())});
     save(rows[i+k]);
    });
    render();
   };
   const td=tr.insertCell();td.append(input)
   if(field==='shopee'){
    const a=document.createElement('a');a.textContent='เปิด Shopee ↗';a.target='_blank';a.rel='noopener noreferrer';a.hidden=true
    input.style.height='42px';input.onblur=()=>showShop(row);td.append(a)
   }
   if(field==='brief'){
    const b=document.createElement('button')
    b.type='button';b.className='manual';b.textContent=(row.coverName||row.coverFeature||row.coverPlace)?'แก้ข้อมูลปก':'ข้อมูลปก'
    b.onclick=()=>{
     const d=document.createElement('dialog')
     d.innerHTML='<form method="dialog"><h2>ข้อมูลปก</h2><p>เว้นว่างเพื่อใช้ข้อมูลสินค้าและฉากในคลิป</p><label>ชื่อบนปก<input name="coverName" maxlength="48" placeholder="เครื่องซักผ้ามินิ"></label><label>จุดเด่น<input name="coverFeature" maxlength="60" placeholder="แยกถังซักและถังปั่น"></label><label>สถานที่<input name="coverPlace" maxlength="80" placeholder="ห้องซักผ้า"></label><p><button value="save">บันทึก</button> <button value="cancel" class="manual">ยกเลิก</button></p></form>'
     const f=d.querySelector('form')
     for(const e of f.querySelectorAll('input'))e.value=row[e.name]||''
     d.onclose=()=>{if(d.returnValue==='save'){Object.assign(row,Object.fromEntries(new FormData(f)));save(row);render()}d.remove()}
     document.body.append(d);d.showModal()
    }
    td.append(b)
   }
  });
  if(row.clipName){const title=document.createElement('small');title.textContent='✓ '+row.clipName;tr.cells[3].append(title)}
  const cell=tr.insertCell();
  cell.tabIndex=0;cell.className='picture';
  cell.onclick=()=>cell.focus();
  if(row.image){
   const img=new Image();
   img.src=URL.createObjectURL(row.image);thumbnails.push(img.src);
   img.alt='รูป '+row.number;
   img.onclick=event=>{event.stopPropagation();el('full').src=img.src;el('view').showModal()};
   cell.append(img,document.createElement('br'));
  }
  const attach=document.createElement('button');
  attach.textContent=row.image?'เปลี่ยนรูป':'แนบรูป';
  attach.onclick=()=>{
   const file=document.createElement('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';
   file.onchange=()=>picture(row,file.files[0],cell);file.click();
  };
  cell.append(attach);
  tr.addEventListener('paste',event=>{
   const file=Array.from(event.clipboardData.files).find(x=>x.type.startsWith('image/'));
   if(file){event.preventDefault();event.stopPropagation();picture(row,file,cell)}
  },true);
  const box=document.createElement('input');box.type='checkbox';
  box.setAttribute('aria-label','ยืนยัน Showcase '+row.number);
  box.onchange=()=>{row.showcase=box.checked;save(row);refresh();if(box.checked){if(!row.name&&!row.shopee)row.name="";startJob(row)}};
  tr.insertCell().append(box);
  tr.insertCell();
  const button=document.createElement('button');
  button.onclick=()=>startJob(row)
  const edit=document.createElement('button')
  edit.textContent='ตัดต่อเอง';edit.className='manual'
  edit.onclick=()=>{
   selected=row.id;
   el('merge').reset();el('file').value='';el('reason').value='';el('render-info').textContent='';
   show(row);el('studio').showModal();
  };
  tr.insertCell().append(button,edit);
 });
 refresh();
}
el('add').onclick=()=>{add(10);render();el('list').rows[rows.length-10].cells[1].firstChild.focus()};
el('close').onclick=()=>el('studio').close();
function show(row){el("sendState").textContent=row.sendState||"";el("retryReview").hidden=!row.clip||row.status!=="รอตรวจ"||!!row.reviewJob;window.displayArchive?.(row);
 if(previewUrl)URL.revokeObjectURL(previewUrl);
 el('title').textContent=row.name||'สินค้า '+row.number;
 el('detail').textContent=[row.variant,row.brief,check(row)].filter(Boolean).join(' · ');
 el('preview').replaceChildren();
 coverButton.hidden=el('download').hidden=!row.clip;
 if(row.clip){
  const video=document.createElement('video');
  previewUrl=URL.createObjectURL(row.clip);
  video.src=previewUrl;video.controls=true;video.playsInline=true;
  el('preview').append(video);
  el('download').href=previewUrl;
  el('download').download='khaklong-'+row.number+'-v'+row.version+(row.clip.type.includes('mp4')?'.mp4':'.webm');
 }
 el('status').textContent=row.clip?'v'+row.version+' · '+row.status+' '+(row.note||''):'รอคลิป';
 el('actions').hidden=el('reason').hidden=!!row.clip||!canReview||row.status!=='รอตรวจ';
}
async function commit(row,path,blob,revision,voiceFile=null,coverFile=null){
 if(row.revision!==revision)throw Error('เวอร์ชันเปลี่ยนแล้ว');
 Object.assign(row,{reviewJob:null,voiceFile,coverFile,sendState:"กำลังส่งตรวจ",clip:blob,version:row.version+1,status:'รอตรวจ',note:'',revision:revision+1});
 save(row);refresh();if(selected===row.id)show(row);queueReview(row);
}
el('file').onchange=e=>{
 const row=rows.find(x=>x.id===selected);
 if(e.target.files[0])commit(row,'upload',e.target.files[0],row.revision,null,el('chosenCover').files[0]);
};
function review(status){if(!canReview)return;
 const row=rows.find(x=>x.id===selected);
 const note=el('reason').value.trim();
 if(status==='ต้องแก้'&&!note){el('reason').focus();el('status').textContent='ระบุจุดที่ต้องการแก้';return}
 if(row.status!=='รอตรวจ')return;
 Object.assign(row,{status,note,revision:row.revision+1});
 save(row);show(row);refresh();
}
el('approve').onclick=()=>review('ผ่าน');
el('reject').onclick=()=>review('ต้องแก้');
for(const n of [1,2]){
 const section=document.createElement('div');
 section.innerHTML='<label>ฉากที่ '+n+'<input id="clip'+n+'" type="file" accept="video/*" required></label><label>เริ่มที่วินาที<input type="number" id="offset'+n+'" value="0" min="0" step=".1" required></label><label>ใช้กี่วินาที<input type="number" id="seconds'+n+'" value="10" min="1" step=".1" required></label>';
 el('parts').append(section);
}

const coverButton=document.createElement('button')
coverButton.textContent='บันทึกเฟรมนี้เป็นปก JPG'
coverButton.style.margin='8px'
el('download').after(coverButton)
coverButton.onclick=()=>{
 const video=el('preview').querySelector('video')
 if(!video?.videoWidth||video.readyState<2){el('status').textContent='รอคลิปโหลดก่อนบันทึกปก';return}
 video.pause()
 const c=document.createElement('canvas')
 c.width=video.videoWidth;c.height=video.videoHeight
 c.getContext('2d').drawImage(video,0,0)
 const name=el('download').download.replace(/\.[^.]+$/,'-cover.jpg')
 c.toBlob(b=>{
 if(!b)return
 const a=document.createElement('a')
 a.href=URL.createObjectURL(b);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 },'image/jpeg',.95)
}




el('batch').onclick=async function(){
 this.disabled=true
 try{
 await pull()
 const seen=new Set(rows.filter(r=>states.has(r.id)||r.status).map(r=>r.tiktok))
 const selected=rows.filter((r,i)=>{
 if(el('list').rows[i].hidden||!valid(r.tiktok,'tiktok.com')||seen.has(r.tiktok)||states.has(r.id)||r.status)return false
 seen.add(r.tiktok);return true
 })
 if(!selected.length){el('productionInfo').textContent='ยังไม่มีลิงก์ใหม่ในแถวที่แสดง';return}
 if(!confirm('ยืนยันว่าเพิ่มสินค้าใน Showcase แล้วและเริ่มผลิต '+selected.length+' คลิป จากแถว '+selected.map(r=>r.number).join(', ')+' ใช่ไหม'))return
 let count=0
 for(const row of selected){
 row.showcase=true;save(row);await startJob(row)
 if(states.has(row.id))count++
 }
 el('productionInfo').textContent='เข้าคิวแล้ว '+count+' จาก '+selected.length+' แถว · ติดตามในหน้าทำและตรวจคลิป'
 }catch{el('productionInfo').textContent='ตรวจคิวไม่สำเร็จ ลองใหม่อีกครั้ง'}finally{this.disabled=false}
}

const lookupTimers=new Map()
function showShop(r){
 const td=el('list').rows[rows.indexOf(r)]?.cells[2]
 if(!td)return
 const input=td.firstChild,a=td.querySelector('a')
 if(!a)return
 if(document.activeElement!==input)input.value=r.shopee||''
 input.placeholder=({queued:'เข้าคิวค้นหา',searching:'กำลังค้นหา…',empty:'ไม่พบรุ่นที่ตรง',failed:'ค้นหาไม่ได้',retry:'รอเชื่อมต่อ'})[r.shopState]||'ลิงก์ Shopee'
 a.hidden=!valid(r.shopee,'shopee.co.th')
 if(!a.hidden)a.href=r.shopee
}
function queueShop(r){
 clearTimeout(lookupTimers.get(r.id))
 if(!valid(r.tiktok,'tiktok.com')||r.shopee)return
 r.shopState='queued'
 lookupTimers.set(r.id,setTimeout(()=>{lookupTimers.delete(r.id);pollShop()},350))
}
let pollingShop=false
async function pollShop(){
 if(pollingShop)return
 pollingShop=true
 try{
 const jobs=rows.filter(r=>!lookupTimers.has(r.id)&&!r.shopee&&valid(r.tiktok,'tiktok.com')&&['queued','searching','retry'].includes(r.shopState))
 for(let i=0;i<jobs.length;i+=100){
 const batch=jobs.slice(i,i+100)
 const payload=batch.map(r=>({t:r.tiktok,v:r.variant||''}))
 const result=await teamRPC('queue',payload,undefined,'early').catch(()=>null)
 batch.forEach((r,j)=>{
 const {t,v}=payload[j]
 if(r.tiktok!==t||(r.variant||'')!==v||r.shopee||!rows.includes(r))return
 const x=result?.find(o=>o.t===t&&o.v===v)
 r.shopState=x?.state||(result?'failed':'retry')
 if(x?.link&&valid(x.link,'shopee.co.th'))r.shopee=r.autoShop=x.link
 save(r);showShop(r)
 })
 }
 }finally{pollingShop=false}
}
setInterval(()=>{if(!document.hidden)pollShop()},5000)

let resettingProducts=false
el('resetProducts').onclick=()=>{
 if(resettingProducts||!window.gVTableReady)return
 if(starting.size||rows.some(r=>r.rendering)){el('info').textContent='รอให้ส่งงานหรือรวมคลิปเสร็จก่อนรีเซต';return}
 if(!confirm('รีเซตตารางสินค้าเป็น 30 แถวว่าง?\nข้อมูลทุกแถวรวมถึงแถวที่ซ่อนอยู่ รูป และคลิปที่เก็บเฉพาะในเบราว์เซอร์นี้จะถูกลบถาวร งานที่ส่งเข้าระบบแล้วจะดำเนินต่อ รวมถึงการโพสต์อัตโนมัติ'))return
 const fresh=Array.from({length:30},(_,i)=>({id:crypto.randomUUID(),number:i+1,version:0,revision:0}))
 const tx=db.transaction('products','readwrite')
 resettingProducts=true
 const panel=el('resetProducts').closest('section')
 panel.inert=true
 const unlock=()=>{panel.inert=false;resettingProducts=false}
 tx.onabort=()=>{unlock();el('info').textContent='รีเซตไม่สำเร็จ ข้อมูลเดิมยังอยู่'}
 tx.oncomplete=()=>{
  lookupTimers.forEach(timer=>clearTimeout(timer));lookupTimers.clear()
  rows.splice(0,rows.length,...fresh);selected=undefined
  const q=document.querySelector('.tools input[type=search]'),f=document.querySelector('.tools select')
  if(q)q.value=''
  if(f)f.selectedIndex=0
  unlock();render()
  el('info').textContent='รีเซตตารางสินค้าแล้ว · 30 แถวว่าง'
  el('list').rows[0].cells[1].firstChild.focus()
 }
 const store=tx.objectStore('products')
 store.clear()
 for(const row of fresh)store.add(row)
}

const tableNotify=el('tablePush')
let pushEpoch=0,pushBusy=false
function setPushActive(active){
 tableNotify.dataset.active=String(active)
 tableNotify.textContent=active?'แจ้งเตือนแล้ว':'เปิดแจ้งเตือน'
 tableNotify.disabled=active
}
async function restorePush(){
 if(pushBusy)return
 const n=++pushEpoch
 try{
 const sw=window.Notification?.permission==='granted'&&await navigator.serviceWorker?.getRegistration('/')
 const sub=sw&&await sw.pushManager?.getSubscription()
 const active=!!sub&&(await teamRPC('push_status',sub.toJSON(),undefined,true)).active===true
 if(n===pushEpoch){setPushActive(active);el('pushMessage').textContent=''}
 }catch{if(n===pushEpoch){setPushActive(false);el('pushMessage').textContent='ตรวจสถานะไม่ได้ ลองเปิดแจ้งเตือนอีกครั้ง'}}
}
if(['admin','supervisor'].includes(teamUser.level)){
 restorePush()
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)restorePush()})
 window.addEventListener('pageshow',e=>{if(e.persisted)restorePush()})
}else tableNotify.hidden=true
tableNotify.onclick=async function(){
 const msg=el('pushMessage')
 if(!navigator.serviceWorker||!window.Notification||!window.PushManager){
 msg.textContent='บน iPhone หรือ iPad ให้เพิ่มเว็บไปยังหน้าจอโฮม แล้วเปิดจากไอคอนเพื่อเปิดแจ้งเตือน หากใช้คอมให้ใช้เบราว์เซอร์ที่รองรับการแจ้งเตือน'
 return
 }
 pushBusy=true;pushEpoch++;this.disabled=true;this.textContent='กำลังเปิด…'
 msg.textContent='กำลังเปิดแจ้งเตือน…'
 try{
 if(await Notification.requestPermission()!=='granted'){
 msg.textContent='ยังไม่ได้รับอนุญาต กรุณาเปิดสิทธิ์แจ้งเตือนของเว็บไซต์ในตั้งค่า แล้วลองอีกครั้ง'
 return
 }
 await navigator.serviceWorker.register('/sw.js')
 const sw=await navigator.serviceWorker.ready
  const key='BMrUxIfRdRA0_NLr54OvMz9q7GYusnTUIvmTzzFA7CLyN3cFVrCiBsma_71shg0h883-U0Iyn8hD47ytwAbIsgI'.replaceAll('-','+').replaceAll('_','/')
 const sub=await sw.pushManager.getSubscription()||await sw.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(key),x=>x.charCodeAt(0))})
 await teamRPC('subscribe',sub.toJSON(),undefined,true)
 setPushActive(true)
 msg.textContent='เครื่องนี้จะรับแจ้งเตือนเมื่อมีคลิปพร้อมตรวจ'
 }catch{msg.textContent='ลงทะเบียนแจ้งเตือนไม่สำเร็จ ตรวจการเชื่อมต่อแล้วลองอีกครั้ง'}
 finally{pushBusy=false;if(this.dataset.active!=='true')setPushActive(false)}
}
