;(()=>{
 const clipStyles=Object.freeze({auto:'อัตโนมัติ',demo:'สาธิตการใช้',lifestyle:'ไลฟ์สไตล์',problem:'ปัญหาและทางออก',cinematic:'ภาพยนตร์',comedy:'ตลก',drama:'ดราม่า'})
 const voiceStyles=Object.freeze({auto:'อัตโนมัติ',friendly:'เป็นกันเอง',energetic:'สดใส มีพลัง',funny:'ตลก',drama:'ดราม่า',angry:'โกรธ',calm:'นุ่มนวล',expert:'ผู้เชี่ยวชาญ'})
 const speakers=Object.freeze({dream:'Dream',jubpy:'จุ๊บปี้',khunkung:'คุณคุง',mesa:'เมษา'})
 // Random is a preference for new rows, never a stored production or revision code.
 const options={clipStyle:clipStyles,voiceStyle:voiceStyles,speaker:speakers}
 const defaults=Object.freeze(Object.fromEntries(Object.entries(options).map(([key,list])=>
  [key,Object.freeze({...list,random:'สุ่ม'})])))
 function resolve(selection){
  const result={}
  for(const [key,list] of Object.entries(options)){
   const value=selection[key]
   if(value==='random'){
    const choices=Object.keys(list).filter(code=>code!=='auto')
    result[key]=choices[Math.floor(Math.random()*choices.length)]
   }else if(Object.hasOwn(list,value))result[key]=value
   else throw Error('กรุณาตรวจแนวคลิป แนวการพากย์ และเสียงพากย์อีกครั้ง')
  }
  return result
 }
 window.GVStyles=Object.freeze({clipStyles,voiceStyles,speakers,defaults,resolve})
})()
