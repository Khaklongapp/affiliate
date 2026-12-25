const byId = id => document.getElementById(id);
const ready = (media, url) => new Promise((resolve, reject) => {
  media.onloadeddata = resolve;
  media.onerror = () => reject(new Error('เปิดไฟล์ไม่ได้'));
  media.src = url;
});
const seek = (media, time) => new Promise(resolve => {
  if (Math.abs(media.currentTime - time) < .001) return resolve();
  media.addEventListener('seeked', resolve, {once:true});
  media.currentTime = time;
});
let production=Promise.resolve(),waiting=0;byId('merge').onsubmit = event => {
  event.preventDefault();
  const button = byId('render'), info = byId('render-info');
  const jobId = selected; const job=rows.find(x=>x.id===jobId); const revision=job.revision;
  const input=Object.fromEntries([...byId('merge').querySelectorAll('input')].map(e=>[e.id,{files:Array.from(e.files||[]),value:e.value}]))
  if(job.rendering){if(selected===jobId)info.textContent='งานนี้อยู่ในคิวแล้ว';return}
  job.rendering=true;waiting++;if(selected===jobId)info.textContent='เข้าคิวผลิตแล้ว · เปิดงานถัดไปได้'
  production=production.then(async()=>{
  const urls = [];
  const media = [];
  let audioContext, recorder, stream;
  el("info").textContent="กำลังผลิตแถว "+job.number+" · ในคิว "+waiting;
  try {
    if(canReview&&sessionStorage.station){
 const files=[input.clip1.files[0],input.clip2.files[0],input.voice.files[0]].filter(Boolean)
 const meta=files.map((f,i)=>({size:f.size,seconds:Number(input['seconds'+(i+1)]?.value),offset:Number(input['offset'+(i+1)]?.value)}))
 const r=await fetch('http://127.0.0.1:47831/render?data='+encodeURIComponent(JSON.stringify(meta)),{method:'POST',body:new Blob(files),headers:{Authorization:'Bearer '+sessionStorage.station,'X-Team':sessionStorage.gvsession}})
 if(!r.ok)throw Error('ตรวจช่วงเวลาและการเชื่อมเครื่องผลิต')
 const output=await r.blob()
 await commit(job,'render',output,revision,files[2],input.chosenCover.files[0])
 if(selected===jobId)info.textContent='FFmpeg รวมคลิปแล้ว'
 return
 }
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error('เบราว์เซอร์นี้เปิดตัวรวมคลิปไม่ได้ ลอง Chrome หรือ Edge บนคอม');
    audioContext = new AudioContext();
    await audioContext.resume();
    const destination = audioContext.createMediaStreamDestination();
    const silence=audioContext.createConstantSource(); silence.offset.value=0; silence.connect(destination); silence.start();
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 1280;
    const ctx = canvas.getContext('2d');
    const voiceFile = input.voice.files[0];
    function setup(tag, gain) {
      const element = document.createElement(tag);
      element.playsInline = true;
      const volume = audioContext.createGain();
      volume.gain.value = gain;
      audioContext.createMediaElementSource(element).connect(volume).connect(destination);
      media.push(element);
      return element;
    }
    function upload(file) {
      const url = URL.createObjectURL(file);
      urls.push(url);
      return url;
    }
    const parts = await Promise.all([1,2].map(async n => {
      const video = setup('video', voiceFile ? 0.15 : 1);
      const file = input['clip'+n].files[0]; if(!file) throw new Error('กรุณาแนบคลิปจริงทั้งสองไฟล์สำหรับสินค้านี้');
      await ready(video, upload(file));
      const seconds = Number(input['seconds'+n].value);
      const offset = Number(input['offset'+n].value);
      if (!Number.isFinite(video.duration) || offset + seconds > video.duration + .04) throw new Error('ช่วงที่เลือกยาวเกินคลิป '+n);
      await seek(video, offset);
      return {video,seconds,offset};
    }));
    const voice = voiceFile ? setup('audio', 1) : null;
    if (voice) await ready(voice, upload(voiceFile));
    function paint(video) {
      const scale = Math.min(canvas.width/video.videoWidth, canvas.height/video.videoHeight);
      const w=video.videoWidth*scale, h=video.videoHeight*scale;
      ctx.fillStyle='#10121a';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(video,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
    }
    paint(parts[0].video);
    stream = canvas.captureStream(30);
    stream.addTrack(destination.stream.getAudioTracks()[0]);
    const mime = ['video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
    recorder = new MediaRecorder(stream, mime ? {mimeType:mime,videoBitsPerSecond:3500000} : undefined);
    const chunks = [];
    recorder.ondataavailable = e => {if(e.data.size) chunks.push(e.data)};
    const result = new Promise((resolve,reject) => {
      recorder.onstop = () => resolve(new Blob(chunks,{type:recorder.mimeType}));
      recorder.onerror = reject;
    });
    if(selected===jobId)info.textContent='กำลังรวมคลิป กรุณาเปิดหน้านี้ไว้';
    recorder.start(); paint(parts[0].video);
    if (voice) await voice.play();
    for (const {video,seconds,offset} of parts) {
      await video.play();
      await new Promise(resolve => {
        function frame() {
          paint(video);
          if (video.ended || video.currentTime >= offset+seconds) {video.pause();resolve()}
          else requestAnimationFrame(frame);
        }
        frame();
      });
    }
    recorder.stop();
    const blob = await result;
    if(blob.size<1500)throw Error('ไฟล์ไม่มีภาพ กรุณาเชื่อมเครื่องผลิตแล้วลองใหม่');
    if (!blob.size) throw new Error('ไฟล์ที่สร้างว่าง');
    await commit(job,'upload',blob,revision,voiceFile,input.chosenCover.files[0]);
if(selected===jobId)info.textContent='รวมคลิปแล้วและเพิ่มเวอร์ชันใหม่ในคิวตรวจ';
  } catch(error) {
    job.sendState='รวมคลิปไม่สำเร็จ · '+error.message;save(job);if(selected===jobId)info.textContent='รวมคลิปไม่สำเร็จ · '+(error.message||'ตรวจไฟล์แล้วลองอีกครั้ง');
  } finally {
    if(recorder?.state==='recording')recorder.stop();
    media.forEach(element=>element.pause());
    stream?.getTracks().forEach(track=>track.stop());
    urls.forEach(url=>URL.revokeObjectURL(url));
    if(audioContext)await audioContext.close();
    job.rendering=false;waiting--;el('info').textContent='เหลือในคิวผลิต '+waiting;
  }
  }).catch(()=>{job.rendering=false});
};
