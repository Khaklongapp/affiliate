function productChannel(raw){
 const s=String(raw||'').trim()
 if(s.length>4096||/[\s\\]/.test(s))return ''
 if(/^https:\/\/(?:s\.shopee\.co\.th\/[a-zA-Z0-9]+|shopee\.co\.th\/(?:(?:product|opaanlp)\/\d+\/\d+|[^?#]+-i\.\d+\.\d+))\/?(?:[?#].*)?$/.test(s))return 'shopee'
 if(/^https:\/\/(?:(?:shop|vt|www)\.)?tiktok\.com\/(?:[A-Za-z0-9_-]+\/?|[^?#]*(?:\/|^)(?:product|pdp|t|view\/product)\/[^?#]+|(?:product|pdp|t|view\/product)\/[^?#]+)(?:[?#].*)?$/.test(s))return 'tiktok'
 return ''
}
function productLink(r){return r.link||r.tiktok||r.shopee||''}
