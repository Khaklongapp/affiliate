(()=>{
const $=id=>document.getElementById(id),view=$('viewer'),grid=$('cards'),table=$('library')
const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n}
function btn(t,fn,cls=''){const b=el('button',t);b.className=cls;b.onclick=fn;return b}
const tabs={pending:'รอตรวจ',running:'กำลังทำ',revise:'ส่งแก้',approved:'ผ่านแล้ว',list:'ตารางชื่อคลิป'}
let all=[],tab='pending',stamp='',busy=false,loading=false,token=0
const search=el('input');search.id='query';search.placeholder='ค้นหาชื่อคลิปหรือสินค้า';search.oninput=()=>draw(true)
const buttons={}
for(const [k,t] of Object.entries(tabs)){buttons[k]=btn(t,()=>{tab=k;draw(true)});$('tabs').append(buttons[k])}
$('tabs').append(search)
const name=x=>x.data.clipName||x.data.coverName||x.data.name||'คลิปสินค้า'
const key=x=>x.data.id+'-'+x.version
const cache=new Map(),queue=[]
let active=0
function pump(){
 while(active<3&&queue.length){
 const [img,x]=queue.shift()
 if(!img.isConnected)continue
 active++
 readMedia(x.job,'cover',x.parts.cover).then(blob=>{
 if(!img.isConnected)return
 const url=URL.createObjectURL(blob);cache.set(x.job,url);img.src=url
 }).catch(()=>img.alt='เปิดคลิปเพื่อดูภาพ').finally(()=>{active--;pump()})
 }
}
const observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);queue.push([e.target,e.target.item])}pump()},{rootMargin:'280px'})
const when=x=>x.changed?new Date(x.changed).toLocaleString('th-TH',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):''
function draw(force=false){
 for(const k in tabs){buttons[k].textContent=tabs[k]+(k==='list'?'':'  '+all.filter(x=>x.state===k).length);buttons[k].classList.toggle('active',tab===k)}
 const list=tab==='list'
 const rows=all.filter(x=>x.state===(list?'approved':tab)&&[name(x),x.data.name,x.data.tiktok].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))
 const sig=JSON.stringify(rows.map(x=>[x.job,x.state,x.changed,x.stage,name(x)]))
 if(!force&&sig===stamp)return
 stamp=sig;observer.disconnect();queue.length=0
 grid.replaceChildren();table.tBodies[0].replaceChildren();table.hidden=!list
 for(const [k,v] of cache)if(!rows.some(x=>x.job===k)){URL.revokeObjectURL(v);cache.delete(k)}
 $('notice').textContent=rows.length?'':'ยังไม่มีรายการในหมวดนี้'
 for(const x of rows){
 if(list){
 const tr=table.tBodies[0].insertRow()
 tr.insertCell().textContent=name(x)
 tr.insertCell().textContent=x.data.name
 tr.insertCell().textContent=when(x)
 tr.insertCell().append(btn('ดูคลิป',()=>open(x)))
 continue
 }
 const card=el('article'),art=el('div'),info=el('div'),actions=el('div')
 art.className='art';info.className='info';actions.className='actions'
 if(x.parts?.cover){
 const img=el('img');img.alt=name(x);img.item=x;art.append(img)
 if(cache.has(x.job))img.src=cache.get(x.job);else observer.observe(img)
 }else art.append(el('span',x.stage||'กำลังผลิต'))
 const status=el('b',tabs[x.state]);status.className=x.state;art.append(status)
 const title=el('h3',name(x));title.title=x.data.name
 info.append(title,el('small',[x.version?'v'+x.version:'',when(x)].filter(Boolean).join(' · ')))
 if(x.parts?.clip){art.onclick=()=>open(x);actions.append(btn('▶ ดูคลิป',art.onclick))}
 if(canReview&&x.state==='pending')actions.append(btn('แก้ไข',()=>open(x,true)),btn('ผ่าน',()=>decide(x),'yes'))
 if(x.verdict?.note)info.append(el('p',x.verdict.note))
 info.append(actions);card.append(art,info);grid.append(card)
 }
}
async function reload(){
 if(loading)return
 loading=true
 try{
 const reviews=await mobileRPC('queue')
 const jobs=await teamRPC('list',{},undefined,'production')
 const products=await teamRPC('list')
 const map=new Map(products.map(p=>[p.id,p]))
 all=reviews.filter(x=>x.state==='approved'||(['pending','revise'].includes(x.state)&&(!map.has(x.data.id)||+map.get(x.data.id).version===x.version)))
 for(const j of jobs){
 if(j.state==='review'||all.some(x=>x.data.id===j.product&&x.state==='revise'))continue
 const data=map.get(j.product);if(!data)continue
 all.push({data,job:j.id,version:j.seq,state:'running',stage:/check|failed/.test(j.state)?'ต้องตรวจในตาราง':j.state==='meta_ready'?'รอ Meta AI':j.state==='waiting'?'รอข้อมูลสินค้า':j.state==='voicing'?'กำลังพากย์':'กำลังผลิตคลิป'})
 }
 draw()
 }catch{$('notice').textContent='โหลดคิวไม่สำเร็จ กำลังลองใหม่';stamp=''}
 finally{loading=false}
}
$('close').onclick=()=>view.close()
view.onclose=()=>{token++;const v=view.querySelector('video');if(v){v.pause();URL.revokeObjectURL(v.src)}$('player').replaceChildren()}
async function open(x,editing=false){
 const id=++token
 $('title').textContent=name(x);$('message').textContent='กำลังโหลดคลิป…'
 const controls=$('controls');controls.replaceChildren()
 view.showModal()
 if(canReview&&x.state==='pending'){
 const box=el('div'),note=el('textarea'),part=el('select')
 note.placeholder='ระบุจุดที่ต้องแก้';note.maxLength=1500
 for(const [k,t] of Object.entries({clip:'คลิป',cover:'หน้าปก',voice:'เสียงพากย์',all:'ทั้งหมด'}))part.add(new Option(t,k))
 box.append(part,note,btn('ส่งแก้',()=>decide(x,part.value,note.value.trim())))
 box.hidden=!editing
 const bar=el('div');bar.className='actions'
 bar.append(btn('แก้ไข',()=>{box.hidden=false;note.focus()}),btn('ผ่าน',()=>decide(x),'yes'))
 controls.append(bar,box)
 }
 try{
 const blob=await readMedia(x.job,'clip',x.parts.clip)
 if(id!==token||!view.open)return
 const v=el('video');v.controls=true;v.playsInline=true;v.src=URL.createObjectURL(blob);$('player').replaceChildren(v);$('message').textContent=''
 if(!editing)v.play().catch(()=>{})
 }catch{if(id===token)$('message').textContent='โหลดคลิปไม่สำเร็จ กรุณาเปิดใหม่'}
}
async function decide(x,part='',note=''){
 if(busy)return
 if(part&&!note){$('message').textContent='กรุณาระบุจุดที่ต้องแก้';return}
 const target=view.open?$('message'):$('notice')
 busy=true;target.textContent='กำลังบันทึก…'
 try{
 const data={job:x.job,version:x.version,note}
 for(const k of ['clip','cover','voice'])data[k]=part==='all'||part===k?'no':'yes'
 await mobileRPC('decide',data)
 if(view.open)view.close()
 all=all.filter(i=>i.job!==x.job);draw(true)
 $('notice').textContent=part?'ส่งแก้แล้ว':'บันทึก '+name(x)+' เข้าตารางแล้ว'
 await reload()
 }catch{target.textContent='บันทึกไม่สำเร็จ กรุณาตรวจเวอร์ชันล่าสุด'}finally{busy=false}
}
reload();setInterval(()=>{if(!document.hidden&&!view.open&&!busy)reload()},12000)
})()
