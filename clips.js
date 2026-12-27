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
const stages={queued:'เข้าคิวแล้ว',local:'รอเชื่อมมือถือ',android:'รอเปิดแอป',preparing:'กำลังเตรียม',submitted:'ส่งแล้ว รอยืนยัน',submitting:'กำลังส่ง ห้ามกดซ้ำ',posted:'โพสต์แล้ว',check:'ตรวจมือถือก่อนลองใหม่',resolution:'ความละเอียดไม่พอ',replaced:'ใช้เวอร์ชันใหม่'}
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
function platformStatus(tr,x){
 const cell=tr.insertCell();cell.className='tracking'
 for(const k of ['shopee','tiktok']){
 const state=x.delivery?.[k]
 const title=k==='shopee'?'Shopee':'TikTok'
 const text=({posted:'โพสต์สำเร็จ',preparing:'กำลังโพสต์',submitting:'กำลังโพสต์ · รอยืนยัน',submitted:'ส่งแล้ว · รอตรวจผล',android:'กำลังเตรียมโพสต์'})[state]||stages[state]||'ยังไม่ได้สั่งโพสต์'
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

function libraryRow(x){
 const tr=table.tBodies[0].insertRow(),pic=tr.insertCell(),img=el('img')
 img.item=x;img.alt='โหลดรูป';img.className='productPic';pic.append(img);photoObserver.observe(img)
 img.onclick=()=>galleryView(x,img)
 const title=tr.insertCell();title.append(el('div',name(x)),btn('▶ ดูคลิป',()=>open(x)))
 tr.insertCell().textContent=x.data.name
 tr.insertCell().textContent=x.creator_label||'—'
 tr.insertCell().textContent=when(x)
 const links=tr.insertCell(),input=el('input'),status=el('small'),save=btn('บันทึก',()=>send('shopee',true))
 input.type='url';input.placeholder='วางลิงก์สินค้า Shopee';input.value=drafts.get(x.job)??x.data.shopee??''
 input.setAttribute('aria-label','ลิงก์ Shopee '+name(x))
 links.append(input,save,status)
 if(!x.data.shopee)status.textContent='รอลิงก์ Shopee · หากหาไม่พบให้วางลิงก์เอง'
 const manual=x.data.manualShopee===true||!x.data.shopee
 const actions=tr.insertCell(),buttons={},checks={},views={}
 actions.className='publishButtons'
 if(tab==='posts')platformStatus(tr,x)
 const state=k=>x.delivery?.[k]
 const locked=k=>!canReview||x.old||x.data.coverSeconds!==0.5||(x.data.targetPlatform&&x.data.targetPlatform!==k)||(state(k)&&state(k)!=='check')
 function refresh(){
 const wait=sending.has(x.job)
 input.disabled=!!locked('shopee')||wait
 save.disabled=input.disabled||!input.value.trim()||input.value.trim()===(x.data.shopee||'')
 for(const k of ['shopee','tiktok']){
 const link=k==='shopee'?input.value.trim():x.data.tiktok
 const ok=!!link&&link===x.link_ok?.[k]&&link===x.data[k]
 checks[k].textContent=ok?'✓ ผ่านลิงก์แล้ว':'ผ่านลิงก์'
 checks[k].disabled=ok||!!locked(k)||wait||!link||link!==x.data[k]
 views[k].disabled=!link||!/^https:\/\//i.test(link)
 buttons[k].disabled=!!locked(k)||wait||!link||!x.data.tiktok
 }
 }
 for(const k of ['shopee','tiktok']){
 const box=el('div'),b=buttons[k]=btn(k==='shopee'?'Shopee':'TikTok',()=>send(k),k)
 box.append(b,el('small',stages[state(k)]||(x.old?'รุ่นเก่า':locked(k)?'ไม่พร้อมส่ง':k==='shopee'&&manual?'รอกดอัปโหลด':'อัตโนมัติ')));const label=b.textContent
 b.textContent=k==='shopee'?'อัปโหลด Shopee':'ลองโพสต์ TikTok อีกครั้ง'
 views[k]=btn('เปิด '+label,()=>window.open(k==='shopee'?input.value.trim():x.data.tiktok,'_blank','noopener,noreferrer'))
 checks[k]=btn('ผ่านลิงก์',async()=>{
 const link=x.data[k]
 if(!link||checks[k].disabled||!confirm('ตรวจสินค้าและรุ่นตรงแล้ว ยืนยันผ่านลิงก์ '+label+'?\n'+link+'\nยังไม่โพสต์คลิป'))return
 sending.add(x.job);refresh()
 try{
 const res=await mobileRPC('approve_link',{job:x.job,version:x.version,kind:k,link,previous:x.data.shopee||''})
 if(res.state!=='verified')throw Error()
 x.link_ok={...x.link_ok,[k]:link};status.textContent='ผ่านลิงก์ '+label+' แล้ว ยังไม่โพสต์'
 }catch{status.textContent='ตรวจสอบลิงก์ล่าสุดแล้วลองอีกครั้ง'}
 finally{sending.delete(x.job);refresh()}
 })
 box.append(views[k]);b.hidden=!(state(k)==='check'||(k==='shopee'&&manual&&!state(k)&&!locked(k)));actions.append(box)
 }
 input.oninput=()=>{drafts.set(x.job,input.value);status.textContent='ยังไม่บันทึก';refresh()}
 input.onkeydown=e=>{if(e.key==='Enter'&&!save.disabled)save.click()}
 refresh()
 async function send(k,only=false){
 if(sending.has(x.job)||locked(k))return
 const link=k==='shopee'?input.value.trim():x.data.tiktok
 if(k==='shopee'&&!/^https:\/\/(?:s\.shopee\.co\.th\/[a-z0-9]+\/?|shopee\.co\.th\/(?:(?:product|opaanlp)\/\d+\/\d+|[^?#]+-i\.\d+\.\d+)\/?)(?:[?#]\S*)?$/i.test(link)){status.textContent='กรุณาวางลิงก์หน้าสินค้า Shopee';return}
 if(!only&&buttons[k].disabled)return
 if(!only&&!confirm('โพสต์สาธารณะบน '+(k==='shopee'?'Shopee':'TikTok')+' พร้อมปักตะกร้า?\n'+name(x)+'\n'+link+'\nถ้ามือถือออฟไลน์ ระบบจะส่งเมื่อเชื่อมต่อ'))return
 sending.add(x.job);refresh();status.textContent='กำลังบันทึก…'
 try{
 if(!only&&k==='tiktok')await mobileRPC('approve_link',{job:x.job,version:x.version,kind:k,link})
 const r=await mobileRPC(only?'save_link':k==='shopee'?'upload_shopee':'publish_one',{job:x.job,version:x.version,kind:k,link,previous:x.data.shopee||''})
 if(k==='shopee'){drafts.delete(x.job);x.data.shopee=link}
 if(!only){x.delivery={...x.delivery,[k]:r.state};buttons[k].nextSibling.textContent=stages[r.state];if(tab==='posts'&&tr.isConnected){tr.lastElementChild.remove();platformStatus(tr,x)}}
 status.textContent=only?(manual?'บันทึกแล้ว · รอกดอัปโหลด Shopee':'บันทึกแล้ว'):'เข้าคิวแล้ว'
 }catch{status.textContent='ส่งไม่สำเร็จ ตรวจลิงก์และสถานะล่าสุดก่อนลองใหม่'}
 finally{sending.delete(x.job);refresh()}
 }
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

function draw(force=false){
 const filtered=all.filter(x=>!person.value||x.creator===person.value)
 for(const k in tabs){buttons[k].textContent=tabs[k]+(['list','posts'].includes(k)?'':'  '+filtered.filter(x=>x.state===k).length);buttons[k].classList.toggle('active',tab===k)}
 const list=tab==='list'||tab==='posts'
 $('trackingTitle').hidden=tab!=='posts'
 const rows=filtered.filter(x=>x.state===(list?'approved':tab)&&[x.creator_label,name(x),x.data.name,x.data.tiktok].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))
 const sig=JSON.stringify(rows.map(x=>[x.job,x.state,x.changed,x.stage,x.creator_label,name(x),x.delivery,x.post_urls,x.link_ok,x.data.tiktok,x.data.shopee,x.old]))
 if(!force&&sig===stamp)return
 if(!force&&list&&(sending.size||(document.activeElement?.tagName==='INPUT'&&table.contains(document.activeElement))))return
 stamp=sig;photoObserver.disconnect();observer.disconnect();queue.length=0
 labels.clear();order=tab==="pending"?rows.filter(x=>x.parts?.clip).reverse():[];if(!order.some(x=>x.job===anchor))anchor=""
 grid.replaceChildren();table.tBodies[0].replaceChildren();table.hidden=!list
 for(const [k,v] of cache)if(!rows.some(x=>coverKey(x)===k)){URL.revokeObjectURL(v);cache.delete(k)}
 $('notice').textContent=rows.length?'':'ยังไม่มีรายการในหมวดนี้'
 for(const x of rows){
 if(list){libraryRow(x);continue}
 const card=el('article'),art=el('div'),info=el('div'),actions=el('div')
 art.className='art';info.className='info';actions.className='actions'
 if(x.parts?.cover){
 const img=el('img');img.alt=name(x);img.item=x;art.append(img)
 if(cache.has(coverKey(x)))img.src=cache.get(coverKey(x));else observer.observe(img)
 }else art.append(el('span',x.stage||'กำลังผลิต'))
 if(canReview&&x.state==='pending'){
 const top=el('div');top.className='reviewTop'
 top.onclick=e=>e.stopPropagation()
 top.append(btn('แก้ไข',()=>editRequest(x)),btn('ผ่าน',()=>decide(x),'yes'))
 art.append(top)
 }else{const status=el('b',tabs[x.state]);status.className=x.state;art.append(status)}
 const title=el('h3',name(x));title.title=x.data.name
 info.append(title,el('small',[x.creator_label,x.version?'v'+x.version:'',when(x)].filter(Boolean).join(' · ')))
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
 if(j.state==='review'||all.some(x=>x.data.id===j.product&&x.state==='revise'))continue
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
view.onclose=()=>{token++;const v=view.querySelector('video');if(v){v.pause();URL.revokeObjectURL(v.src)}$('player').replaceChildren()}
function editRequest(x){
 if(busy)return
 token++
 const v=view.querySelector('video')
 if(v){v.pause();URL.revokeObjectURL(v.src)}
 $('player').replaceChildren()
 $('title').textContent='แจ้งแก้ไขคลิป'
 $('message').textContent=''
 const controls=$('controls'),options=el('div'),note=el('textarea')
 options.className='fixParts'
 const choices=[]
 for(const [key,title] of Object.entries({clip:'คลิป',cover:'หน้าปก',voice:'เสียงพากย์'})){
 const label=el('label'),input=el('input')
 input.type='checkbox';input.value=key;choices.push(input);label.append(input,title);options.append(label)
 }
 note.rows=4;note.maxLength=1500;note.placeholder='เช่น เปลี่ยนข้อความบนปก และลดความเร็วเสียงพากย์'
 const label=el('label','รายละเอียดที่ต้องแก้');label.append(note)
 const send=btn('ส่งแก้ไข',()=>{
 const selected=choices.filter(c=>c.checked).map(c=>c.value)
 if(!selected.length){$('message').textContent='เลือกอย่างน้อย 1 รายการ';return}
 if(!note.value.trim()){$('message').textContent='กรุณาระบุรายละเอียดที่ต้องแก้';note.focus();return}
 decide(x,selected,note.value.trim())
 },'yes')
 controls.replaceChildren(el('p',name(x)),el('strong','ต้องการแก้ไขอะไรบ้าง? เลือกได้หลายข้อ'),options,label,send)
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
 bar.append(btn('แก้ไข',()=>editRequest(x)),btn('ผ่าน',()=>decide(x),'yes'))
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
async function decide(x,part='',note=''){
 if(busy)return
 if(part&&!note){$('message').textContent='กรุณาระบุจุดที่ต้องแก้';return}
 const target=view.open?$('message'):$('notice')
 busy=true;target.textContent='กำลังบันทึก…'
 try{
 const data={job:x.job,version:x.version,note}
 for(const k of ['clip','cover','voice'])data[k]=part.includes(k)?'no':'yes'
 await mobileRPC('decide',data)
 anchor=order[order.findIndex(y=>y.job===x.job)+1]?.job||''
 if(view.open)view.close()
 all=all.filter(i=>i.job!==x.job);draw(true)
 $('notice').textContent=part?'ส่งแก้แล้ว':'บันทึก '+name(x)+' เข้าตารางแล้ว'
 await reload()
 }catch{target.textContent='บันทึกไม่สำเร็จ กรุณาตรวจเวอร์ชันล่าสุด'}finally{busy=false}
}
reload();setInterval(()=>{if(!document.hidden&&!view.open&&!busy)reload()},12000)
})()



