(()=>{
const $=id=>document.getElementById(id),view=$('viewer'),grid=$('cards'),table=$('library')
const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n}
function btn(t,fn,cls=''){const b=el('button',t);b.className=cls;b.onclick=fn;return b}
const tabs={pending:'รอตรวจ',running:'กำลังทำ',revise:'ส่งแก้',approved:'ผ่านแล้ว',list:'ตารางชื่อคลิป',posts:'โพสต์ขึ้นแพลตฟอร์ม'}
let all=[],tab=location.hash==='#posts'?'posts':location.hash==='#library'?'list':'pending',stamp='',busy=false,loading=false,token=0
const search=el('input');search.id='query';search.placeholder='ค้นหาชื่อคลิปหรือสินค้า';search.oninput=()=>draw(true)
const buttons={}
for(const [k,t] of Object.entries(tabs)){buttons[k]=btn(t,()=>{tab=k;draw(true)});$('tabs').append(buttons[k])}
const person=el('select');person.id='creator';person.setAttribute('aria-label','เลือกพนักงาน');person.onchange=()=>draw(true);search.placeholder='ชื่อพนักงาน คลิป หรือสินค้า';if(canReview)$('tabs').append(person);$('tabs').append(search)
const name=x=>x.data.clipName||x.data.coverName||x.data.name||'คลิปสินค้า'
const key=x=>x.data.id+'-'+x.version
const coverKey=x=>x.job+'@'+x.changed
const cache=new Map(),queue=[]
let active=0
function pump(){
 while(active<3&&queue.length){
 const [img,x]=queue.shift()
 if(!img.isConnected)continue
 active++
 readMedia(x.job,'cover',x.parts.cover).then(blob=>{
 if(!img.isConnected)return
 const url=URL.createObjectURL(blob);cache.set(coverKey(x),url);img.src=url
 }).catch(()=>img.alt='เปิดคลิปเพื่อดูภาพ').finally(()=>{active--;pump()})
 }
}
const observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);queue.push([e.target,e.target.item])}pump()},{rootMargin:'280px'})
const when=x=>x.changed?new Date(x.changed).toLocaleString('th-TH',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):''
const drafts=new Map(),photos=new Map(),sending=new Set()
const stages={daily_wait:'รอโควตาโพสต์รอบถัดไป',queued:'เข้าคิวแล้ว',local:'รอเชื่อมมือถือ',android:'รอเปิดแอป',preparing:'กำลังเตรียม',submitted:'ส่งแล้ว รอยืนยัน',submitting:'กำลังส่ง ห้ามกดซ้ำ',posted:'โพสต์แล้ว',check:'ตรวจมือถือก่อนลองใหม่',resolution:'ความละเอียดไม่พอ',replaced:'ใช้เวอร์ชันใหม่'}
const photoObserver=new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting){photoObserver.unobserve(e.target);loadPhoto(e.target)}
},{rootMargin:'160px'})
let downloads=Promise.resolve()
function loadPhoto(img){
 const x=img.item
 downloads=downloads.then(async()=>{
 if(!img.isConnected)return
 let url=photos.get(x.job)
 if(!url){
 const data=await mobileRPC('product_photo',{job:x.job})
 const blob=data?new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/jpeg'}):await readMedia(x.job,'cover',x.parts.cover)
 url=URL.createObjectURL(blob);photos.set(x.job,url)
 }
 img.src=url
 }).catch(()=>{img.alt='ลองโหลดใหม่';img.onclick=()=>loadPhoto(img)})
}
async function galleryView(x,img){
 if(!img.src)return
 const id=++token
 const full=el('img'),save=el('a'),thumbs=el('div'),label=el('small')
 thumbs.className='photoChoices';full.className='largePhoto';save.className='photoDownload'
 save.textContent='บันทึกรูปที่เลือก'
 $('controls').replaceChildren(thumbs,label,save)
 $('title').textContent=name(x);$('player').replaceChildren(full)
 $('message').textContent='กำลังโหลดรูปเพิ่มเติม…'
 view.showModal()
 function display(items){
 thumbs.replaceChildren()
 items.forEach(({src,source},i)=>{
 const t=el('img'),button=btn('',()=>{
 full.src=src;full.alt=name(x)+' '+(i+1)
 label.textContent=source+' · '+(i+1)+' / '+items.length
 save.href=src;save.download='product-'+x.job+'-'+(i+1)+'.jpg'
 for(const b of thumbs.children)b.classList.toggle('chosen',b===button)
 })
 t.src=src;t.alt='เลือกรูป '+(i+1);button.append(t);thumbs.append(button)
 })
 thumbs.firstChild.click()
 }
 display([{src:img.src,source:'ภาพตัวอย่าง'}])
 try{
 const data=await mobileRPC('gallery',{job:x.job})
 if(id!==token||!view.open)return
 if(data?.length)display(data.map(p=>({src:'data:image/jpeg;base64,'+p.jpeg,source:p.source})))
 $('message').textContent=(data?.length?'':'รูปอื่นยังไม่พร้อม · ')+'แตะรูปเล็กเพื่อเลือก หรือกดรูปใหญ่ค้างเพื่อคัดลอก'
 }catch{if(id===token)$('message').textContent='โหลดรูปเพิ่มเติมไม่ได้ กรุณาเปิดใหม่'}
}
const checkReason=(x,k)=>k==='tiktok'&&x.delivery?.tiktok==='check'&&x.tiktok_check
const retiredTikTok=x=>x.delivery?.tiktok==='link_retired'
const showInPosts=x=>!retiredTikTok(x)||x.data.shopee||x.delivery?.shopee||x.post_urls?.shopee
stages.link_retry='ลิงก์ไม่ผ่านครั้งแรก · รอลองครั้งที่ 2'
function platformStatus(tr,x){
 const cell=tr.insertCell();cell.className='tracking'
 for(const k of ['shopee','tiktok']){
 if(k==='tiktok'&&retiredTikTok(x))continue
 const state=x.delivery?.[k]
 const title=k==='shopee'?'Shopee':'TikTok'
 const text=checkReason(x,k)||({posted:'โพสต์สำเร็จ',preparing:'กำลังโพสต์',submitting:'กำลังโพสต์ · รอยืนยัน',submitted:'ส่งแล้ว · รอตรวจผล',android:'กำลังเตรียมโพสต์'})[state]||stages[state]||'ยังไม่ได้สั่งโพสต์'
 const line=el('div',title+' · '+text)
 line.className=state==='posted'?'sent':state?'progress':'idle'
 try{
 const url=new URL(x.post_urls?.[k])
 if(state==='posted'&&url.protocol==='https:'&&/(^|\.)(tiktok\.com|shopee\.co\.th|shp\.ee|shopee\.com)$/.test(url.hostname)){
 const a=el('a',' เปิดโพสต์ ↗');a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';line.append(a)
 }
 }catch{}
 cell.append(line)
 }
}

