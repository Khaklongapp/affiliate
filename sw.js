self.addEventListener('push',e=>{const job=e.data.json().job;e.waitUntil(self.registration.showNotification('GadgetVideo · คลิปพร้อมตรวจ',{body:'ตรวจคลิป รูปปก และเสียงพากย์',tag:job,data:job,icon:'/icon.png'}))})
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.openWindow('/mobile.html?job='+encodeURIComponent(e.notification.data)))})
