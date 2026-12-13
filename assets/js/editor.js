'use strict';
let data, current = 'site', local = false, hosted = false, dirty = false, revision = '', removeAction;
let drafts = false, draftVersion = 0, saving = null, saveTimer = 0, retryDelay = 0, draftStopped = false, squarePending = false, liveSquare = false;
const pendingPhotos = new Set();
const fields = document.getElementById('editor-fields');
const message = document.getElementById('editor-message');
const form = document.getElementById('content-form');
let uploading = 0;
const photoPreviews=new Map();
function photoSource(path){return photoPreviews.get(path)||(path.startsWith('https://')?path:pendingPhotos.has(path)?'/api/photo/'+path.split('/').pop():'../'+path);}
function rememberPhoto(path,file){
 const previous=photoPreviews.get(path);if(previous)URL.revokeObjectURL(previous);
 photoPreviews.set(path,URL.createObjectURL(file));
}
function missingPhotoDescription(){
 for(const [key,section] of [['heroImage','hero'],['aboutImage','about']])if(data.site[key]&&!(data.site[key+'Alt']||'').trim())return {section,id:'site-'+key+'Alt',name:'the '+sectionOf(section).title.toLowerCase()+' photo'};
 for(const collection of ['menu','preorders']){
  for(const item of data[collection]||[]){
   if(item.image&&!item.imageAlt.trim())return {section:collection,item,id:item.id+'-imageAlt',name:'“'+item.name+'”'};
   const index=(item.photos||[]).findIndex(photo=>!photo.alt.trim());
   if(index>=0)return {section:collection,item,id:item.id+'-extra-'+index,name:'“'+item.name+'”'};
  }
 }
 return null;
}
function uploadBusy(delta){uploading+=delta;document.getElementById('save').disabled=uploading>0;}
async function responseData(res){
 if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Your sign-in may have expired. Download your draft before reloading, then sign in again through Cloudflare Access.');
 return res.json();
}
const standard={heroPhrase:'Something sweet.\nSomething delicious.',heroLine:'Small-batch bakery on wheels · Chelmsford, MA',heroButton:'Treat yourself',heroImage:'assets/splashscreen/airstream3.WebP',heroImageAlt:'Cindy’s silver bakery trailer.',standHeading:'At the stand today.',preorderHeading:'Pre-order from Whisk.',preorderIntro:'Whole bakes, planned ahead.',preorderPageHeading:'Pre-order menu.',menuPageHeading:'The menu.',findKicker:'Next stop',findHeading:'Find Whisk.',aboutImage:'assets/splashscreen/about.webp',aboutImageAlt:'Cindy serving visitors from the open window of the silver Whisk bakery trailer',faqHeading:'Good to know.',faqIntro:'Ordering, pickup, and ingredients.',contactHeading:'Say hello.',contactIntro:'For questions about the menu, pickup, or an existing order.',contactNote:'For an existing order, include your order number and pickup date. Please don’t send card details.',privacyHeading:'Privacy Policy'};
const standardFaq=[{id:'order-went-through',question:'How do I know my order went through?',answer:'Look for Square’s confirmation and receipt. If checkout fails or you’re unsure whether you paid, check for a receipt and contact Cindy before trying again. A visit to this website is not proof of payment.'},{id:'storing',question:'How should I store my baked goods?',answer:'Look for storage notes in each menu item’s details, or ask Cindy when you collect your order.'},{id:'cookies',question:'Does this website use tracking cookies?',answer:'We haven’t added advertising trackers, analytics, or tracking cookies. The hosting provider may keep standard security logs. Square and social platforms have their own privacy policies when you visit their websites.'}];
const bold='Put **double asterisks** around words to make them bold. Leave a blank line between paragraphs.';
const sections=[
 {id:'banner',group:'Homepage',title:'Banner',where:'A strip across the very top of the homepage. Use it for news, closures, or what’s coming up next.',link:'',fields:[['showBanner','Show the banner','checkbox'],['bannerText','Banner message','textarea','For example “Christmas pre-orders open December 1.” '+bold]]},
 {id:'hero',group:'Homepage',title:'Top of the homepage',where:'The big photo, the blue Whisk panel over it, and the small tag in the corner.',link:'',fields:[['heroImage','Main photo','photo','Wide photos work best. On phones the sides are trimmed, so keep the trailer near the middle.'],['heroPhrase','Words under the logo','textarea','Each line shows on its own line.'],['heroLine','What and where','text','A short line under the words, in small capitals. Say what Whisk is and where.'],['heroButton','Button','text','The button takes people to the pre-order menu.'],['heroHeading','Corner tag','textarea','The small box over the right side of the photo. Each line shows on its own line.']]},
 {id:'homeMenus',group:'Homepage',title:'Menu previews',where:'The menu sections on the homepage. The first four items show, with a “More” tile for the rest.',link:'#preorders',fields:[['showPreorderMenu','Show the pre-order menu','checkbox','Turns pre-orders on or off everywhere: homepage, navigation, item pages and cart.'],['preorderHeading','Pre-order heading','text'],['preorderIntro','Pre-order line under the heading','text','Also shown at the top of the pre-order page.'],['showStandMenu','Show the stand menu','checkbox','Turns the stand menu on or off everywhere.'],['standHeading','Stand menu heading','text']]},
 {id:'find',group:'Homepage',title:'Find Whisk',where:'Where to find the trailer: your message, hours, the pickup address, and upcoming stops.',link:'#find-whisk',note:'Stops come from Ordering → Upcoming stops. The pickup address comes from Ordering → Ordering & pickup.',fields:[['findKicker','Small label above the heading','text'],['findHeading','Heading','text'],['statusNote','Message','textarea','For example where the trailer will be next, or when it’s back. '+bold],['hours','Opening hours','textarea','Hidden while it still starts with “Opening hours will be announced”.'],['serviceArea','Town or service area (optional)','text']]},
 {id:'about',group:'Homepage',title:'About Cindy',where:'Cindy’s story and photo, and the quote on the patterned band below it.',link:'#about',fields:[['aboutImage','Photo','photo','Shown beside the story. Visitors can click it to see it larger.'],['aboutCaption','Caption under the photo','text','Optional. A short line in italics under the photo.'],['aboutHeading','Heading','text'],['aboutText','Story','textarea',bold],['aboutNote','Extra paragraph (optional)','textarea'],['quoteText','Quote on the patterned band','textarea','The first line shows large; any lines after it show smaller, in capitals. Empty the box to hide the band.']]},
 {id:'preorders',group:'Menus',title:'Pre-order items',collection:true,where:'Whole bakes customers order ahead and pay for on Square. Customers pick from the dates under Ordering → Pickup dates.',link:'preorder/',fields:[['preorderPageHeading','Page heading','text']]},
 {id:'menu',group:'Menus',title:'Stand menu items',collection:true,where:'Treats sold at the trailer. They show on the website while the stand menu is turned on under Homepage → Menu previews.',link:'menu/',fields:[['menuPageHeading','Page heading','text']]},
 {id:'ordering',group:'Ordering',title:'Ordering & pickup',where:'When pre-orders open and close, where pickup happens, and the notice customers read before ordering.',link:'preorder/',fields:[['orderingEnabled','Take orders','checkbox','Untick to pause checkout. The menu stays visible.'],['orderOpens','Orders open (optional)','datetime'],['orderCloses','Orders close (optional)','datetime'],['pickupAddress','Pickup address','text','Street and town, e.g. 10 Sierra Drive, Chelmsford, MA. Shown on the homepage, cart, item pages, order confirmation and Square receipt. A pickup date’s own location replaces it.'],['cutoff','Pre-order notice','textarea','Shown on the homepage, pre-order page, item pages, cart and FAQ. '+bold],['pickup','Pickup instructions','textarea','Shown in the FAQ under “Where and when do I pick up?”'],['squareUrl','Square shop link (optional)','url']]},
 {id:'pickupDates',group:'Ordering',title:'Pickup dates',where:'The dates customers choose from at checkout. Each date disappears from the cart once its orders close.',link:'cart/',custom:()=>pickupSection()},
 {id:'events',group:'Ordering',title:'Upcoming stops',collection:true,where:'Where the trailer will be. Stops show in Find Whisk on the homepage until they end.',link:'#find-whisk'},
 {id:'faq',group:'Pages',title:'FAQ page',where:'The “Good to know” page, linked as FAQ in the navigation.',link:'faq/',fields:[['faqHeading','Heading','text'],['faqIntro','Line under the heading','text'],['refunds','Answer: Can I cancel or change an order?','textarea'],['allergens','Answer: What if I have a food allergy?','textarea','Also shown under both menus as the Allergen notice. '+bold]],custom:()=>faqSection()},
 {id:'contact',group:'Pages',title:'Contact & social',where:'The contact page, the social icons in the navigation, and the line in the footer.',link:'contact/',fields:[['contactHeading','Heading','text'],['contactIntro','Line under the heading','text'],['email','Email','email'],['phone','Phone','text'],['contactNote','Note under your contact details','textarea'],['instagram','Instagram link','url'],['facebook','Facebook link','url'],['footerNote','Footer line','text','Shown under the logo at the bottom of every page. Leave empty to hide it.']]},
 {id:'privacy',group:'Pages',title:'Privacy policy',where:'The privacy policy page, linked as “Privacy” at the bottom of every page.',link:'privacy/',fields:[['privacyHeading','Heading','text'],['privacyDate','Effective date','text','For example November 20, 2026. Change it whenever you update the policy.'],['privacyText','Policy','textarea','Leave a blank line between paragraphs. Start a line with ## and a space to make it a heading. Start lines with - and a space for a bulleted list. Email addresses become links on their own. Empty the box to take the page and its link off the website.']]},
 {id:'launch',group:'Settings',title:'Launch settings',where:'Technical settings for the whole website. Ask Nate before changing these.',fields:[['name','Bakery name','text','Used by search engines.'],['demo','Sample / demo mode (blocks all payments)','checkbox'],['domain','Production domain','url','For example https://www.whiskbakedbycindy.com'],['basePath','Website subfolder','text','Leave blank.'],['currency','Currency','select',{USD:'US dollars',CAD:'Canadian dollars',GBP:'British pounds',AUD:'Australian dollars',EUR:'Euros'}],['timezone','Business time zone','text','For example America/New_York.'],['socialImage','Sharing image path','text','The picture shown when someone shares the website. 1200 × 630 works best.'],['socialImageAlt','Describe the sharing image','text']],custom:()=>backupSection()}
];
const sectionOf=id=>sections.find(s=>s.id===id)||sections[0];
const menuFields = [['name','Item name','text'],['category','Category','select',{Pastries:'Pastries',Cookies:'Cookies',Cakes:'Cakes',Pies:'Pies'}],['price','Price','number'],['description','Description','textarea'],['image','Photo','photo'],['soldOut','Sold out','checkbox'],['featured','Feature on the homepage','checkbox'],['seasonal','Seasonal item','checkbox'],['dietary','Dietary tags, separated by commas','tags'],['allergens','Ingredients & allergens','textarea'],['notes','Extra notes / limited quantity message','textarea'],['storage','Storage or reheating advice','textarea'],['squareUrl','This item’s Square link','url'],['orderOpens','Orders open (optional)','datetime'],['orderCloses','Orders close (optional)','datetime']];
const eventFields = [['name','Location / venue name','text'],['status','Status','select',{confirmed:'Confirmed',tentative:'Tentative',cancelled:'Cancelled'}],['start','Starts','datetime'],['end','Ends','datetime'],['address','Street address or venue details','text'],['mapUrl','Directions link','url'],['description','A note about this stop','textarea'],['menuNote','Special menu note','textarea']];
function say(text,error=false){message.textContent=text;message.className=error?'error':'';}
function el(tag, text, cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
const siteClosePassed=()=>{const t=Date.parse(data?.site?.orderCloses||'');return Number.isFinite(t)&&t<=Date.now();};
const siteCloseWarning='This close date has passed, so every pre-order item shows as closed, even items with their own later dates. Clear it, or set a new date.';
function markDirty(){dirty=true;if(drafts){scheduleSave();return;}say(hosted?'Unsaved changes. Publish when you’re ready.':'Unsaved changes. Save & preview when you’re ready.');}
const clock=at=>new Date(at).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
function draftSaved(at){say('Draft saved at '+clock(at)+'. Not on the website yet: click Publish website when you’re ready.');}
function scheduleSave(delay=1200){if(draftStopped)return;clearTimeout(saveTimer);if(!saving)say('Saving your draft…');saveTimer=setTimeout(()=>saveDraft().catch(()=>{}),delay);}
async function saveDraft(){
 clearTimeout(saveTimer);
 while(saving)await saving.catch(()=>{});
 if(!dirty||draftStopped)return;
 saving=(async()=>{
  dirty=false;
  try{
   const res=await fetch('/api/draft',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data,version:draftVersion,revision})});
   const result=await responseData(res);if(!res.ok)throw Object.assign(Error(result.error||'Your draft could not be saved.'),{status:res.status});
   draftVersion=result.version;retryDelay=0;document.getElementById('discard').hidden=false;if(!dirty)draftSaved(result.updatedAt);
  }catch(error){
   dirty=true;
   if(error.status===409||error.status===400||error.status===413){draftStopped=true;say('Not saved: '+error.message,true);throw error;}
   retryDelay=Math.min((retryDelay||2500)*2,60000);
   say('Not saved yet: '+error.message+' Retrying in '+Math.round(retryDelay/1000)+' seconds. Keep this tab open.',true);
   saveTimer=setTimeout(()=>saveDraft().catch(()=>{}),retryDelay);throw error;
  }
 })();
 try{await saving;}finally{saving=null;}
}
function localDate(value){
 if(!value)return '';
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:data.site.timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value));
 const p=Object.fromEntries(parts.map(v=>[v.type,v.value]));return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
