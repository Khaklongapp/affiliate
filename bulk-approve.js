// Freeze a specific list of reviews at selection time. The server checks the same versions under lock.
window.GVBulkApproval=function({refresh,lock,light=false}){
 const bar=document.createElement('section')
 bar.className='bulk-approve'+(light?' light':'')
 bar.hidden=true
 bar.setAttribute('aria-label','อนุมัติหลายคลิป')
 bar.innerHTML='<label><input type="checkbox" id="bulk-check"><span>อนุมัติทุกโพสต์</span><b></b></label><small id="bulk-tip"></small><button type="button" id="bulk-apply" hidden></button><div role="status"></div>'
 const box=bar.querySelector('input'),number=bar.querySelector('b'),tip=bar.querySelector('small'),button=bar.querySelector('button'),status=bar.querySelector('[role=status]')
 const top=document.getElementById('bulk-top')
 box.setAttribute('aria-describedby','bulk-tip')
 document.getElementById('tabs').after(bar)
 let shown=[],selected=[],pending=false,scope=null,visible=false
 const same=(a,b)=>a.job===b.job&&a.version===b.version&&a.changed===b.changed
 function paint(){
  bar.hidden=!canReview||!visible||(!shown.length&&!status.textContent&&!pending)
  box.parentElement.hidden=!shown.length
  box.checked=selected.length>0
  box.indeterminate=selected.length>0&&selected.length<shown.length
  box.disabled=pending
  number.textContent=shown.length+' คลิป'
  button.hidden=!selected.length&&!pending
  button.disabled=pending
  button.textContent=pending?'กำลังอนุมัติ…':'ยืนยันอนุมัติ '+selected.length+' คลิป'
  top.hidden=bar.hidden||(!shown.length&&!pending)
  top.disabled=pending
  top.textContent=pending?'กำลังอนุมัติ…':selected.length?'ยืนยันที่เลือก '+selected.length+' คลิป':'อนุมัติทุกโพสต์ · '+shown.length+' คลิป'
  tip.textContent=selected.length?(shown.length>selected.length?'ไม่รวมคลิปที่เข้ามาใหม่ · ':'')+'คลิปที่มีลิงก์จะเข้าคิวโพสต์อัตโนมัติ':''
 }
 function select(checked){
  if(!canReview||!visible||pending)return
  selected=checked?shown.slice():[]
  status.textContent=''
  paint()
 }
 box.onchange=()=>select(box.checked)
 top.onclick=()=>{
  if(!selected.length)select(true)
  return approve()
 }
 button.onclick=approve
 async function approve(){
  if(!canReview||!visible||pending||!selected.length)return
  const items=selected.slice()
  if(!confirm('ยืนยันอนุมัติ '+items.length+' คลิปที่เลือกไว้?\nคลิปที่มีลิงก์จะเข้าคิวโพสต์อัตโนมัติตามช่องทางที่มีลิงก์'))return
  pending=true
  lock(true)
  paint()
  let ok=false
  try{
   const res=await mobileRPC('approve_batch',{items})
   if(res?.count!==items.length)throw Error('missing confirmation')
   ok=true
   status.textContent='อนุมัติแล้ว '+res.count+' คลิป'
  }catch{
   status.textContent='ยังยืนยันผลไม่ได้ กำลังโหลดคิวล่าสุด โปรดตรวจรายการก่อนเลือกอีกครั้ง'
  }finally{
   selected=[]
   try{await refresh(ok?items:[])}finally{pending=false;lock(false);paint()}
  }
 }
 return {render(rows,active,filter=''){
  visible=active
  shown=active?rows.filter(x=>x.state==='pending').map(({job,version,changed})=>({job,version,changed})):[]
  if(!pending){
   if(!active||scope!==filter){selected=[];status.textContent=''}
   else if(selected.some(old=>!shown.some(x=>same(x,old)))){
    selected=[]
    status.textContent='คิวมีการเปลี่ยนแปลง กรุณาตรวจรายการแล้วเลือกอีกครั้ง'
   }
  }
  scope=filter
  paint()
 },get busy(){return pending}}
}
