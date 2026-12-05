import {squareImage} from './square-images.mjs';
export class PublishError extends Error { constructor(status,message){super(message);this.status=status;} }
const fail=message=>{throw new PublishError(400,message);};
const siteStrings='name tagline status statusNote heroHeading heroText aboutHeading aboutText aboutNote hours pickup cutoff refunds allergens footerNote domain basePath currency timezone email phone instagram facebook squareUrl serviceArea socialImage socialImageAlt orderOpens orderCloses'.split(' ');
const itemStrings='id name description category allergens image imageAlt imageShape squareUrl notes storage orderOpens orderCloses'.split(' ');
const itemBools='available soldOut featured seasonal'.split(' ');
const wording='heroPhrase heroButton heroImage heroImageAlt standHeading preorderHeading preorderIntro preorderPageHeading menuPageHeading findKicker findHeading aboutImage aboutImageAlt faqHeading faqIntro contactHeading contactIntro contactNote privacyHeading privacyText privacyDate heroLine quoteText aboutCaption'.split(' ');
const eventStrings='id name address start end mapUrl description status menuNote'.split(' ');
function shape(obj,strings,bools=[],numbers=[],arrays=[]){
 if(!obj||typeof obj!=='object'||Array.isArray(obj))fail('Invalid content entry.');
 const keys=[...strings,...bools,...numbers,...arrays];
 if(Object.keys(obj).length!==keys.length||Object.keys(obj).some(k=>!keys.includes(k)))fail('Unknown or missing content fields.');
 for(const k of strings)if(typeof obj[k]!=='string'||obj[k].length>12000)fail(`${k} must be text of at most 12,000 characters.`);
 for(const k of bools)if(typeof obj[k]!=='boolean')fail(`${k} must be true or false.`);
 for(const k of numbers)if(typeof obj[k]!=='number'||!Number.isFinite(obj[k]))fail(`${k} must be a number.`);
 for(const k of arrays)if(!Array.isArray(obj[k])||obj[k].length>30||obj[k].some(v=>typeof v!=='string'||v.length>100))fail(`${k} must be a short list of text.`);
}
function url(value,square=false){
 if(!value)return;
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||/[\s<>"\\]/.test(value))throw Error();if(square&&!['square.link','squareup.com','checkout.square.site'].includes(u.hostname)&&!u.hostname.endsWith('.square.site'))throw Error();}
 catch{fail('Use a valid HTTPS link'+(square?' hosted by Square.':'.'));}
}
function date(value){if(!value)return null;if(!/T.*(?:Z|[+-]\d\d:\d\d)$/.test(value)||!Number.isFinite(Date.parse(value)))fail('Dates need a valid time-zone offset.');return Date.parse(value);}
function window(obj){const start=date(obj.orderOpens),end=date(obj.orderCloses);if(start!==null&&end!==null&&start>=end)fail('Ordering must close after it opens.');}
export function validateContent(data,files){
 if(!data||typeof data!=='object'||!['events,menu,site','events,menu,preorders,site'].includes(Object.keys(data).sort().join(',')))fail('Content must contain site, menu and events only.');
 const {site,menu,events}=data;const preorders=data.preorders??[];
 if(!Array.isArray(preorders)||preorders.length>200)fail('Keep pre-orders below 200 entries.');
 const {showStandMenu,showPreorderMenu,pickupDates,pickupAddress,showBanner,bannerText,faq,...rest}=site;
 const siteCore={},extra={};for(const [k,v] of Object.entries(rest))(wording.includes(k)?extra:siteCore)[k]=v;
 for(const [k,v] of Object.entries(extra))if(typeof v!=='string'||v.length>(k==='privacyText'?20000:4000))fail(`${k} must be text of at most ${k==='privacyText'?'20,000':'4,000'} characters.`);
 if(faq!==undefined){if(!Array.isArray(faq)||faq.length>30)fail('Keep the FAQ under 30 questions.');for(const q of faq){shape(q,['id','question','answer']);if(!q.question.trim()||q.question.length>300||q.answer.length>4000)fail('Each FAQ entry needs a question (under 300 characters) and an answer.');}}
 if(showBanner!==undefined&&typeof showBanner!=='boolean')fail('Show banner must be true or false.');
 if(bannerText!==undefined&&(typeof bannerText!=='string'||bannerText.length>600))fail('Keep the banner message under 600 characters.');
 if(pickupAddress!==undefined&&(typeof pickupAddress!=='string'||pickupAddress.length>200))fail('Keep the pickup address under 200 characters.');
 if(pickupDates!==undefined){
  if(!Array.isArray(pickupDates)||pickupDates.length>60)fail('Keep pickup dates below 60 entries.');
  const seen=new Set();
  for(const p of pickupDates){const {location,...core}=p;shape(core,['id','pickupAt','closesAt','window']);if(location!==undefined&&(typeof location!=='string'||location.length>200))fail('Keep the pickup location under 200 characters.');if(!/^[a-z0-9-]{1,64}$/.test(p.id)||seen.has(p.id))fail('Each pickup date needs a unique ID.');seen.add(p.id);
   const at=date(p.pickupAt),closes=date(p.closesAt);if(at===null||closes===null)fail('Each pickup date needs a pickup time and an orders-close time.');
   if(closes>at)fail('Orders must close before the pickup time.');if(p.window.length>60)fail('Keep the pickup time window short (60 characters).');}
 }
 if(showStandMenu!==undefined&&typeof showStandMenu!=='boolean')fail('Show stand menu must be true or false.');
 if(showPreorderMenu!==undefined&&typeof showPreorderMenu!=='boolean')fail('Show pre-order menu must be true or false.');
 shape(siteCore,siteStrings,['demo','orderingEnabled']);
 if(!Array.isArray(menu)||menu.length>200||!Array.isArray(events)||events.length>200)fail('Keep menu and events below 200 entries each.');
 if(!['coming_soon','open_today','preorders_open','preorders_closed','sold_out','closed','next_popup'].includes(site.status))fail('Invalid business status.');
 if(!['USD','CAD','GBP','AUD','EUR'].includes(site.currency))fail('Invalid currency.');
 try{new Intl.DateTimeFormat('en',{timeZone:site.timezone});}catch{fail('Invalid time zone.');}
 if(site.basePath!=='')fail('Hosted publishing requires an empty website subfolder.');
 url(site.domain);if(site.domain){const u=new URL(site.domain);if(!['','/'].includes(u.pathname)||u.search||u.hash)fail('Domain must be an HTTPS origin.');}
 if(site.email&&!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(site.email))fail('Invalid contact email.');
 for(const k of ['instagram','facebook','squareUrl'])url(site[k],k==='squareUrl');
 const asset=path=>{if(squareImage(path))return;if(path&&(!/^assets\/[A-Za-z0-9_./-]+\.(svg|jpg|jpeg|png|webp)$/i.test(path)||path.includes('..')||!files.has(path)))fail('Choose an existing uploaded image.');};
 asset(site.socialImage);for(const k of ['heroImage','aboutImage']){asset(extra[k]);if(extra[k]&&!String(extra[k+'Alt']||'').trim())fail('Describe the photo you chose for the homepage.');}if(site.socialImage&&!site.socialImageAlt.trim())fail('Describe the sharing image.');window(site);
 let ids=new Set();
 for(const i of [...menu,...preorders]){const {photos,squareVariationId,...core}=i;if(squareVariationId!==undefined&&(typeof squareVariationId!=='string'||! /^[A-Za-z0-9_-]{1,128}$/.test(squareVariationId)))fail('Invalid Square variation.');shape(core,itemStrings,itemBools,['price','position'],['dietary']);if(photos!==undefined){if(!Array.isArray(photos)||photos.length>7)fail('Use at most seven additional photos.');for(const photo of photos){shape(photo,['image','alt']);if(!photo.image||!photo.alt.trim())fail('Describe each additional photo.');asset(photo.image);}}if(!/^[a-z0-9-]+$/.test(i.id)||ids.has(i.id)||!i.name.trim()||!i.category.trim())fail('Each item needs a unique ID, name and category.');ids.add(i.id);
 if(i.price<0||i.price>100000||!Number.isInteger(i.position))fail('Invalid price or position.');
 if(!['square','portrait','landscape'].includes(i.imageShape))fail('Invalid image shape.');asset(i.image);if(i.image&&!i.imageAlt.trim())fail('Describe each product photo.');url(i.squareUrl,true);window(i);}
 ids=new Set();for(const v of events){shape(v,eventStrings);if(!/^[a-z0-9-]+$/.test(v.id)||ids.has(v.id)||!v.name.trim())fail('Each stop needs a unique ID and name.');ids.add(v.id);const start=date(v.start),end=date(v.end);if(start===null||end===null||start>=end)fail('A stop needs a start and later end time.');if(!['confirmed','cancelled','tentative'].includes(v.status))fail('Invalid stop status.');url(v.mapUrl);}
 if(!site.demo&&!site.domain)fail('Not published: with demo mode off, fill in Launch settings → Production domain (for example https://whisk-dnh.pages.dev).');
 if(!site.demo&&site.orderingEnabled&&!site.email)fail('Not published: with ordering enabled, fill in Contact & social → Contact email.');
 if(!site.demo&&site.orderingEnabled&&!(site.squareUrl||menu.some(i=>i.squareUrl)||preorders.some(i=>i.squareVariationId)))fail('Not published: with ordering enabled, link at least one pre-order item to Square (Pre-orders → Sync both menus from Square).');
 return data;
}
export async function readLimited(request,max){
 if(Number(request.headers.get('content-length'))>max)throw new PublishError(413,'File or content is too large.');
 const reader=request.body?.getReader();if(!reader)return new Uint8Array();let size=0;const chunks=[];
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();throw new PublishError(413,'File or content is too large.');}chunks.push(value);}
 const result=new Uint8Array(size);let offset=0;for(const c of chunks){result.set(c,offset);offset+=c.length;}return result;
}
export async function digest(bytes){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(v=>v.toString(16).padStart(2,'0')).join('');}
export function imageExtension(bytes,type){
 const match=(values,offset=0)=>values.every((v,n)=>bytes[n+offset]===v);
 if(type==='image/jpeg'&&match([255,216,255]))return 'jpg';
 if(type==='image/png'&&match([137,80,78,71,13,10,26,10]))return 'png';
 if(type==='image/webp'&&match([82,73,70,70])&&match([87,69,66,80],8))return 'webp';
 fail('Upload a JPG, PNG or WebP photo with matching file contents. SVG uploads are not accepted.');
}
