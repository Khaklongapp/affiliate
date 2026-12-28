const el=id=>document.getElementById(id);
const fields=['link','name','variant','brief'];
const rows=[]
const voices={dream:'Dream',jubpy:'จุ๊บปี้',khunkung:'คุณคุง',mesa:'เมษา'}
const voicePref='gv-speaker-'+teamUser.id
let defaultSpeaker='dream'
try{const stored=localStorage.getItem(voicePref);if(Object.hasOwn(voices,stored))defaultSpeaker=stored}catch{}
const voiceLabel=()=>el('voiceBtn').textContent='เสียงพากย์ · '+voices[defaultSpeaker]
voiceLabel()
let previews,playing
const voiceDialog=el('voicePicker')
const voiceMsg=document.createElement('small')
voiceMsg.setAttribute('role','status')
el('voiceChoices').after(voiceMsg)
function silence(){
 if(!playing)return
 const {audio,button}=playing
 playing=null
 audio.pause();audio.currentTime=0
 button.textContent='▶ ฟังเสียง'
 button.setAttribute('aria-pressed','false')
 voiceMsg.textContent=''
}
voiceDialog.addEventListener('close',silence)
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()})
async function loadPreviews(){
 const data=await prodRPC('voice_previews')
 const bank={}
 for(const key of Object.keys(voices)){
 if(!data?.[key])throw Error('missing preview')
 const audio=new Audio('data:audio/mpeg;base64,'+data[key])
 audio.preload='auto'
 bank[key]=audio
 }
 return bank
}
el('voiceBtn').onclick=()=>{
 const dlg=el('voicePicker'),box=el('voiceChoices')
 box.replaceChildren()
 for(const [id,label] of Object.entries(voices)){
 const b=document.createElement('button')
 b.type='button';b.textContent=(defaultSpeaker===id?'✓  ':'')+label
 b.setAttribute('aria-pressed',String(defaultSpeaker===id))
 b.onclick=()=>{
 defaultSpeaker=id
 try{localStorage.setItem(voicePref,id)}catch{}
 voiceLabel();dlg.close()
 for(const opt of document.querySelectorAll('.speaker option[value=""]'))opt.textContent='ตามที่เลือก · '+label
 }
 const listen=document.createElement('button'),row=document.createElement('div')
 listen.type='button';listen.textContent='▶ ฟังเสียง';listen.disabled=true
 listen.setAttribute('aria-label','ฟังเสียง '+label)
 listen.setAttribute('aria-pressed','false')
 listen.dataset.voice=id
 listen.onclick=()=>{
 const same=playing?.button===listen
 silence()
 if(same)return
 const audio=listen.sample
 const current=playing={audio,button:listen}
 listen.textContent='■ หยุด'
 listen.setAttribute('aria-pressed','true')
 voiceMsg.textContent='กำลังเล่นเสียง '+label
 audio.onended=()=>{if(playing===current)silence()}
 audio.play().catch(()=>{if(playing===current){silence();voiceMsg.textContent='เล่นเสียงไม่ได้ กรุณาลองใหม่'}})
 }
 row.append(b,listen);box.append(row)
 }
 dlg.showModal()
 voiceMsg.textContent='กำลังโหลดตัวอย่างเสียง…'
 previews??=loadPreviews()
 previews.then(bank=>{
 for(const button of box.querySelectorAll('[data-voice]')){
 button.sample=bank[button.dataset.voice];button.disabled=false
 }
 voiceMsg.textContent=''
 }).catch(()=>{previews=null;voiceMsg.textContent='โหลดเสียงไม่ได้ ปิดแล้วเปิดใหม่เพื่อลองอีกครั้ง'})
}
let db,selected,previewUrl;
const open=indexedDB.open(teamUser.id==='76d90828-ec6b-462d-8631-1b7f13dfa9e3'?'khaklong-video-1':'gv-'+teamUser.id,1);
open.onupgradeneeded=()=>open.result.createObjectStore('products',{keyPath:'id'});
open.onerror=()=>el('info').textContent='เปิดฐานข้อมูลไม่ได้ กรุณาตรวจสิทธิ์พื้นที่จัดเก็บ';
open.onsuccess=()=>{
 db=open.result;
 db.transaction('products').objectStore('products').getAll().onsuccess=e=>{
  rows.push(...e.target.result.sort((a,b)=>a.number-b.number));
  if(!rows.length)add(30);
  el('excelBtn').disabled=el('resetProducts').disabled=false;window.gVTableReady=true;render();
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
 if(states.has(row.id))return statusFor(states.get(row.id))
 if(!productChannel(productLink(row)))return 'รอลิงก์ TikTok/Shopee'
 if(!row.image)return 'พร้อมผลิต'
 if(row.width<480||row.height<480)return 'รูปเล็ก · ตรวจซ้ำ';
 if(rows.some(x=>x!==row&&x.hash===row.hash))return 'รูปซ้ำ · ตรวจซ้ำ';
 return 'พร้อมผลิต'
}
function refresh(){
 let ready=0;
 rows.forEach((row,i)=>{
  const cells=el('list').rows[i].cells;
  cells[1].firstChild.readOnly=starting.has(row.id)||!!row.status||states.has(row.id)&&states.get(row.id).state!=='failed'
  const choice=cells[2].querySelector('.speaker')
  choice.disabled=cells[1].firstChild.readOnly
  if(choice.disabled)choice.value=states.get(row.id)?.speaker||row.speaker||'dream'
  const status=check(row);
  if(status==='พร้อมผลิต')ready++;
  cells[6].textContent=status;
  cells[6].className=status==='พร้อมผลิต'?'ready':'';
  const first=cells[7].firstChild
  first.disabled=starting.has(row.id)
  first.textContent=first.disabled?'กำลังส่ง…':row.status==='ต้องแก้'?'เปิดงานใหม่':row.status==='ผ่าน'||row.status==='รอตรวจ'?'ตรวจงาน':statusFor(states.get(row.id))
 });
 el('count').textContent=ready+' พร้อมผลิต / '+rows.length+' แถว';
}
function update(row,key,value){
 if(key==='link'){
 if(starting.has(row.id)||row.status||states.has(row.id)&&states.get(row.id).state!=='failed')return
 const k=productChannel(value)
 Object.assign(row,{sourceChannel:k,tiktok:k==='tiktok'?value:'',shopee:k==='shopee'?value:'',showcase:!!k})
 }
 row[key]=value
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
   if(field==='name')input.placeholder='ดึงจากลิงก์';
   input.value=field==='link'?productLink(row):row[field]||'';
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
   if(field==='name'){
    const choice=document.createElement('select')
    choice.className='speaker';choice.setAttribute('aria-label','เสียงพากย์แถว '+row.number)
    choice.add(new Option('ตามที่เลือก · '+voices[defaultSpeaker],''))
    for(const [key,label] of Object.entries(voices))choice.add(new Option(label,key))
    choice.value=row.speaker||''
    choice.onchange=()=>{row.speaker=choice.value;save(row)}
    td.append(choice)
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
  if(row.clipName){const title=document.createElement('small');title.textContent='✓ '+row.clipName;tr.cells[2].append(title)}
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
 el('voiceBtn').disabled=true
 try{
 await pull()
 const seen=new Set(rows.filter(r=>states.has(r.id)||r.status).map(productLink))
 const selected=rows.filter((r,i)=>{
 if(el('list').rows[i].hidden||!productChannel(productLink(r))||seen.has(productLink(r))||states.has(r.id)||r.status)return false
 seen.add(productLink(r));return true
 })
 if(!selected.length){el('productionInfo').textContent='ยังไม่มีลิงก์ใหม่ในแถวที่แสดง';return}
 if(!confirm('เริ่มผลิต '+selected.length+' คลิป จากแถว '+selected.map(r=>r.number).join(', ')+' ใช่ไหม'))return
 let count=0
 for(const row of selected){
 row.showcase=true;save(row);await startJob(row)
 if(states.has(row.id))count++
 }
 el('productionInfo').textContent='เข้าคิวแล้ว '+count+' จาก '+selected.length+' แถว · ติดตามในหน้าทำและตรวจคลิป'
 }catch{el('productionInfo').textContent='ตรวจคิวไม่สำเร็จ ลองใหม่อีกครั้ง'}finally{this.disabled=false;el('voiceBtn').disabled=false}
}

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


