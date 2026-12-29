;(()=>{
 // "check" is a pre-submit stop. A retry gets the new caption only after a new claim.
 const stages=new Set(['queued','local','android','preparing','daily_wait','link_retry','check'])
 const labels={tiktok:'TikTok',shopee:'Shopee'}
 function eligible(x,k){
  if(!x.data[k]||x.post_urls?.[k]||(x.data.targetPlatform&&x.data.targetPlatform!==k))return false
  const state=x.delivery?.[k]
  return state==null||stages.has(state)
 }
 function signature(x){
  return JSON.stringify([x.state,x.old,x.data,x.delivery,x.post_urls])
 }
 window.gvCaptionPreview=x=>{
  if(!x||!['pending','approved'].includes(x.state)||x.old||typeof window.gvCaption!=='function')return null
  const channels=Object.keys(labels).filter(k=>eligible(x,k))
  if(!channels.length)return null
  const details=document.createElement('details'),summary=document.createElement('summary')
  details.className='caption-preview'
  details.dataset.job=x.job
  const previous=signature(x)
  details.refreshCaption=next=>{
   if(next&&previous===signature(next))return
   const replacement=window.gvCaptionPreview(next)
   if(!replacement){details.remove();return}
   replacement.open=details.open
   details.replaceWith(replacement)
  }
  summary.textContent='ดูแคปชัน'
  details.append(summary)
  details.ontoggle=()=>{
   if(!details.open||details.childElementCount!==1)return
   for(const channel of channels){
    const block=document.createElement('div'),title=document.createElement('b'),text=document.createElement('div')
    title.textContent=labels[channel]+(x.delivery?.[channel]==='check'?' · หากลองใหม่':'')
    try{
     const caption=window.gvCaption(x.data,channel)
     const lines=caption.split('\n')
     if(lines.length!==3||lines.some(s=>!s.trim()))throw Error('caption')
     text.textContent=caption
    }catch{text.textContent='ยังแสดงแคปชันไม่ได้'}
    block.append(title,text)
    details.append(block)
   }
  }
  return details
 }
})()