function libraryRow(x,expanded){
 const tr=table.tBodies[0].insertRow(),pic=tr.insertCell(),img=el('img')
 img.item=x;img.alt='โหลดรูป';img.className='productPic';pic.append(img);photoObserver.observe(img)
 img.onclick=()=>galleryView(x,img)
 const title=tr.insertCell();title.append(el('div',name(x)),btn('▶ ดูคลิป',()=>open(x)))
 const preview=window.gvCaptionPreview?.(x)
 if(preview){title.append(preview);preview.open=expanded.has(x.job)}
 if(tab==='list'&&retiredTikTok(x))title.append(el('small','TikTok · หยุดอัปโหลดหลังตรวจลิงก์ไม่ผ่าน 2 ครั้ง'))
 tr.insertCell().textContent=x.data.name
 tr.insertCell().textContent=x.creator_label||'—'
 tr.insertCell().textContent=when(x)
 const links=tr.insertCell(),actions=tr.insertCell(),status=el('small'),input=el('input')
 actions.className='publishButtons'
 if(tab==='posts')platformStatus(tr,x)
 const platforms=retiredTikTok(x)?{shopee:'Shopee'}:{tiktok:'TikTok',shopee:'Shopee'}
 const missing=Object.keys(platforms).filter(k=>!x.data[k])
 const locked=k=>!canReview||x.old||x.data.coverSeconds!==0.5||(x.data.targetPlatform&&x.data.targetPlatform!==k)||(x.delivery?.[k]&&x.delivery[k]!=='check')
 for(const [k,label] of Object.entries(platforms)){
 const link=x.data[k],state=x.delivery?.[k],box=el('div')
 if(link&&productChannel(link)===k){
 const a=el('a',label+' ↗ '+link);a.href=link;a.target='_blank';a.rel='noopener noreferrer';links.append(a)
 }
 const b=btn('อัปโหลด '+label,()=>send(k,false),k)
 b.disabled=!!locked(k)||!link||sending.has(x.job)
 box.append(b,el('small',checkReason(x,k)||stages[state]||(!link?'รอลิงก์':x.data[k==='tiktok'?'manualTiktok':'manualShopee']?'รอกดอัปโหลด':'รอเข้าคิว')))
 actions.append(box)
 }
 if(missing.some(k=>!locked(k))){
 input.type='url';input.placeholder='วางลิงก์ '+missing.map(k=>platforms[k]).join('/')
 input.value=drafts.get(x.job)||''
 const save=btn('บันทึก',()=>send(productChannel(input.value),true))
 input.oninput=()=>{drafts.set(x.job,input.value);status.textContent='ยังไม่บันทึก'}
 input.onkeydown=e=>{if(e.key==='Enter')save.click()}
 links.append(input,save)
 }
 links.append(status)
 async function send(k,only){
 if(sending.has(x.job))return
 if(!Object.hasOwn(platforms,k)||locked(k)||(only&&!missing.includes(k))){status.textContent='กรุณาใส่ลิงก์สินค้าในช่องทางที่ขาด';return}
 const link=only?input.value.trim():x.data[k]
 if(!only&&!confirm('โพสต์สาธารณะและปักตะกร้า '+platforms[k]+'?\n'+name(x)+'\n'+link))return
 sending.add(x.job);status.textContent='กำลังบันทึก…'
 try{
 const r=await mobileRPC(only?'save_link':'upload_channel',{job:x.job,version:x.version,kind:k,link,previous:x.data[k]||''})
 if(only){drafts.delete(x.job);x.data[k]=link;x.data[k==='tiktok'?'manualTiktok':'manualShopee']=true}
 else x.delivery={...x.delivery,[k]:r.state}
 $('notice').textContent=only?'บันทึกแล้ว · กดอัปโหลด '+platforms[k]+' เมื่อต้องการโพสต์':'ส่งเข้าคิวแล้ว'
 }catch{status.textContent='ทำรายการไม่ได้ กรุณาตรวจลิงก์และสถานะล่าสุด';return}
 finally{sending.delete(x.job)}
 draw(true);await reload()
 }
}
async function discard(x){
 if(busy||!canReview||x.state!=='pending'||!confirm('ลบ '+name(x)+' ออกจากห้องตรวจคลิป? งานนี้จะไม่ถูกโพสต์'))return
 busy=true
 try{
 await mobileRPC('discard',{job:x.job,version:x.version})
 if(view.open)view.close()
 all=all.filter(y=>y.job!==x.job);draw(true)
 $('notice').textContent='ลบออกจากห้องตรวจแล้ว'
 }catch{(view.open?$('message'):$('notice')).textContent='ลบไม่ได้ กรุณาตรวจสถานะล่าสุด'}
 finally{busy=false}
 await reload()
}
const videos=new Map(),labels=new Map()
let order=[],anchor='',ahead=[],working=false
function paint(k){
 const b=labels.get(k),item=videos.get(k)
 if(b)b.textContent=item?.ready?'▶ ดูคลิป · พร้อม':item?'▶ กำลังโหลด…':'▶ ดูคลิป'
}
function fetchClip(x,manual=false){
 const k=coverKey(x)
 let item=videos.get(k)
 if(!item){
 item={manual}
 videos.set(k,item);paint(k)
 item.promise=readMedia(x.job,'clip',x.parts.clip,()=>item.manual||videos.get(k)===item)
 .then(blob=>{item.ready=true;paint(k);return blob})
 .catch(e=>{if(videos.get(k)===item)videos.delete(k);paint(k);throw e})
 }
 if(manual)item.manual=true
 return item.promise
}
async function warm(){
 if(working||document.hidden)return
 working=true
 const batch=ahead
 try{
 for(const x of ahead){
 if(document.hidden||!ahead.includes(x))break
 try{await fetchClip(x)}catch{}
 }
 }finally{working=false;if(batch!==ahead)warm()}
}
function plan(){
 const at=order.findIndex(x=>x.job===anchor)
 ahead=order.slice(at<0?0:at,(at<0?0:at)+3)
 const keys=new Set(ahead.map(coverKey))
 for(const k of videos.keys())if(!keys.has(k)){videos.delete(k);paint(k)}
 for(const k of keys)paint(k)
 warm()
}
document.addEventListener?.('visibilitychange',warm)

