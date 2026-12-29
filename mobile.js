const el=id=>document.getElementById(id), notice=t=>el('notice').textContent=t
const names={pending:'รอตรวจ',revise:'ส่งแก้',approved:'อนุมัติแล้ว',product:'สินค้า'}
if(teamUser.level==='admin')names.add='＋ เพิ่มสินค้า'
let tab='pending',items=[],deep=new URLSearchParams(location.search).get('job')
let productionLoaded=false,productionFresh=false
function node(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
function showChannels(parent,x,links=false){
 const labels={daily_wait:'รอโควตาโพสต์รอบถัดไป',replaced:'เปลี่ยนเป็นเวอร์ชันใหม่',queued:'เข้าคิว',local:'รอเชื่อมมือถือ',android:'พักการโพสต์',preparing:'กำลังใส่ตะกร้าและตรวจคลิป',submitting:'กำลังส่ง · ตรวจผลก่อนลองใหม่',submitted:'ส่งแล้ว · รอตรวจผล',posted:'โพสต์แล้ว',resolution:'ตรวจความละเอียด',check:'ตรวจสอบในแอป',cover_choice:'รอเลือกรูปปก'}
 labels.link_retry='ลิงก์ไม่ผ่านครั้งแรก · รอลองครั้งที่ 2'
 for(const channel of ['tiktok','shopee']){
 const state=x.delivery[channel];if(!state)continue
 if(channel==='tiktok'&&state==='link_retired')continue
 const line=node('p',(channel==='tiktok'?'TikTok':'Shopee')+' · '+((channel==='tiktok'&&state==='check'&&x.tiktok_check)||labels[state]||'รอตรวจสอบ'))
 line.style.color=state==='posted'?'#007958':'#865100'
 if(links&&x.post_urls?.[channel]){
 const url=new URL(x.post_urls[channel])
 if(url.protocol==='https:'&&/(^|\.)(tiktok\.com|shopee\.co\.th|shp\.ee|shopee\.com)$/.test(url.hostname)){
 const a=node('a','ดูโพสต์');a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';line.append(' ',a)
 }}
 parent.append(line)
 }}
const approvals=GVBulkApproval({
 light:true,
 lock:value=>{el('jobs').inert=value},
 async refresh(done){
  items=items.filter(x=>!done.some(item=>item.job===x.job))
  draw()
  await reload()
 }
})
function draw(){
 approvals.render(items,tab==='pending')
 el('tabs').replaceChildren();el('jobs').replaceChildren();el('new').hidden=tab!=='add'
 for(const [k,title] of Object.entries(names)){
 const list=items.filter(i=>i.state===k)
 const b=node('button',title+(k==='add'?'':' '+list.length));b.className=k===tab?'active':''
 b.onclick=()=>{tab=k;draw()};el('tabs').append(b)
 if(tab!==k||k==='add')continue
 if(tab==='product'&&canReview&&!productionFresh)el('jobs').append(node('p','กำลังตรวจสถานะสินค้าอีกครั้ง กรุณารอสักครู่'))
 else if(!list.length)el('jobs').append(node('p','ยังไม่มีรายการในหมวดนี้'))
 for(const x of list){
 const btn=node('button',x.data.name==='กำลังดึงข้อมูล TikTok'?'ค้นหาสินค้า · '+x.data.tiktok.slice(-26):x.data.name||'สินค้า '+x.data.number)
 btn.append(node('small',[x.data.variant,x.version?'v'+x.version:'',x.changed?new Date(x.changed).toLocaleString('th-TH'):''].filter(Boolean).join(' · ')))
 if(x.delivery)showChannels(btn,x)

 if(x.state==='revise'){const j=states.get(x.data.id),n=node('b',j&&!cancelledProduct(x.data.id)?'รุ่น '+j.seq+' · '+statusFor(j):'เข้าคิวแก้แล้ว');n.dataset.fix=x.data.id;btn.append(n)}
 if(x.state==='pending'&&x.data.corrected)btn.append(node('small','คำขอแก้ครั้งก่อน · '+x.data.corrected))
 if(x.verdict?.note)btn.append(node('small',x.verdict.note))
 btn.onclick=()=>openJob(x);el('jobs').append(btn);if(x.state==='product'&&canReview&&productionFresh)window.launchProduct(x,el('jobs'))
 }
 }
}
async function reload(){
 try{
 const [reviews,products,loaded]=await Promise.all([mobileRPC('queue'),canReview?teamRPC('list').catch(()=>[]):[],pull().then(()=>true,()=>false)])
 items=reviews
 const versions=new Map(products.map(p=>[p.id,Number(p.version)]))
 for(const x of items)if(['pending','approved'].includes(x.state))x.old=versions.get(x.data.id)!==Number(x.version)
 const preview=el('review').querySelector('.caption-preview')
 if(preview)preview.refreshCaption(items.find(x=>x.job===preview.dataset.job))
 productionFresh=loaded
 if(loaded)productionLoaded=true
 if(productionLoaded)for(const data of products)if(!cancelledProduct(data.id)&&data.showcase&&data.tiktok&&!data.version&&!items.some(i=>i.data.id===data.id))items.push({state:'product',data,job:data.id,parts:{},changed:null})
 draw()
 const found=items.find(x=>x.job===deep)
 if(found){deep=null;history.replaceState(null,'','/mobile.html');openJob(found)}
 }catch{notice('โหลดคิวไม่สำเร็จ โปรดตรวจอินเทอร์เน็ต')}
}
async function openJob(x){
 if(approvals.busy)return
 const d=el('review'),urls=[],close=node('button','ปิด')
 close.onclick=()=>d.close();close.className='exit'
 d.oncancel=e=>{if(close.disabled)e.preventDefault()}
 d.onclose=()=>{urls.forEach(URL.revokeObjectURL);d.replaceChildren()}
 d.replaceChildren(close,node('h2',x.data.name||'ตรวจงาน'),node('p',[x.data.variant,x.data.brief,x.verdict?.note].filter(Boolean).join(' · ')))
 const preview=window.gvCaptionPreview?.(x)
 if(preview)d.append(preview)
 if(x.data.targetPlatform==='shopee')d.append(node('strong','ตรวจเฉพาะ Shopee · TikTok โพสต์แล้ว'))
 for(const [key,title] of [['tiktok','TikTok'],['shopee','Shopee']]){
 if(key==='tiktok'&&x.delivery?.tiktok==='link_retired')continue
 try{const u=new URL(x.data[key]);if(u.protocol==='https:'&&/(^|\.)(tiktok\.com|shopee\.co\.th)$/.test(u.hostname)){const a=node('a','ตรวจตะกร้า '+title+' '+(key==='shopee'?x.data.offerName||'':''));a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.style.display='block';d.append(a)}}catch{}}
 d.showModal()
 if(x.delivery)showChannels(d,x,true)
 if(Object.values(x.delivery||{}).includes('android')){const loc=node('p','ตำแหน่งไฟล์ในมือถือ · Movies/GadgetVideo/'+x.job);loc.style.overflowWrap='anywhere';d.append(loc)}
 const form=node('form',''),msg=node('p','กำลังรับไฟล์…')
 msg.setAttribute('role','status')
 d.append(form,msg)
 const can=canReview&&x.state==='pending'
 try{
 for(const [kind,title] of Object.entries(x.state==='product'?{image:'รูปสินค้า'}:{clip:'คลิป',cover:'รูปปก',voice:'เสียงพากย์'})){
 form.append(node('h3',title))
 if(x.parts?.[kind]){
 const file=await readMedia(x.job,kind,x.parts[kind])
 if(!form.isConnected)return
 const src=URL.createObjectURL(file);urls.push(src)
 const media=node(kind==='clip'?'video':kind==='voice'?'audio':'img','')
 media.src=src;media.controls=true;media.playsInline=true;media.onerror=()=>{msg.textContent='เครื่องนี้เปิดไฟล์ไม่ได้ กรุณาตรวจบนคอม'}
 form.append(media)
 }else form.append(node('p',kind==='image'?'ดูรูปและหน้าปกเมื่อผลิตเสร็จ':'ฟังจากเสียงที่รวมอยู่ในคลิปด้านบน'))
 if(can){
 const select=node('select','');select.name=kind;select.required=true
 select.append(new Option('เลือกผลตรวจ'+title,''),new Option('ผ่าน','yes'),new Option('ส่งแก้','no'));form.append(select)
 }else if(x.verdict)form.append(node('p',x.verdict[kind]==='yes'?'ผ่าน':'ส่งแก้'))
 }
 msg.textContent=''
 if(!can)return
 const send=node('button','บันทึกผลตรวจ')
 const parts={clip:form.elements.clip,voice:form.elements.voice,cover:form.elements.cover}
 const hint=node('p',x.data.targetPlatform==='shopee'?'ผ่านแล้วเก็บเข้าคลัง':'ผ่านแล้วโพสต์ TikTok อัตโนมัติ ถ้ามีลิงก์ Shopee จะโพสต์ทั้งสองช่องทาง')
 const revision=window.GVRevisionOptions(x,parts,msg,changed=>{
   send.textContent=changed?'ส่งแก้ไข':'บันทึกผลตรวจ'
   hint.hidden=changed
   // A revision always goes back for review. Keep explicit corrections on the other parts.
   for(const select of Object.values(parts))select.required=!changed
 })
 form.append(revision.panel,hint,send)
 form.onsubmit=async e=>{
 e.preventDefault();if(send.disabled)return
 const data=revision.read()
 if(!data){msg.scrollIntoView({block:'nearest'});return}
 for(const key of Object.keys(parts))if(!data[key])data[key]='yes'
 const enabled=[close,...form.querySelectorAll('select:enabled,button:enabled,textarea:enabled')]
 enabled.forEach(c=>c.disabled=true)
 msg.textContent='กำลังบันทึก…'
 try{const r=await mobileRPC('decide',{job:x.job,version:x.version,...data});d.close();notice(r.status==='ผ่าน'?'บันทึกเข้าคลังแล้ว':'เข้าคิวแก้แล้ว · จะส่งกลับให้ตรวจเมื่อเสร็จ');await reload()}
 catch{msg.textContent='บันทึกไม่ได้ กรุณาปิดแล้วตรวจเวอร์ชันล่าสุด';enabled.forEach(c=>c.disabled=false);msg.scrollIntoView({block:'nearest'})}
 }
 }catch{msg.textContent='เปิดไฟล์ไม่ได้ กรุณาลองใหม่'}
}
const form=el('new').querySelector('form')
form.onsubmit=async e=>{
 e.preventDefault()
 const b=form.querySelector('button');b.disabled=true
 try{
 const data=Object.fromEntries(new FormData(form))
 function valid(value,domain){const u=new URL(value);return u.protocol==='https:'&&(u.hostname===domain||u.hostname.endsWith('.'+domain))&&u.pathname.length>1}
 if(!valid(data.tiktok,'tiktok.com'))throw Error('ตรวจลิงก์สินค้า TikTok')
 await prodRPC('start',{data:{id:crypto.randomUUID(),name:'กำลังดึงข้อมูล TikTok',showcase:true,tiktok:data.tiktok,shopee:''}})
 form.reset();tab='product';notice('เข้าคิวค้นหาสินค้าแล้ว');await reload()
 }catch(err){notice(err.message)}finally{b.disabled=false}
}
if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)el('hint').hidden=true
reload();setInterval(()=>{if(!document.hidden&&(!el('review').open||el('review').querySelector('.caption-preview'))&&tab!=='add')reload()},12000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)reload()})



