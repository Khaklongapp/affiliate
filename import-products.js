el('excelBtn').onclick=()=>el('excel').click()
el('excel').onchange=async function(){
 const file=this.files[0],msg=el('productionInfo')
 this.value=''
 if(!file)return
 if(!/\.xlsx?$/i.test(file.name)||file.size>8000000){msg.textContent='เลือก Excel .xlsx หรือ .xls ขนาดไม่เกิน 8 MB';return}
 el('excelBtn').disabled=true
 msg.textContent='กำลังอ่าน Excel ในเครื่อง…'
 try{
 if(!window.XLSX)await new Promise((ok,fail)=>{
 const s=document.createElement('script');s.src='xlsx.full.min.js';s.onload=ok;s.onerror=fail;document.head.append(s)
 })
 const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellHTML:false,cellFormula:false})
 const seen=new Set(rows.filter(r=>!cancelledProduct(r.id)).map(productLink)),links=[]
 let duplicates=0,ignored=0
 for(const sheet of wb.SheetNames){
 const ws=wb.Sheets[sheet]
 for(const [addr,cell] of Object.entries(ws)){
 if(addr.startsWith('!'))continue
 const url=String(cell.l?.Target||cell.v||'').trim()
 if(!productChannel(url)){if(url)ignored++;continue}
 if(seen.has(url)){duplicates++;continue}
 seen.add(url);links.push(url)
 }}
 if(links.length>500){msg.textContent='นำเข้าได้ครั้งละ 500 ลิงก์ กรุณาแบ่งไฟล์';return}
 const report='ลิงก์ใหม่ '+links.length+' · ซ้ำ '+duplicates+' · ข้ามเซลล์อื่น '+ignored
 msg.textContent=report
 if(!links.length||resettingProducts||!confirm(report+'\nเพิ่มลงแถวว่างโดยยังไม่เริ่มผลิต?'))return
 const blank=rows.filter(r=>!productLink(r)&&!r.status&&!r.image&&!r.clip&&!states.has(r.id)&&!fields.some(k=>r[k])&&!r.coverName&&!r.coverFeature&&!r.coverPlace)
 if(blank.length<links.length){const n=rows.length;add(links.length-blank.length);blank.push(...rows.slice(n))}
 links.forEach((url,i)=>{update(blank[i],'link',url);save(blank[i])})
 render();msg.textContent=report+' · ตรวจตารางแล้วกดผลิตหลายแถว'
 }catch{msg.textContent='อ่านไฟล์ไม่ได้ กรุณาตรวจไฟล์ Excel และลองใหม่'}
 finally{el('excelBtn').disabled=false}
}