const approvals=GVBulkApproval({
 lock:value=>{busy=value;grid.inert=value},
 async refresh(done){
  all=all.filter(x=>!done.some(item=>item.job===x.job))
  draw(true)
  await reload()
 }
})
function draw(force=false){
 const filtered=all.filter(x=>!person.value||x.creator===person.value)
 for(const k in tabs){buttons[k].textContent=tabs[k]+(['list','posts'].includes(k)?'':'  '+filtered.filter(x=>x.state===k).length);buttons[k].classList.toggle('active',tab===k)}
 const list=tab==='list'||tab==='posts'
 $('trackingTitle').hidden=tab!=='posts'
 const rows=filtered.filter(x=>x.state===(list?'approved':tab)&&(tab!=='posts'||showInPosts(x))&&[x.creator_label,name(x),x.data.name,retiredTikTok(x)?'':x.data.tiktok,x.data.shopee].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))
 approvals.render(rows,tab==='pending',JSON.stringify([person.value,search.value]))
 const sig=JSON.stringify(rows.map(x=>[x.job,x.state,x.changed,x.stage,x.creator_label,name(x),x.delivery,x.tiktok_check,x.post_urls,x.link_ok,x.data.tiktok,x.data.shopee,x.old,x.data.name,x.data.coverName,x.data.coverFeature,x.data.sourceTitle,x.data.targetPlatform]))
 if(!force&&sig===stamp)return
 const previews=(list?table:grid).querySelectorAll('.caption-preview')
 const expanded=new Set([...previews].filter(p=>p.open).map(p=>p.dataset.job))
 if(!force&&list&&(sending.size||(document.activeElement?.tagName==='INPUT'&&table.contains(document.activeElement)))){
  // A focused link field postpones rebuilding the table, but delivery may have advanced.
  const byJob=new Map(rows.map(x=>[x.job,x]))
  for(const p of previews)p.refreshCaption(byJob.get(p.dataset.job))
  return
 }
 stamp=sig;photoObserver.disconnect();observer.disconnect();queue.length=0
 labels.clear();order=tab==="pending"?rows.filter(x=>x.parts?.clip).reverse():[];if(!order.some(x=>x.job===anchor))anchor=""
 grid.replaceChildren();table.tBodies[0].replaceChildren();table.hidden=!list
 for(const [k,v] of cache)if(!rows.some(x=>coverKey(x)===k)){URL.revokeObjectURL(v);cache.delete(k)}
 $('notice').textContent=rows.length?'':'ยังไม่มีรายการในหมวดนี้'
 for(const x of rows){
 if(list){libraryRow(x,expanded);continue}
 const card=el('article'),art=el('div'),info=el('div'),actions=el('div')
 art.className='art';info.className='info';actions.className='actions'
 if(x.parts?.cover){
 const img=el('img');img.alt=name(x);img.item=x;art.append(img)
 if(cache.has(coverKey(x)))img.src=cache.get(coverKey(x));else observer.observe(img)
 }else art.append(el('span',x.stage||'กำลังผลิต'))
 if(canReview&&x.state==='pending'){
 const top=el('div');top.className='reviewTop'
 top.onclick=e=>e.stopPropagation()
 top.append(btn('แก้ไข',()=>editRequest(x)),btn('ลบ',()=>discard(x),'removeClip'),btn('ผ่าน',()=>decide(x),'yes'))
 art.append(top)
 }else{const status=el('b',tabs[x.state]);status.className=x.state;art.append(status)}
 const title=el('h3',name(x));title.title=x.data.name
 info.append(title,el('small',[x.creator_label,x.version?'v'+x.version:'',when(x)].filter(Boolean).join(' · ')))
 if(canReview&&x.state==='pending'){
  const preview=window.gvCaptionPreview?.(x)
  if(preview){info.append(preview);preview.open=expanded.has(x.job)}
 }
 if(x.parts?.clip){art.onclick=()=>open(x);const play=btn('▶ ดูคลิป',art.onclick);actions.append(play);labels.set(coverKey(x),play)}

 if(x.verdict?.note)info.append(el('p',x.verdict.note))
 info.append(actions);card.append(art,info);grid.append(card)
 }
 plan()
}
async function reload(){
 if(loading)return
 loading=true
 try{
 const reviews=await mobileRPC('queue')
 const jobs=await teamRPC('list',{},undefined,'production')
 const products=await teamRPC('list')
 const map=new Map(products.map(p=>[p.id,p]))
 for(const x of reviews)x.old=Number(map.get(x.data.id)?.version)>x.version
 all=reviews.filter(x=>x.state==='approved'||(['pending','revise'].includes(x.state)&&(!map.has(x.data.id)||+map.get(x.data.id).version===x.version)))
 for(const j of jobs){
 if(j.state==='cancelled'||j.state==='review'||all.some(x=>x.data.id===j.product&&x.state==='revise'))continue
 const data=map.get(j.product);if(!data)continue
 all.push({data,creator:data.ownerId,creator_label:data.by,job:j.id,version:j.seq,state:'running',stage:/check|failed/.test(j.state)?'ต้องตรวจในตาราง':j.state==='meta_ready'?'รอ Meta AI':j.state==='waiting'?'รอข้อมูลสินค้า':j.state==='voicing'?'กำลังพากย์':'กำลังผลิตคลิป'})
 }
 const chosen=person.value,people=new Map(all.filter(x=>x.creator).map(x=>[x.creator,x.creator_label||'ไม่ระบุ']))
 if(document.activeElement!==person){person.replaceChildren(new Option('พนักงานทุกคน',''));for(const [id,label] of [...people].sort((a,b)=>a[1].localeCompare(b[1],'th')))person.add(new Option(label,id));if(people.has(chosen))person.value=chosen}
 draw()
 }catch{$('notice').textContent='โหลดคิวไม่สำเร็จ กำลังลองใหม่';stamp=''}
 finally{loading=false}
}
$('close').onclick=()=>view.close()
view.oncancel=e=>{if(busy)e.preventDefault()}
view.onclose=()=>{token++;view.classList.remove('editing');const v=view.querySelector('video');if(v){v.pause();URL.revokeObjectURL(v.src)}$('player').replaceChildren()}
function editRequest(x){
 if(busy)return
 token++
 const v=view.querySelector('video')
 if(v){v.pause();URL.revokeObjectURL(v.src)}
 $('player').replaceChildren()
 $('title').textContent='แจ้งแก้ไขคลิป'
 $('message').textContent=''
 view.classList.add('editing')
 const controls=$('controls'),options=el('div'),form=el('fieldset')
 options.className='fixParts'
 const choices={}
 for(const [key,title] of Object.entries({clip:'คลิป',cover:'หน้าปก',voice:'เสียงพากย์'})){
 const label=el('label'),input=el('input')
 input.type='checkbox';input.value=key;choices[key]=input;label.append(input,title);options.append(label)
 }
 const revision=window.GVRevisionOptions(x,choices,$('message'))
 const send=btn('ส่งแก้ไข',async()=>{
 if(busy)return
 const data=revision.read()
 if(!data||![data.clip,data.cover,data.voice].includes('no')){
 if(data)$('message').textContent='เลือกส่วนที่ต้องการแก้ หรือเปลี่ยนสไตล์หรือผู้พากย์'
 $('message').scrollIntoView({block:'nearest'})
 return
 }
 form.disabled=true;send.textContent='กำลังส่ง…'
 try{await decide(x,data)}
 finally{form.disabled=false;send.textContent='ส่งแก้ไข'}
 },'yes')
 form.append(el('legend','ส่วนที่ต้องการแก้ · เลือกได้หลายข้อ'),options,revision.panel,send)
 controls.replaceChildren(el('p',name(x)),form)
 if(!view.open)view.showModal()
 view.scrollTop=0
}
async function open(x){
 const id=++token
 $('title').textContent=name(x);$('message').textContent='กำลังโหลดคลิป…'
 const controls=$('controls');controls.replaceChildren()
 view.showModal()
 if(canReview&&x.state==='pending'){
 const bar=el('div');bar.className='actions'
 bar.append(btn('แก้ไข',()=>editRequest(x)),btn('ลบ',()=>discard(x),'removeClip'),btn('ผ่าน',()=>decide(x),'yes'))
 controls.append(bar)
 }
 try{
 if(x.state==='pending'){anchor=x.job;plan()}
 const blob=await (x.state==='pending'?fetchClip(x,true):readMedia(x.job,'clip',x.parts.clip))
 if(id!==token||!view.open)return
 const v=el('video');v.controls=true;v.playsInline=true;v.src=URL.createObjectURL(blob);$('player').replaceChildren(v);$('message').textContent=''
 v.play().catch(()=>{})
 }catch{if(id===token)$('message').textContent='โหลดคลิปไม่สำเร็จ กรุณาเปิดใหม่'}
}
async function decide(x,revision=null){
 if(busy)return
 const target=view.open?$('message'):$('notice')
 busy=true;$('close').disabled=true;target.textContent='กำลังบันทึก…'
 try{
 const data={job:x.job,version:x.version,clip:'yes',cover:'yes',voice:'yes',note:'',...revision}
 await mobileRPC('decide',data)
 anchor=order[order.findIndex(y=>y.job===x.job)+1]?.job||''
 if(view.open)view.close()
 all=all.filter(i=>i.job!==x.job);draw(true)
 $('notice').textContent=revision?'ส่งแก้แล้ว':'บันทึก '+name(x)+' เข้าตารางแล้ว'
 await reload()
 }catch{target.textContent='บันทึกไม่สำเร็จ กรุณาตรวจเวอร์ชันล่าสุด';target.scrollIntoView({block:'nearest'})}
 finally{busy=false;$('close').disabled=false}
}
reload();setInterval(()=>{if(!document.hidden&&!view.open&&!busy)reload()},12000)
})()