function zonedDate(value){
 if(!value)return '';
 const wall=Date.parse(value+'Z');
 const offsets=new Set([-86400000,0,86400000].map(delta=>{const sample=wall+delta;return Date.parse(localDate(new Date(sample).toISOString())+'Z')-sample;}));
 const candidates=[...offsets].map(offset=>new Date(wall-offset).toISOString()).filter(candidate=>localDate(candidate)===value);
 if(candidates.length!==1)throw Error('That time falls in a daylight-saving clock change. Choose a time outside the repeated or skipped hour.');
 return candidates[0];
}
const extraCategories=new Set();
function shown(object,key){const v=object[key];return v===undefined||v===''?(object===data.site&&standard[key]!==undefined?standard[key]:v??''):v;}
function grow(t){t.style.height='auto';t.style.height=Math.min(t.scrollHeight+2,520)+'px';}
function field(def, object, prefix){
 const [key,label,type,options]=def;
 if(type==='photo')return photoField(def,object,prefix);
 const id=`${prefix}-${key}`;
 if(type==='checkbox'){
  const wrapper=el('div',undefined,'field check');const row=el('label',undefined,'switch');row.htmlFor=id;
  const input=el('input');input.type='checkbox';input.id=id;input.name=id;input.checked=!!object[key];
  input.addEventListener('change',()=>{object[key]=input.checked;markDirty();});
  row.append(input,el('span',label));wrapper.append(row);
  if(typeof options==='string')wrapper.append(el('small',options));
  return wrapper;
 }
 const wrapper=el('div',undefined,'field'+(type==='textarea'?' wide':''));
 const title=el('label',label);title.htmlFor=id;wrapper.append(title);
 let input;
 if(type==='textarea'){input=el('textarea');input.rows=3;}
 else if(type==='select'){input=el('select');const choices=key==='category'?Object.fromEntries([...new Set([...Object.keys(options),...[...data.menu,...(data.preorders||[])].map(item=>item.category),...extraCategories])].filter(Boolean).sort().map(value=>[value,value])):options;Object.entries(choices).forEach(([value,text])=>{const o=el('option',text);o.value=value;input.append(o);});}
 else{input=el('input');input.type= type==='datetime'?'datetime-local':type==='tags'?'text':type;}
 input.id=id;input.name=id;
 input.value=type==='datetime'?localDate(object[key]):type==='tags'?object[key].join(', '):shown(object,key);
 if(type==='number'){input.min='0';input.step='0.01';input.required=true;}
 if(['name','category','start','end','timezone','pickupAt','closesAt'].includes(key))input.required=true;
 input.addEventListener('input',()=>{try{input.setCustomValidity('');object[key]=type==='datetime'?zonedDate(input.value):type==='number'?Number(input.value):type==='tags'?input.value.split(',').map(t=>t.trim()).filter(Boolean):input.value;if(type==='textarea')grow(input);markDirty();}catch(error){input.setCustomValidity(error.message);say(error.message,true);}});
 wrapper.append(input);
 if(type==='textarea')requestAnimationFrame(()=>grow(input));
 if(key==='category'){
  const add=el('button','Add category','secondary small');add.type='button';
  const row=el('div',undefined,'category-add');row.hidden=true;
  const name=el('input');name.type='text';name.maxLength=80;name.setAttribute('aria-label','New category name');
  const confirm=el('button','Use category','secondary small');confirm.type='button';
  const cancel=el('button','Cancel','secondary small');cancel.type='button';
  const apply=()=>{const value=name.value.trim().replace(/\s+/g,' ');if(!value){name.focus();return;}const existing=[...input.options].find(option=>option.value.toLowerCase()===value.toLowerCase());object.category=existing?existing.value:value;extraCategories.add(object.category);expandedItems.add(object.id);markDirty();render();document.getElementById(id)?.focus();};
  confirm.addEventListener('click',apply);name.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();apply();}});
  cancel.addEventListener('click',()=>{row.hidden=true;add.hidden=false;add.focus();});
  add.addEventListener('click',()=>{row.hidden=false;add.hidden=true;name.focus();});
  row.append(name,confirm,cancel);wrapper.append(add,row);
 }
 if(type==='datetime')wrapper.append(el('small',['pickupAt','closesAt'].includes(key)?`Time zone: ${data.site.timezone}.`:`Time zone: ${data.site.timezone}. Leave empty for no limit, and set the same limit in Square.`));
 if(typeof options==='string'){const help=el('small',options);help.id=id+'-help';input.setAttribute('aria-describedby',help.id);wrapper.append(help);}
 if(object===data.site&&key==='orderCloses'){const warn=el('small',siteCloseWarning,'field-warn');warn.id=id+'-warn';warn.setAttribute('role','status');const check=()=>{warn.hidden=!siteClosePassed();input.toggleAttribute('aria-invalid',!warn.hidden);};input.setAttribute('aria-describedby',warn.id);input.addEventListener('input',check);check();wrapper.append(warn);}
 if(object===data.site&&standard[key]!==undefined&&type!=='textarea')input.placeholder=standard[key];
 return wrapper;
}
async function upload(file){
 if(file.size>5*1024*1024)throw Error('Choose a JPG, PNG, or WebP smaller than 5 MB.');
 const res=await fetch('/api/photo',{method:'POST',headers:{'Content-Type':file.type,'X-File-Name':encodeURIComponent(file.name)},body:file});const result=await responseData(res);if(!res.ok)throw Error(result.error);
 if(result.pending)pendingPhotos.add(result.path);rememberPhoto(result.path,file);return result.path;
}
function photoField(def,object,prefix){
 const [key,label,,hint]=def;const id=`${prefix}-${key}`,site=object===data.site;
 const wrapper=el('div',undefined,'field wide photo-field');wrapper.append(el('span',label,'field-title'));
 const path=object[key]||(site?standard[key]:'');
 const frame=el('div',undefined,'photo-frame'+(key==='heroImage'?' wide-photo':''));
 if(path){const img=el('img',undefined,'photo-preview');img.src=photoSource(path);img.alt='';frame.append(img);}else frame.append(el('span','No photo yet','photo-empty'));
 const side=el('div',undefined,'photo-side');
 const altLabel=el('label','Describe the photo');altLabel.htmlFor=id+'Alt';
 const alt=el('input');alt.type='text';alt.id=id+'Alt';alt.name=alt.id;alt.value=object[key+'Alt']||(site&&!object[key]?standard[key+'Alt']||'':'');
 alt.addEventListener('input',()=>{alt.setCustomValidity('');object[key+'Alt']=alt.value;markDirty();});
 side.append(altLabel,alt,el('small','A short sentence for people who can’t see it, e.g. “Slices of pumpkin pie on a white plate.”'));
 const buttons=el('div',undefined,'photo-buttons');
 if(local){
  const pick=el('label',path?'Replace photo':'Upload a photo','button-like');const input=el('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.className='visually-hidden';input.setAttribute('aria-label',(path?'Replace ':'Upload ')+label.toLowerCase());pick.append(input);
  input.addEventListener('change',async()=>{const file=input.files[0];if(!file)return;uploadBusy(1);input.disabled=true;say('Uploading photo… Please wait before publishing.');
   try{object[key]=await upload(file);if(site||key==='image')object[key+'Alt']='';markDirty();render();say('Photo uploaded. Describe it, then save or publish.');document.getElementById(id+'Alt')?.focus();}catch(error){say(error.message,true);}finally{uploadBusy(-1);input.disabled=false;}});
  buttons.append(pick);
 }
 if(site&&object[key]){const reset=el('button','Use the original photo','secondary small');reset.type='button';reset.addEventListener('click',()=>{delete object[key];delete object[key+'Alt'];markDirty();render();});buttons.append(reset);}
 side.append(buttons);
 if(hint)side.append(el('small',hint));
 else if(key==='image')side.append(el('small','The website shows photos in a 4:3 shape. A horizontal photo with the food centered works best; your original is kept.'));
 const more=el('details',undefined,'advanced');more.append(el('summary','File path'));const raw=el('input');raw.type='text';raw.id=id;raw.name=id;raw.value=object[key]||'';raw.placeholder=site?standard[key]:'';raw.setAttribute('aria-label',label+' file path');raw.addEventListener('change',()=>{object[key]=raw.value.trim();markDirty();render();});more.append(raw,el('small',local?'Filled in for you when you upload.':'Upload the photo to assets/food in GitHub, then enter its path here.'));side.append(more);
 const body=el('div',undefined,'photo-body');body.append(frame,side);wrapper.append(body);
 return wrapper;
}
function photoDeckEditor(object){
 if(object.squareVariationId)return el('p','Manage all photos for this linked item in Square. They sync in the same order, up to eight images.','field wide note');
 const section=el('div',undefined,'field wide extra-photos');section.append(el('span','More photos (optional)','field-title'),el('small','Up to seven more. The main photo comes first. Menu photos rotate on their own; item pages show thumbnails.'));
 const photos=object.photos||[];
 photos.forEach((photo,index)=>{
  const row=el('div',undefined,'extra-photo-row');const img=el('img',undefined,'photo-thumb');img.src=photoSource(photo.image);img.alt='';
  const box=el('div');const label=el('label',`Describe photo ${index+2}`);const input=el('input');input.type='text';input.required=true;input.value=photo.alt;input.id=object.id+'-extra-'+index;label.htmlFor=input.id;box.append(label,input);
  input.addEventListener('input',()=>{input.setCustomValidity('');photo.alt=input.value;markDirty();});
  const up=el('button','↑','secondary small');up.type='button';up.title='Move earlier';up.setAttribute('aria-label','Move photo '+(index+2)+' earlier');up.disabled=index===0;up.addEventListener('click',()=>{[photos[index-1],photos[index]]=[photos[index],photos[index-1]];markDirty();render();});
  const remove=el('button','Remove','secondary small');remove.type='button';remove.addEventListener('click',()=>{object.photos.splice(index,1);markDirty();render();});
  row.append(img,box,up,remove);section.append(row);
 });
 if(local&&photos.length<7){
  const pick=el('label','Add more photos','button-like secondary');const input=el('input');input.type='file';input.multiple=true;input.accept='image/jpeg,image/png,image/webp';input.className='visually-hidden';pick.append(input);
  input.addEventListener('change',async()=>{
   const files=[...input.files];if(files.length+photos.length>7){say('Choose at most seven additional photos in total.',true);return;}
   input.disabled=true;uploadBusy(1);
   try{for(const file of files){const path=await upload(file);object.photos??=[];object.photos.push({image:path,alt:''});markDirty();}say('Photos uploaded. Describe each photo, then save or publish.');}catch(error){say(error.message,true);}finally{uploadBusy(-1);render();}
  });section.append(pick);
 }
 return section;
}
function addFields(defs,object,prefix){const grid=el('div',undefined,'field-grid');defs.forEach(def=>grid.append(field(def,object,prefix)));if(defs.some(def=>def[0]==='image'))grid.append(photoDeckEditor(object));return grid;}
function card(title,...content){const box=el('section',undefined,'editor-card');if(title)box.append(el('h2',title));box.append(...content);return box;}
const pickupFields=[['pickupAt','Pickup date & start time','datetime'],['closesAt','Orders close','datetime'],['window','Time window shown to customers (optional)','text','For example 10am–2pm. Leave empty to show the start time.'],['location','Pickup location (optional)','text','For example “Groton Farmers Market, 123 Main St”. Leave empty to use the pickup address.']];
const when=value=>value?new Date(value).toLocaleString([], {weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:data.site.timezone}):'No date yet';
function pickupSection(){
 const box=el('div');const list=data.site.pickupDates;
 list.forEach((p,index)=>{
  const past=p.closesAt&&Date.parse(p.closesAt)<=Date.now();
  const entry=card(null);entry.classList.add('pickup-entry');if(past)entry.classList.add('is-past');
  const head=el('div',undefined,'card-head');head.append(el('h2',when(p.pickupAt)),el('span',past?'Orders closed · hidden from customers':'Customers can choose this','chip'+(past?'':' good')));
  const remove=el('button','Remove','secondary small');remove.type='button';remove.addEventListener('click',()=>{list.splice(index,1);markDirty();render();});head.append(remove);
  entry.append(head,addFields(pickupFields,p,p.id));box.append(entry);
 });
 if(!list.length)box.append(el('p','No pickup dates yet. Add one so customers can check out.','empty'));
 const add=el('button','Add a pickup date','secondary');add.type='button';add.addEventListener('click',()=>{list.push({id:'pickup-'+crypto.randomUUID().slice(0,8),pickupAt:'',closesAt:'',window:'',location:''});markDirty();render();});
 box.append(add);return box;
}
function faqSection(){
 if(!Array.isArray(data.site.faq))data.site.faq=structuredClone(standardFaq);
 const list=data.site.faq,box=el('div');
 box.append(card('Answered from your other settings',el('p','These questions are always on the FAQ page. Their answers come from other sections, so they stay up to date:'),(()=>{const ul=el('ul',undefined,'plain-list');[['How do I order?','written for you, and changes when ordering is open or closed'],['Where and when do I pick up?','Ordering → Pickup address and Pickup instructions'],['How far ahead should I order?','Ordering → Pre-order notice'],['Can I order several things together?','written for you'],['What if I have a food allergy?','the allergy answer above'],['Can I cancel or change an order?','the cancellation answer above']].forEach(([q,a])=>{const li=el('li');li.append(el('strong',q),document.createTextNode(' — '+a));ul.append(li);});return ul;})()));
 const more=card('More questions');more.append(el('p','Shown after the questions above, in this order. Add anything customers often ask, like a privacy note.'));
 list.forEach((q,index)=>{
  const entry=el('div',undefined,'faq-entry');
  const head=el('div',undefined,'card-head');head.append(el('h3',q.question||'New question'));
  const controls=el('div',undefined,'entry-controls');
  [['↑',-1,'Move up'],['↓',1,'Move down']].forEach(([t,step,name])=>{const b=el('button',t,'secondary small');b.type='button';b.title=name;b.setAttribute('aria-label',name+' — '+q.question);b.disabled=index+step<0||index+step>=list.length;b.addEventListener('click',()=>{[list[index],list[index+step]]=[list[index+step],list[index]];markDirty();render();});controls.append(b);});
  const remove=el('button','Remove','secondary small');remove.type='button';remove.addEventListener('click',()=>{removeAction=()=>{list.splice(index,1);markDirty();render();};document.getElementById('remove-dialog').showModal();});controls.append(remove);
  head.append(controls);entry.append(head,addFields([['question','Question','text'],['answer','Answer','textarea',bold]],q,'faq-'+q.id));
  entry.querySelector('input').addEventListener('input',()=>{head.querySelector('h3').textContent=q.question||'New question';});
  more.append(entry);
 });
 const add=el('button','Add a question','secondary');add.type='button';add.addEventListener('click',()=>{list.push({id:'q-'+crypto.randomUUID().slice(0,8),question:'',answer:''});markDirty();render();fields.querySelector('.faq-entry:last-of-type input')?.focus();});
 more.append(add);box.append(more);return box;
}
function backupSection(){
 const box=card('Backups',el('p','Download a copy of your content to keep, or to publish through GitHub Desktop. Downloading doesn’t change the website.'));
 const row=el('div',undefined,'button-row');
 [['site','Bakery details'],['preorders','Pre-order items'],['menu','Stand menu'],['events','Stops']].forEach(([name,text])=>{const b=el('button','Download '+text.toLowerCase(),'secondary small');b.type='button';b.addEventListener('click',()=>{const blob=new Blob([JSON.stringify(data[name],null,2)+'\n'],{type:'application/json'});const url=URL.createObjectURL(blob);const a=el('a');a.href=url;a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);say(`Downloaded ${name}.json. This is a copy, not a published change.`);});row.append(b);});
 const pick=el('label','Import a content file','button-like secondary small');const input=el('input');input.type='file';input.accept='application/json,.json';input.className='visually-hidden';pick.append(input);row.append(pick);
 input.addEventListener('change',async()=>{
  const file=input.files[0];if(!file)return;const name=file.name.replace(/\.json$/,'');
  try{if(!['site','menu','preorders','events'].includes(name))throw Error('Choose site.json, menu.json, preorders.json or events.json.');const parsed=JSON.parse(await file.text());const valid=name==='site'?parsed&&typeof parsed==='object'&&!Array.isArray(parsed):Array.isArray(parsed);if(!valid)throw Error('That file has the wrong format.');if(name==='site'&&['name','email','timezone','currency'].some(k=>!(k in parsed)))throw Error('That bakery file is missing fields.');if(name!=='site'&&parsed.some(item=>!item||typeof item!=='object'||typeof item.id!=='string'||typeof item.name!=='string'||(['menu','preorders'].includes(name)&&!Array.isArray(item.dietary))))throw Error('That file has incomplete entries.');data[name]=parsed;markDirty();render();say(`Imported ${file.name} into your draft. Review it before saving.`);}catch(error){say('Could not import: '+error.message,true);}input.value='';
 });
 box.append(row);return box;
}
const expandedItems=new Set();
function count(s){return s.collection?data[s.id].length:s.id==='pickupDates'?data.site.pickupDates.filter(p=>!p.closesAt||Date.parse(p.closesAt)>Date.now()).length:null;}
function renderNav(){
 const nav=document.getElementById('section-nav'),pick=document.getElementById('section-select');nav.replaceChildren();pick.replaceChildren();let group;
 let box;
 sections.forEach(s=>{
  if(s.group!==group){group=s.group;box=el('div',undefined,'nav-group');box.append(el('h2',group));nav.append(box);const og=el('optgroup');og.label=group;pick.append(og);}
  const b=el('button',undefined,'nav-item');b.type='button';b.append(el('span',s.title));const n=count(s);if(n!==null)b.append(el('span',String(n),'count'));
  if(s.id==='banner')b.append(el('span',data.site.showBanner?'On':'Off','count'+(data.site.showBanner?' on':'')));
  if(s.id===current)b.setAttribute('aria-current','page');b.addEventListener('click',()=>select(s.id));box.append(b);
  const o=el('option',s.title);o.value=s.id;o.selected=s.id===current;pick.lastChild.append(o);
 });
}
function select(id){current=id;render();window.scrollTo(0,0);}
document.getElementById('section-select').addEventListener('change',event=>select(event.target.value));
function entryCard(object,index){
 const isMenu=['menu','preorders'].includes(current),list=data[current];
 const section=el('section',undefined,'editor-card entry'+(isMenu?' menu-entry':''));
 const head=el('div',undefined,'entry-header');const panel=el('div',undefined,'entry-panel');panel.id=object.id+'-panel';
 const thumb=el('img',undefined,'entry-thumbnail');thumb.alt='';
 const toggle=el('button',undefined,'entry-toggle');toggle.type='button';toggle.setAttribute('aria-controls',panel.id);
 const title=el('span',object.name||(isMenu?'New bake':'New stop'),'entry-title'),meta=el('span',undefined,'entry-meta');
 const arrow=el('span','›','entry-arrow');arrow.setAttribute('aria-hidden','true');
 const describe=()=>{title.textContent=object.name||(isMenu?'New bake':'New stop');
  meta.replaceChildren();const bits=isMenu?['$'+Number(object.price||0).toFixed(2),object.category]:[when(object.start),object.address];meta.append(document.createTextNode(bits.filter(Boolean).join(' · ')));
  if(isMenu){if(!object.available)meta.append(el('span','Hidden','chip'));if(object.soldOut)meta.append(el('span','Sold out','chip warn'));if(object.squareVariationId)meta.append(el('span','Square','chip good'));}
  else meta.append(el('span',object.status,'chip'+(object.status==='confirmed'?' good':object.status==='cancelled'?' warn':'')));
  if(isMenu){thumb.hidden=!object.image;if(object.image)thumb.src=photoSource(object.image);}};
 if(isMenu)toggle.append(thumb);const words=el('span',undefined,'entry-words');words.append(title,meta);toggle.append(words,arrow);head.append(toggle);describe();
 const setOpen=open=>{panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));section.classList.toggle('open',open);if(open)expandedItems.add(object.id);else expandedItems.delete(object.id);};
 setOpen(expandedItems.has(object.id));toggle.addEventListener('click',()=>setOpen(panel.hidden));
 panel.addEventListener('invalid',()=>setOpen(true),true);panel.addEventListener('input',describe);panel.addEventListener('change',describe);
 const controls=el('div',undefined,'entry-controls');
 if(isMenu){
  const visibility=el('label',undefined,'switch small');
  const check=el('input');check.type='checkbox';check.checked=object.available;check.id=object.id+'-available';check.name=check.id;
  check.setAttribute('aria-label','Show on the website — '+object.name);section.classList.toggle('item-hidden',!object.available);
  check.addEventListener('change',()=>{object.available=check.checked;section.classList.toggle('item-hidden',!check.checked);describe();markDirty();renderNav();});
  visibility.append(check,el('span','Show'));controls.append(visibility);
 }
 [['Move up',-1,'↑'],['Move down',1,'↓']].forEach(([text,step,glyph])=>{const b=el('button',glyph,'secondary small');b.type='button';b.setAttribute('aria-label',text+' — '+object.name);b.title=text;b.disabled=index+step<0||index+step>=list.length;b.addEventListener('click',()=>{[list[index],list[index+step]]=[list[index+step],list[index]];if(isMenu)list.forEach((v,i)=>v.position=i+1);markDirty();render();document.getElementById(object.id+'-panel')?.closest('.entry').querySelector('.entry-toggle')?.focus();});controls.append(b);});
 head.append(controls);
 if(object.squareVariationId){
  panel.append(el('p','Linked to Square. The name, price and photos come from Square. Sold out and visibility stay here.','note'));
  const photos=[...(object.image?[{image:object.image,alt:object.imageAlt}]:[]),...(object.photos||[])];
  const gallery=el('div',undefined,'square-gallery');photos.forEach(photo=>{const img=el('img',undefined,'photo-thumb');img.src=photoSource(photo.image);img.alt=photo.alt||'';gallery.append(img);});if(photos.length)panel.append(gallery);
 }
 const defs=isMenu?menuFields.filter(def=>(!object.squareVariationId||!['name','price','image','squareUrl'].includes(def[0]))&&(current==='preorders'||!['squareUrl','orderOpens','orderCloses'].includes(def[0]))):eventFields;
 const remove=el('button',isMenu?'Remove this item':'Remove this stop','secondary danger');remove.type='button';remove.addEventListener('click',()=>{removeAction=()=>{list.splice(index,1);markDirty();render();};document.getElementById('remove-dialog').showModal();});
 panel.append(addFields(defs,object,object.id),remove);section.append(head,panel);return section;
}
function render(){
 const s=sectionOf(current);renderNav();
 const head=document.getElementById('section-head');head.replaceChildren();
 const top=el('div',undefined,'section-top');top.append(el('p',s.group,'kicker'));head.append(top,el('h1',s.title),el('p',s.where,'where'));
 if(s.link!==undefined){const a=el('a','See it on the website ↗','see-it');a.href='../'+s.link;a.target='_blank';a.rel='noopener';head.append(a);}
 fields.replaceChildren();
 if(s.note)fields.append(el('p',s.note,'note'));
 if(['ordering','preorders'].includes(current)&&siteClosePassed()){const box=el('div',undefined,'note warn');box.append(el('p','Pre-orders are closed for the whole website: the close date under Ordering & pickup has passed. Every item shows as closed until you clear it or set a new date.'));if(current!=='ordering'){const go=el('button','Go to Ordering & pickup','secondary small');go.type='button';go.addEventListener('click',()=>{select('ordering');document.getElementById('site-orderCloses')?.focus();});box.append(go);}fields.append(box);}
 if(s.collection){
  if(s.fields)fields.append(card('Page wording',addFields(s.fields,data.site,'site')));
  if(hosted&&['menu','preorders'].includes(current)){const sync=el('button','Sync both menus from Square','secondary');sync.type='button';sync.addEventListener('click',()=>squarePanel(sync));const bar=el('div',undefined,'button-row');bar.append(sync);fields.append(bar);}
  const isMenu=['menu','preorders'].includes(current);
  if(data[current].length){const all=el('div',undefined,'button-row quiet');const open=el('button','Open all','link-button');open.type='button';open.addEventListener('click',()=>{data[current].forEach(o=>expandedItems.add(o.id));render();});const close=el('button','Close all','link-button');close.type='button';close.addEventListener('click',()=>{data[current].forEach(o=>expandedItems.delete(o.id));render();});all.append(open,close);fields.append(all);}
  data[current].forEach((object,index)=>fields.append(entryCard(object,index)));
  if(!data[current].length)fields.append(el('p',isMenu?'No items yet. Add your first bake below.':'No stops planned yet.','empty'));
  const add=el('button',isMenu?'Add a baked good':'Add a stop','secondary');add.type='button';add.addEventListener('click',()=>{
   const id=(isMenu?'bake-':'stop-')+crypto.randomUUID().slice(0,8);
   data[current].push(isMenu?{id,name:'New bake',description:'',price:0,category:'Pastries',available:true,soldOut:false,featured:false,seasonal:false,dietary:[],allergens:'',image:'',imageAlt:'',imageShape:'square',squareUrl:'',notes:'',storage:'',orderOpens:'',orderCloses:'',position:data[current].length+1}:{id,name:'New stop',address:'',start:'',end:'',mapUrl:'',description:'',status:'tentative',menuNote:''});expandedItems.add(id);markDirty();render();const cards=fields.querySelectorAll('.entry');cards[cards.length-1].querySelector('.entry-panel input').focus();});fields.append(add);
 }
 else if(s.fields)fields.append(card(null,addFields(s.fields,data.site,'site')));
 if(s.custom)fields.append(s.custom());
}
document.getElementById('confirm-remove').addEventListener('click',()=>{removeAction?.();document.getElementById('remove-dialog').close();});
document.getElementById('cancel-remove').addEventListener('click',()=>document.getElementById('remove-dialog').close());
form.noValidate=true;
form.addEventListener('submit',async event=>{
 event.preventDefault();if(!local||!data)return;
 if(uploading){say('Wait for your photos to finish uploading, then publish.',true);return;}
 const missing=missingPhotoDescription();
 if(missing){
  if(missing.item)expandedItems.add(missing.item.id);select(missing.section);const input=document.getElementById(missing.id);
  input.setCustomValidity('Describe this photo before publishing.');input.focus();input.reportValidity();
  say('Not published yet: describe the photo for '+missing.name+', then publish again.',true);return;
 }
 if(!form.reportValidity())return;
 if(siteClosePassed()&&(data.preorders||[]).some(i=>i.available&&!i.soldOut&&!(Date.parse(i.orderCloses||'')<=Date.now()))&&!confirm('The website-wide close date under Ordering & pickup has passed, so every pre-order item will show as closed. Publish anyway?')){select('ordering');document.getElementById('site-orderCloses')?.focus();say('Not published. Clear or change Orders close under Ordering & pickup, then publish.',true);return;}
 const save=document.getElementById('save');save.disabled=true;
 if(drafts){
  say('Publishing… Please keep this tab open.');
  try{
   if(draftStopped)throw Error('Reload the editor first. Your draft has changed somewhere else.');
   await saveDraft();if(dirty)throw Error('Your latest changes are not saved yet, so nothing was published. Wait for “Draft saved”, then publish again.');
   const res=await fetch('/api/publish',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:draftVersion})});
   const result=await responseData(res);if(!res.ok)throw Error((result.error||'Publishing failed.')+(res.status===400?'':' Your draft is still saved.'));
   data=result.data;revision=result.revision;draftVersion=0;pendingPhotos.clear();squarePending=!!result.squareNote;
   const lines=[result.published?'Published. Cloudflare is rebuilding the website; allow a few minutes, then open View website to check.':'Nothing new to publish: the website already matches your draft.'];
   if(result.square&&(result.square.updated.length||result.square.added.length))lines.push('Included from Square: '+[...result.square.updated,...result.square.added.map(n=>n+' (new, hidden)')].join(', ')+'.');
   if(result.conflicts?.length)lines.push('Someone also changed these while you were editing; your version was kept: '+result.conflicts.join('; ')+'.');
   if(result.squareNote)lines.push(result.squareNote);
   if(result.draftKept){lines.push('Another tab saved more changes during publishing. Reload to see them.');draftStopped=true;}
   render();showDraftNotice();say(lines.join('\n'),!!result.squareNote||!!result.conflicts?.length);
  }catch(error){say('Not published. '+error.message,true);}
  finally{save.disabled=false;}
  return;
 }
 say('Saving and checking your content…');
 try{const res=await fetch('/api/content',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data,revision})});const result=await responseData(res);if(!res.ok)throw Error(result.error);revision=result.revision;dirty=false;say(hosted?(result.published?'Published to the repository. Cloudflare is rebuilding the website; allow a few minutes, then open View website to check. If it does not update, ask Nate to check the deployment.':'No content changes to publish.'):'Saved! Your local preview is ready. Open View website above to check it. Publish with GitHub Desktop when you’re happy.');}
 catch(error){say(error.message,true);}finally{save.disabled=false;}
});
document.getElementById('discard').addEventListener('click',async()=>{
 if(!drafts||!confirm('Throw away all unpublished changes and go back to what is on the website now? This cannot be undone.'))return;
 clearTimeout(saveTimer);await saving?.catch(()=>{});
 try{const res=await fetch('/api/draft/discard',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:draftVersion})});const result=await responseData(res);if(!res.ok)throw Error(result.error);dirty=false;location.reload();}
 catch(error){say('Draft not discarded: '+error.message,true);}
});
window.addEventListener('beforeunload',event=>{if(dirty||saving){event.preventDefault();event.returnValue='';}});
document.addEventListener('visibilitychange',()=>{if(drafts&&document.visibilityState==='hidden'&&dirty)saveDraft().catch(()=>{});});
function showDraftNotice(){
 if(!drafts)return;
 document.getElementById('editor-mode').textContent='Signed-in publishing · Your changes save automatically as a draft. Nothing on the website changes until you click Publish website.'+(liveSquare?' Names, prices, photos, descriptions and stock from Square update on the website automatically.':squarePending?' Square has changes since your last publish; they will be included when you publish.':'');
 document.getElementById('discard').hidden=!draftVersion;
}
(async()=>{
 try{
  const res=await fetch('/api/content',{credentials:'same-origin',cache:'no-store'});
  if(!res.headers.get('Content-Type')?.includes('application/json'))throw Error('The content request did not return editor data. Open /api/content in this signed-in browser to check its Access login or error page.');
  const result=await responseData(res);
  if(!res.ok)throw Error(typeof result.error==='string'?result.error:`Content request failed (${res.status}).`);
  data=result.data;data.site.showStandMenu??=true;data.site.showBanner??=false;data.site.pickupDates??=[];data.site.pickupAddress??='';data.site.showPreorderMenu??=true;data.preorders??=[];revision=result.revision||'';local=result.capabilities?.write===true;hosted=result.capabilities?.mode==='publish';
  drafts=result.capabilities?.drafts===true;draftVersion=result.draft?.version||0;squarePending=!!result.squarePending;liveSquare=result.capabilities?.liveSquare===true;(result.pendingPhotos||[]).forEach(path=>pendingPhotos.add(path));
  document.getElementById('save').textContent=hosted?'Publish website':'Save & preview';
  document.getElementById('publishing-help').textContent=hosted?'Publish website sends your changes to Cloudflare through the repository. The live site updates after its build succeeds. Uploaded photos are stored immediately; publish the item to show its photo on the menu.':'Save & preview updates this computer only. Publish those changes using GitHub Desktop. Downloading a file does not publish it.';
  document.getElementById('editor-mode').textContent=hosted?'Signed-in publishing · Edit products and stops, upload photos, then Publish website. Changes go live after Cloudflare finishes building.':local?'Local notebook · Save & preview updates this computer only. Your live site changes after you publish through GitHub Desktop.':'Authenticated download mode · Changes stay in this browser until downloaded. Publish through GitHub Desktop, or use Start Whisk.command for local saving. Hosted saves and uploads are disabled.';
  document.getElementById('save').disabled=!local;render();
  if(drafts){
   document.getElementById('publishing-help').textContent='Your edits and photos save automatically as a draft on the server, so you can close this page and come back. Publish website puts the whole draft live in one update; the site changes after Cloudflare finishes building (a few minutes). Square changes also wait for your next publish.';
   showDraftNotice();
   if(result.draft)say('Draft from '+new Date(result.draft.updatedAt).toLocaleString([], {dateStyle:'medium',timeStyle:'short'})+' restored. Not on the website yet: click Publish website when you’re ready.'+(result.draft.behind?' The website changed since this draft started; publishing will combine both.':''));
   else if(squarePending&&!liveSquare)say('Square has changes that are not on the website yet. Click Publish website to include them.');
  }
 }catch(error){document.getElementById('editor-mode').textContent='Content unavailable';say('The notebook could not load. '+error.message+' Ask Nate for help.',true);}
})();

function squareFailure(result,status){const bits=[result?.step&&'step: '+result.step,result?.httpStatus&&'Square HTTP '+result.httpStatus,result?.squareCode&&'Square code '+result.squareCode,'server status '+status].filter(Boolean);return Error((typeof result?.error==='string'?result.error:'Square sync failed.')+' ['+bits.join(', ')+']');}
async function squarePanel(button){
 if(uploading||(!drafts&&dirty)){say('Publish or reload your draft before syncing Square.',true);return;}
 if(drafts){try{await saveDraft();}catch{return;}}
 document.getElementById('square-preview')?.remove();
 button.disabled=true;say('Checking Square… nothing will change yet.');
 const call=async mode=>{const res=await fetch('/api/square/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(drafts?{mode,version:draftVersion}:{mode,revision})});const result=await responseData(res);if(!res.ok)throw squareFailure(result,res.status);return result;};
 try{
  const {report}=await call('preview');
  const section=el('section',undefined,'editor-entry');section.id='square-preview';
  section.append(el('h3','Square sync preview'),el('p',drafts?'Nothing has changed yet. Review the list, then choose Add to my draft. The website changes when you publish.':'Nothing has changed yet. Review the list, then choose Apply and publish.'));
  const group=(title,rows,line)=>{if(!rows.length)return;section.append(el('h4',title+' ('+rows.length+')'));const ul=el('ul');rows.forEach(r=>ul.append(el('li',line(r))));section.append(ul);};
  group('Will update from Square',report.updated,r=>r.name+' — '+r.menu+(r.changed.length?' (changes: '+r.changed.join(', ')+')':' (already up to date)'));
  group('Will add as new hidden items',report.added,r=>r.name+' — '+r.menu+'. Review it, then turn on “Show on the menu”.');
  group('Skipped',report.skipped,r=>r.name+' — '+r.reason);
  group('Linked on the website but no longer in Square (left unchanged)',report.notInSquare,r=>r.name+' — '+r.menu);
  if(!report.updated.length&&!report.added.length&&!report.skipped.length){const t=report.stats||{};section.append(el('p','Square connected, but sent no products to sync. Square has '+(t.items??'?')+' items, '+(t.itemsAtLocation??'?')+' at this location. If the second number is 0, SQUARE_LOCATION_ID is probably wrong. Items also need a fixed USD price.'));}
  const nothing=!report.updated.some(r=>r.changed.length)&&!report.added.length;
  if(nothing)section.append(el('p','Everything is already up to date. There is nothing to publish.'));
  else{
   const apply=el('button',drafts?'Add to my draft':'Apply and publish');apply.type='button';apply.onclick=async()=>{
    if(uploading||(!drafts&&dirty)){say('Your draft changed. Publish it before syncing.',true);return;}
    if(drafts){try{await saveDraft();}catch{return;}}
    const controls=[...document.querySelectorAll('input,select,textarea,button')];const states=controls.map(c=>c.disabled);controls.forEach(c=>c.disabled=true);
    say(drafts?'Adding Square changes to your draft…':'Publishing the Square sync…');
    try{await call('apply');location.reload();}
    catch(error){say(error.message,true);controls.forEach((c,i)=>c.disabled=states[i]);}
   };
   section.append(apply);
  }
  button.after(section);say('Square preview ready. Nothing has changed yet.');button.disabled=false;
 }catch(error){say(error.message,true);button.disabled=false;}
}
