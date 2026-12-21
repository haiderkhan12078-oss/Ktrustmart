'use strict';
// K Trust Mart - secure store server (no npm packages needed, Node 18+)
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),tls=require('tls'),readline=require('readline');
const os=require('os');
const {get:blobGet,put:blobPut}=process.env.BLOB_READ_WRITE_TOKEN?require('@vercel/blob'):{};
const loadEnv=f=>{try{fs.readFileSync(f,'utf8').split(/\r?\n/).forEach(l=>{const m=l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);if(m&&!(m[1] in process.env))process.env[m[1]]=m[2].replace(/^["']|["']$/g,'')})}catch(e){}};
loadEnv(path.join(__dirname,'.env'));
// Your data (admin account, products, orders, photos) lives OUTSIDE the app folder, so updating the app never touches it.
const ROOT=__dirname,HOMED=path.join(os.homedir(),'K-Trust-Mart-Data'),OLDD=path.join(ROOT,'data');
const DATA=process.env.DATA_DIR||(process.env.VERCEL?path.join('/tmp','K-Trust-Mart-Data'):(fs.existsSync(OLDD)&&!fs.existsSync(HOMED)?OLDD:HOMED)),PUB=path.join(ROOT,'public'),PORT=+process.env.PORT||3000;
loadEnv(path.join(DATA,'.env'));
if(fs.existsSync(OLDD)&&fs.existsSync(HOMED)&&DATA!==OLDD)console.log('\nWARNING: two data folders exist. The server uses:  '+DATA+'\n         It is IGNORING:           '+OLDD+'  (changes made there have no effect)\n');
const SITE=(process.env.SITE_URL||'').replace(/\/+$/,''),SECURE=process.env.FORCE_SECURE==='1',TRUST=process.env.TRUST_PROXY==='1';
const isHttps=req=>!!(req.socket.encrypted||(TRUST&&req.headers['x-forwarded-proto']==='https')||SECURE);
fs.mkdirSync(path.join(DATA,'uploads'),{recursive:true});
const rd=(f,d)=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch(e){return d}},wr=(f,o,m)=>{const t=f+'.tmp';fs.writeFileSync(t,JSON.stringify(o),{mode:m||0o600});fs.renameSync(t,f)};
const SF=path.join(DATA,'secret.key');if(!fs.existsSync(SF))fs.writeFileSync(SF,crypto.randomBytes(32).toString('hex'),{mode:0o600});let SECRET=fs.readFileSync(SF,'utf8');
const SESF=path.join(DATA,'sessions.json'),MAILF=path.join(DATA,'mail.json');
// Email settings: the file saved from Admin > Settings wins over .env values
const mailCfg=()=>{const f=rd(MAILF,{})||{},E=process.env;return{host:f.host||E.SMTP_HOST||'',port:+(f.port||E.SMTP_PORT)||465,user:f.user||E.SMTP_USER||'',pass:f.pass||E.SMTP_PASS||'',from:f.from||E.MAIL_FROM||f.user||E.SMTP_USER||''}},mailOn=()=>{const m=mailCfg();return!!(m.host&&m.user&&m.pass)};
// ---------- database (JSON file, written atomically) ----------
const DBF=path.join(DATA,'db.json');let DB=rd(DBF,null);
if(!DB){DB={docs:{},v:1};const seed=rd(path.join(ROOT,'seed-products.json'),[]);seed.forEach(p=>{DB.docs['products/'+p.id]=p.doc});DB.docs['config/cats']={list:['Kitchen Accessories','Bedroom Essentials','Bathroom Essentials','Storage & Organization','Home & Living','Cleaning Supplies']};if(DB.docs['products/s1'])DB.docs['config/flash']={id:'s1',price:2800,end:Date.now()+1728e5};wr(DBF,DB)}
let tmr;const save=()=>{DB.v++;clearTimeout(tmr);wr(DBF,DB)};
['SIGINT','SIGTERM'].forEach(s=>process.on(s,()=>{clearTimeout(tmr);wr(DBF,DB);process.exit(0)}));
// ---------- admin accounts (separate file, never served by the API) ----------
const AF=path.join(DATA,'admin.json');let ADM=rd(AF,null);
const scr=(pw,salt)=>crypto.scryptSync(pw,salt,64).toString('hex');
const mk=pw=>{const salt=crypto.randomBytes(16).toString('hex');return{salt,hash:scr(pw,salt)}};
const chk=(pw,o)=>{const x=o||DUMMY,a=Buffer.from(scr(String(pw||'').slice(0,200),x.salt),'hex'),b=Buffer.from(x.hash,'hex');return !!o&&a.length===b.length&&crypto.timingSafeEqual(a,b)};
const DUMMY=mk('dummy-password-1');
const strong=pw=>typeof pw==='string'&&pw.length>=10&&pw.length<=100&&/[A-Za-z]/.test(pw)&&/\d/.test(pw);
const okMail=e=>typeof e==='string'&&/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(e)&&e.length<=120;
const saveAdm=()=>wr(AF,ADM);
function makeAdmin(email,pw){ADM={email:email.toLowerCase(),...mk(pw),staff:[],reset:null};saveAdm()}
// ---- repair admin.json if it was edited by hand (plain password, capital letters in email, missing fields) ----
if(ADM&&typeof ADM==='object'){let ch=false;
 if(typeof ADM.email==='string'&&ADM.email!==ADM.email.trim().toLowerCase()){ADM.email=ADM.email.trim().toLowerCase();ch=true}
 if(typeof ADM.password==='string'&&ADM.password){if(strong(ADM.password)){Object.assign(ADM,mk(ADM.password));console.log('admin.json: plain password found and converted to a safe hash.')}else console.log('admin.json: password in the file is too weak (needs 10+ characters with letters and numbers) - ignored.');delete ADM.password;ch=true}
 if(!ADM.salt||!ADM.hash||!okMail(ADM.email)){console.log('admin.json is not valid (no email or no password). Treating the store as having NO owner account.');ADM=null}
 else{if(!Array.isArray(ADM.staff)){ADM.staff=[];ch=true}if(ch)saveAdm()}}
if(['setup','reset-password'].includes(process.argv[2])){
 const rl=readline.createInterface({input:process.stdin,output:process.stdout,terminal:true});let mute=false;const o=rl._writeToOutput;rl._writeToOutput=s=>{if(!mute)o.call(rl,s);else if(s.includes('\n'))o.call(rl,'\n')};
 const ask=(q,m)=>new Promise(r=>{rl.question(q,a=>{mute=false;r(a.trim())});mute=!!m});
 (async()=>{console.log('\nData folder: '+DATA);
  const newPw=async()=>{const p1=await ask('New password (10+ characters, letters and numbers): ',1),p2=await ask('Repeat password: ',1);if(p1!==p2||!strong(p1)){console.log('Passwords do not match, or the password is too weak (10+ characters with letters and numbers).');process.exit(1)}return p1};
  if(process.argv[2]==='reset-password'){if(!ADM){console.log('\nThere is no owner account yet. Open the store in the browser and create it, or run: node server.js setup');process.exit(1)}
   console.log('\nChange the password of the owner account: '+ADM.email+'\n');const p=await newPw();Object.assign(ADM,mk(p));ADM.reset=null;saveAdm();wr(SESF,{});console.log('\nDone. Password changed. If the store is running, stop it and start it again, then log in with the new password.\n');process.exit(0)}
  if(ADM){console.log('\nAn owner account already exists ('+ADM.email+').\nTo change its password run:  node server.js reset-password\n');process.exit(0)}
  console.log('\nK Trust Mart - owner account setup\n');const email=await ask('Owner email: ');if(!okMail(email)){console.log('That email is not valid.');process.exit(1)}
  const p=await newPw();makeAdmin(email,p);console.log('\nDone. Owner account created for '+email.toLowerCase()+'. Now start the store with: node server.js\n');process.exit(0)})();return}
if(process.env.ADMIN_EMAIL&&process.env.ADMIN_PASSWORD){const ae=process.env.ADMIN_EMAIL.trim().toLowerCase(),ap=process.env.ADMIN_PASSWORD;
 if(!okMail(ae)||!strong(ap))console.log('ADMIN_EMAIL / ADMIN_PASSWORD are not valid (password needs 10+ characters with letters and numbers).');
 else if(!ADM){makeAdmin(ae,ap);console.log('Owner account created from .env ('+ae+'). Remove ADMIN_PASSWORD from .env now.')}
 else if(ADM.email!==ae||!chk(ap,ADM)){ADM.email=ae;Object.assign(ADM,mk(ap));ADM.reset=null;saveAdm();try{wr(SESF,{})}catch(e){}console.log('Owner login UPDATED from .env ('+ae+'). Remove ADMIN_PASSWORD from .env now.')}}
let SETUP='';if(!ADM){const sc=String(process.env.SETUP_CODE||'').trim().toUpperCase();SETUP=/^[A-Z0-9]{6,20}$/.test(sc)?sc:crypto.randomBytes(5).toString('hex').toUpperCase()}
// ---------- sessions, cookies, rate limits ----------
const SESS=new Map(Object.entries(rd(SESF,{})||{}).filter(([k,x])=>x&&x.exp>Date.now()&&x.last+72e5>Date.now())),hits=new Map(),fails=new Map();let gfails=[];
const saveSess=()=>{try{const o={};for(const[k,x]of SESS)if(x.exp>Date.now())o[k]=x;wr(SESF,o)}catch(e){}};
setInterval(()=>{const n=Date.now();for(const[k,s]of SESS)if(s.exp<n||s.last+72e5<n)SESS.delete(k);for(const[k,a]of hits){const f=a.filter(t=>t>n-36e5);f.length?hits.set(k,f):hits.delete(k)}if(SESS.size)saveSess()},60000).unref();

 // ---------- durable private Vercel Blob state ----------
 const BLOB_PREFIX='ktrustmart/state';
 let blobQueue=Promise.resolve();
 async function blobReadToFile(name){
  const item=await blobGet(BLOB_PREFIX+'/'+name,{access:'private'});
  if(!item||item.statusCode!==200)return false;
  fs.writeFileSync(path.join(DATA,name),Buffer.from(await new Response(item.stream).arrayBuffer()),{mode:0o600});
  return true;
 }
 async function hydrateBlobState(){
  if(!blobGet||!process.env.BLOB_READ_WRITE_TOKEN)return;
  for(const name of ['secret.key','db.json','admin.json','sessions.json','mail.json']){
   try{await blobReadToFile(name)}catch(e){if(e.statusCode!==404&&e.status!==404)throw e}
  }
  if(fs.existsSync(SF))SECRET=fs.readFileSync(SF,'utf8');
  if(fs.existsSync(AF)){const saved=rd(AF,null);if(saved&&saved.salt&&saved.hash&&okMail(saved.email))ADM=saved}
  if(fs.existsSync(DBF)){const saved=rd(DBF,null);if(saved&&saved.docs)DB=saved}
  SESS.clear();
  for(const [k,v] of Object.entries(rd(SESF,{})||{}))if(v&&v.exp>Date.now()&&v.last+72e5>Date.now())SESS.set(k,v);
 }
 async function persistBlobFile(name){
  const file=path.join(DATA,name);if(!fs.existsSync(file))return;
  await blobPut(BLOB_PREFIX+'/'+name,fs.readFileSync(file),{access:'private',allowOverwrite:true,addRandomSuffix:false});
 }
 async function persistBlobState(includeUploads=false){
  if(!blobPut||!process.env.BLOB_READ_WRITE_TOKEN)return;
  for(const name of ['secret.key','db.json','admin.json','sessions.json','mail.json'])await persistBlobFile(name);
  if(includeUploads){
   const dir=path.join(DATA,'uploads');
   for(const name of fs.readdirSync(dir)){
    if(!/^[a-f0-9]{24}\.(jpg|png|webp)$/.test(name))continue;
    await blobPut(BLOB_PREFIX+'/uploads/'+name,fs.readFileSync(path.join(dir,name)),{access:'private',allowOverwrite:true,addRandomSuffix:false});
   }
  }
 }
 async function runWithBlobState(req,res,fn){
  let release;const previous=blobQueue;blobQueue=new Promise(resolve=>{release=resolve});
  await previous;
  const originalEnd=res.end;let endArgs=null;
  // Hold the HTTP response until private storage confirms the write. This prevents
  // the browser's immediate refresh from reading an older Blob snapshot.
  res.end=function(...args){if(!endArgs)endArgs=args;return res};
  try{
   await hydrateBlobState();
   const result=await fn();
   await persistBlobState(req.url.startsWith('/api/upload')&&req.method==='POST');
   res.end=originalEnd;
   if(endArgs)originalEnd.apply(res,endArgs);
   return result;
  }catch(e){res.end=originalEnd;throw e}
  finally{release()}
 }

const rl=(k,max,ms)=>{const n=Date.now(),a=(hits.get(k)||[]).filter(t=>t>n-ms);if(a.length>=max){hits.set(k,a);return false}a.push(n);hits.set(k,a);return true};
const ipOf=req=>TRUST?String(req.headers['x-forwarded-for']||'').split(',')[0].trim()||req.socket.remoteAddress:req.socket.remoteAddress;
const LOOP=new Set(['127.0.0.1','::1','::ffff:127.0.0.1']);
const isLocal=req=>LOOP.has(req.socket.remoteAddress)&&!['x-forwarded-for','x-forwarded-host','x-real-ip','cf-connecting-ip','forwarded'].some(h=>req.headers[h])&&/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host||'');
const maskMail=e=>{const[a,d]=String(e).split('@');return a.slice(0,2)+'*'.repeat(Math.max(2,a.length-2))+'@'+d};
const parseC=h=>{const o={};String(h||'').split(';').forEach(x=>{const i=x.indexOf('=');if(i>0)o[x.slice(0,i).trim()]=decodeURIComponent(x.slice(i+1).trim())});return o};
const sign=v=>crypto.createHmac('sha256',SECRET).update(v).digest('hex').slice(0,32);
const setC=(res,k,v,o={})=>{(res._c=res._c||[]).push(`${k}=${encodeURIComponent(v)}; Path=/; HttpOnly; SameSite=${o.ss||'Lax'}${o.age!==undefined?'; Max-Age='+o.age:''}${res._sec?'; Secure':''}`)};
function ctxOf(req,res){const c=parseC(req.headers.cookie);let vid=null;if(c.kt_vid){const[i,s]=c.kt_vid.split('.');if(/^[a-f0-9]{32}$/.test(i||'')&&s===sign(i))vid=i}
 if(!vid){vid=crypto.randomBytes(16).toString('hex');setC(res,'kt_vid',vid+'.'+sign(vid),{age:31536000})}
 let role='visitor',perms=[],name='';const token=c.kt_adm;let session=token&&SESS.get(token);
 if(session&&session.exp>Date.now()&&session.last+72e5>Date.now()){session.last=Date.now();role=session.role;perms=Array.isArray(session.perms)?session.perms:[];name=session.name||''}
 else if(token){const dot=token.lastIndexOf('.');if(dot>0){const payload=token.slice(0,dot),sig=token.slice(dot+1);if(sig===sign(payload)){try{const v=JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));if(v&&v.exp>Date.now()&&v.iat<Date.now()+60000&&(v.role==='admin'||v.role==='staff')&&Array.isArray(v.perms)){role=v.role;perms=v.perms.filter(x=>['dash','orders','slips','products','site','deal','reviews'].includes(x));name=String(v.name||'').slice(0,80)}}catch(e){}}}}
 return{vid,role,perms,name,tok:token}}
const has=(c,k)=>c.role==='admin'||c.perms.includes(k);
// ---------- helpers ----------
const bad=(m,s)=>Object.assign(new Error(m),{status:s||400});
const MIME={'.html':'text/html; charset=utf-8','.xml':'application/xml','.txt':'text/plain; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.json':'application/json'};
let CSP='';
function hdr(res,extra){res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');res.setHeader('Cross-Origin-Opener-Policy','same-origin');if(res._sec)res.setHeader('Strict-Transport-Security','max-age=31536000; includeSubDomains');if(CSP)res.setHeader('Content-Security-Policy',CSP);if(res._c)res.setHeader('Set-Cookie',res._c);for(const k in extra||{})res.setHeader(k,extra[k])}
const send=(res,code,body,type,extra)=>{hdr(res,{'Content-Type':type||'application/json; charset=utf-8','Cache-Control':'no-store',...extra});res.statusCode=code;res.end(body)};
const json=(res,code,o)=>send(res,code,JSON.stringify(o));
const body=(req,max)=>new Promise((ok,no)=>{let n=0;const b=[];req.on('data',d=>{n+=d.length;if(n>max){no(bad('Request too large',413));req.destroy()}else b.push(d)});req.on('end',()=>{try{ok(b.length?JSON.parse(Buffer.concat(b).toString()):{})}catch(e){no(bad('Invalid request'))}});req.on('error',no)});
const str=(v,n,min)=>typeof v==='string'&&v.length<=n&&v.length>=(min||0);
const D=p=>DB.docs[p];
const flashPrice=id=>{const f=D('config/flash');return f&&f.id===id&&f.end>Date.now()&&+f.price>0?+f.price:null};
const priceOf=(p,id)=>{const n=+p.sale>0&&+p.sale<+p.price?+p.sale:+p.price,f=flashPrice(id);return f!==null&&f<+p.price?Math.min(n,f):n};
const store=()=>({ship:'200',freeShip:'',...(D('config/store')||{})});
const shipFee=s=>{const c=store();return String(c.freeShip)!==''&&+c.freeShip>0&&s>=+c.freeShip?0:(+c.ship||0)};
// ---------- validation ----------
const IMGOK=u=>typeof u==='string'&&(/^\/uploads\/[a-f0-9]{24}\.(jpg|png|webp)$/.test(u)||/^https:\/\/images\.unsplash\.com\//.test(u)||/^[\w-]{12,60}$/.test(u));
function vProduct(d){if(!d||typeof d!=='object'||Array.isArray(d))throw bad('Invalid product');
 const o={name:d.name,desc:d.desc||'',price:+d.price,sale:+d.sale||0,stock:d.stock,cat:d.cat,sku:d.sku||'',variants:d.variants||'',specs:d.specs||'',section:d.section||'',images:d.images||[],at:+d.at||Date.now()};if(d.sample)o.sample=true;
 if(!str(o.name,120,1)||!str(o.desc,3000)||!str(o.cat,60,1)||!str(o.sku,60)||!str(o.variants,200)||!str(o.specs,500))throw bad('Invalid product details');
 if(!(o.price>0&&o.price<1e8)||o.sale<0||(o.sale&&o.sale>=o.price)||!Number.isInteger(o.stock)||o.stock<0||o.stock>1e6)throw bad('Invalid price or stock');
 if(!['','trend','best','offer'].includes(o.section)||!Array.isArray(o.images)||o.images.length>4||!o.images.every(IMGOK))throw bad('Invalid section or images');return o}
function vOrders(prev,next,vid){const pl=(prev&&prev.list)||[];
 if(!next||typeof next!=='object'||!Array.isArray(next.list)||!Array.isArray(next.cart))throw bad('Invalid data');
 if(next.list.length<pl.length||next.list.length>pl.length+1||next.list.length>100)throw bad('Orders cannot be changed');
 pl.forEach((o,i)=>{if(JSON.stringify(o)!==JSON.stringify(next.list[i]))throw bad('Orders cannot be changed')});
 if(next.cart.length>50||next.cart.some(i=>!i||!str(i.id,40,1)||!str(i.v,60)||!Number.isInteger(i.q)||i.q<1||i.q>99))throw bad('Invalid cart');
 const clean={list:next.list,cart:next.cart.map(i=>({id:i.id,v:i.v,q:i.q}))};if(next.list.length===pl.length)return clean;
 const o=next.list.at(-1),keys=['id','at','name','phone','city','addr','note','items','sub','ship','total','pay'];
 if(!o||typeof o!=='object'||Object.keys(o).some(k=>!keys.includes(k))||!/^TM-[A-Z0-9]{4,14}$/.test(o.id||''))throw bad('Invalid order');
 if(!Number.isFinite(o.at)||Math.abs(o.at-Date.now())>6e5)throw bad('Check your device date and time');
 if(!str(o.name,60,2)||!/^03\d{9}$/.test(o.phone||'')||!str(o.city,40,2)||!str(o.addr,300,4)||!str(o.note||'',200))throw bad('Please check your details');
 for(const k in DB.docs)if(k.startsWith('orders/'))for(const x of(DB.docs[k].list||[]))if(x.id===o.id&&!(k==='orders/'+vid&&pl.some(y=>y.id===o.id)))throw bad('Duplicate order');
 if(!Array.isArray(o.items)||!o.items.length||o.items.length>30)throw bad('Invalid items');let sub=0;
 for(const i of o.items){const p=D('products/'+i.id);if(!p||!Number.isInteger(i.q)||i.q<1||i.q>99||i.q>p.stock||i.name!==p.name||!str(i.v||'',60)||i.price!==priceOf(p,i.id))throw bad('Some prices or stock changed. Please refresh the page.');sub+=i.price*i.q}
 const ship=shipFee(sub);if(o.sub!==sub||o.ship!==ship||o.total!==sub+ship)throw bad('Order total does not match. Please refresh the page.');
 const py=o.pay;if(!py||(py.m!=='COD'&&py.m!=='Advance'))throw bad('Invalid payment method');
 if(py.m==='Advance'&&(!['JazzCash','Easypaisa','Bank'].includes(py.via)||!str(py.sn,60,2)||!str(py.tid,60,4)))throw bad('Enter your payment details');
 if(py.m==='COD'&&Object.keys(py).length!==1)throw bad('Invalid payment');return clean}
function vReviews(prev,next){const pl=(prev&&prev.list)||[];if(!next||!Array.isArray(next.list)||next.list.length<pl.length||next.list.length>pl.length+1||next.list.length>10)throw bad('Invalid review');
 pl.forEach((o,i)=>{if(JSON.stringify(o)!==JSON.stringify(next.list[i]))throw bad('Reviews cannot be changed')});
 if(next.list.length===pl.length)return{list:pl};const r=next.list.at(-1);
 if(!r||!/^r[\w]{6,30}$/.test(r.id||'')||!str(r.name,40,2)||!str(r.text,400,5)||!Number.isInteger(r.rating)||r.rating<1||r.rating>5||!Number.isFinite(r.at)||Math.abs(r.at-Date.now())>6e5)throw bad('Invalid review');
 return{list:[...pl,{id:r.id,u:String(r.u||'').slice(0,40),name:r.name,rating:r.rating,text:r.text,at:r.at}]}}
const SENS=['email','wa','jazz','easy','bank','showAcc','advance','ship','freeShip'];
function authzWrite(p,m,data,c){const[col,id]=p.split('/');
 if(col==='products'){if(m==='DELETE'){if(!has(c,'products'))throw bad('Not allowed',403);return null}
  if(m==='PATCH'&&has(c,'orders')&&!has(c,'products')){if(!data||Object.keys(data).join()!=='stock'||!Number.isInteger(data.stock)||data.stock<0)throw bad('Not allowed',403);return {...D(p),stock:data.stock}}
  if(!has(c,'products'))throw bad('Not allowed',403);return vProduct(m==='PATCH'?{...D(p),...data}:data)}
 if(col==='config'){const need={cats:'products',content:'site',store:'site',flash:'deal',reviews:'reviews'}[id];if(!need||!has(c,need)&&!(id==='store'&&c.role==='admin'))throw bad('Not allowed',403);
  const raw=JSON.stringify(data||{});if(raw.length>150000)throw bad('Too large');
  if(id==='cats'){if(!Array.isArray(data.list)||data.list.length>60||!data.list.every(x=>str(x,60,1)))throw bad('Invalid');return{list:data.list}}
  if(id==='flash'){if(!Object.keys(data).length)return{};if(!str(data.id,40,1)||!(+data.price>0)||!(+data.end>Date.now()-1e3)||!D('products/'+data.id))throw bad('Invalid deal');const o={id:data.id,price:+data.price,end:+data.end};if(data.img){if(!IMGOK(data.img))throw bad('Invalid image');o.img=data.img}return o}
  if(id==='store'){if(typeof data!=='object'||Object.values(data).some(v=>typeof v!=='string'||v.length>500))throw bad('Invalid');const o={...data};if(c.role!=='admin')SENS.forEach(k=>{o[k]=(D(p)||{})[k]});return o}
  if(id==='reviews'){if(!Array.isArray(data.list)||!Array.isArray(data.no)||data.list.length>200||data.no.length>2000)throw bad('Invalid');return{list:data.list.map(r=>({id:String(r.id).slice(0,40),u:String(r.u||'').slice(0,40),name:String(r.name).slice(0,40),rating:Math.min(5,Math.max(1,+r.rating|0)),text:String(r.text).slice(0,400),at:+r.at})),no:data.no.map(x=>String(x).slice(0,40))}}
  const t=data.theme;if(t!==undefined&&(typeof t!=='object'||t===null||Array.isArray(t)||Object.entries(t).some(([k,v])=>!['y','k','bg'].includes(k)||!/^#[0-9a-fA-F]{6}$/.test(v))))throw bad('Invalid colours');
  const lim=(x,n)=>x===undefined||(Array.isArray(x)&&x.length<=n&&x.every(y=>y&&typeof y==='object'));if(!lim(data.hero,8)||!lim(data.promos,6)||!lim(data.blog,30)||!lim(data.trust,8)||!lim(data.whyItems,10))throw bad('Too many items');
  const ims=[data.logo,data.why,data.about&&data.about.i,...(data.hero||[]).map(x=>x.i),...(data.promos||[]).map(x=>x.i),...(data.blog||[]).map(x=>x.i)];if(ims.some(u=>u!==undefined&&u!==''&&!IMGOK(u)))throw bad('Invalid image');
  const so=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length<=40&&Object.values(x).every(y=>typeof y==='string'&&y.length<=300);
  if(data.titles!==undefined&&!so(data.titles))throw bad('Invalid headings');
  if(data.pages!==undefined){if(!data.pages||typeof data.pages!=='object'||Array.isArray(data.pages)||Object.keys(data.pages).length>12||!Object.values(data.pages).every(so))throw bad('Invalid page headers');if(Object.values(data.pages).some(x=>x.i!==undefined&&x.i!==''&&!IMGOK(x.i)))throw bad('Invalid image')}
  return data}
 if(col==='status'){if(!has(c,'orders'))throw bad('Not allowed',403);if(m==='DELETE')throw bad('Not allowed',403);const s=['Pending','Confirmed','Processing','Shipped','Delivered','Cancelled'];if(!s.includes(data.s))throw bad('Invalid status');return{s:data.s,paid:!!data.paid,stocked:!!data.stocked}}
 if(col==='orders'){if(id!==c.vid||m!=='PUT')throw bad('Not allowed',403);return vOrders(D(p),data,c.vid)}
 if(col==='reviews'){if(id!==c.vid||m!=='PUT')throw bad('Not allowed',403);return vReviews(D(p),data)}
 throw bad('Not allowed',403)}
function canRead(p,c){const[col,id]=p.split('/');if(col==='products'||col==='status')return true;if(col==='config')return id!=='staff'&&id!=='hidden';
 if(col==='orders')return id===c.vid||has(c,'orders')||has(c,'slips')||has(c,'dash');if(col==='reviews')return id===c.vid||has(c,'reviews');return false}
// ---------- email (minimal SMTP over TLS, Gmail-compatible) ----------
const mailErr=e=>/\b53[0-5]\b/.test(e.message)?'The email service did not accept the sender email or App password. Create a new 16-letter App password and save it again.':/timeout|ENOTFOUND|ECONNREFUSED|ECONNRESET|EAI_AGAIN|CERT/i.test(e.message)?'Could not reach the email server. Check the internet connection and the SMTP host (port 465).':'The email could not be sent ('+e.message+').';
function sendMail(to,subject,text,over){return new Promise((ok,no)=>{const M=over||mailCfg(),E={SMTP_HOST:M.host,SMTP_PORT:M.port,SMTP_USER:M.user,SMTP_PASS:M.pass,MAIL_FROM:M.from,SMTP_STRICT:process.env.SMTP_STRICT};if(!E.SMTP_HOST||!E.SMTP_USER||!E.SMTP_PASS)return no(new Error('smtp'));
 const from=E.MAIL_FROM||E.SMTP_USER,b64=s=>Buffer.from(s).toString('base64'),clean=s=>String(s).replace(/[\r\n]+/g,' ');
 const msg=['From: K Trust Mart <'+clean(from)+'>','To: <'+clean(to)+'>','Subject: '+clean(subject),'Date: '+new Date().toUTCString(),'MIME-Version: 1.0','Content-Type: text/plain; charset=utf-8','',text.replace(/\r?\n/g,'\r\n').replace(/^\./gm,'..')].join('\r\n');
 const seq=[[220,null],[250,'EHLO trustmart'],[334,'AUTH LOGIN'],[334,b64(E.SMTP_USER)],[235,b64(E.SMTP_PASS)],[250,'MAIL FROM:<'+clean(from)+'>'],[250,'RCPT TO:<'+clean(to)+'>'],[354,'DATA'],[250,msg+'\r\n.'],[221,'QUIT']];
 const s=tls.connect({host:E.SMTP_HOST,port:+E.SMTP_PORT||465,servername:E.SMTP_HOST,rejectUnauthorized:E.SMTP_STRICT!=='0'});let buf='',i=0,done=false;const fin=e=>{if(done)return;done=true;clearTimeout(t);s.destroy();e?no(e):ok()},t=setTimeout(()=>fin(new Error('smtp timeout')),20000);
 s.on('error',fin);s.on('data',d=>{buf+=d;let m;while((m=buf.match(/^([\s\S]*?)(\d{3}) [^\n]*\r?\n/))&&!/^\d{3}-/.test(buf.slice(m[1].length,m[1].length+4))){buf=buf.slice(m[0].length);const code=+m[2];if(i>=seq.length)return;if(code!==seq[i][0])return fin(new Error('smtp '+code));i++;if(i===seq.length)return fin();s.write(seq[i][1]+'\r\n')}})})}
// ---------- pages / SEO ----------
const VIEWS=['shop','deals','about','blog','contact','wish','track','cart','done','admin'],PRIV=['wish','track','cart','done','admin'];
const SEO={'':['K Trust Mart | Home Essentials Online in Pakistan','Buy kitchen, bedroom and bathroom essentials online in Pakistan. Cash on Delivery or Advance Payment, daily deals and WhatsApp support.','K Trust Mart: Home Essentials Online in Pakistan','Kitchen accessories, bedroom and bathroom essentials, storage and more. Pay with Cash on Delivery or Advance Payment.'],shop:['Shop Home Essentials | K Trust Mart','Browse cookware, storage, towels, cushions and more. Filter by category and price. Order online with Cash on Delivery anywhere in Pakistan.','Shop Home Essentials','Browse all products by category and price.'],deals:['Deals & Discounts up to 50% OFF | K Trust Mart','Save up to 50% on selected home essentials. Limited-time deals on kitchen, bedroom and bathroom products, delivered across Pakistan.','Deals up to 50% OFF','Limited-time offers on selected home essentials.'],about:['About Us | K Trust Mart','Learn about the store: an online home essentials shop in Pakistan offering Cash on Delivery, Advance Payment and WhatsApp support.','About K Trust Mart','An online home essentials store in Pakistan.'],blog:['Home Tips & Blog | K Trust Mart','Simple tips for organising your kitchen, bedroom and bathroom.','Home Tips','Keep your kitchen organised. A calm bedroom. Bathroom basics.'],contact:['Contact Us | K Trust Mart','Contact us on WhatsApp or by email for product questions and order help.','Contact Us','WhatsApp and email for product questions and order help.']};
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
let SRC='';const TOKEN='https://YOUR-DOMAIN';
function variant(route,origin){const s=SEO[route],pub=!!s,t=s?s[0]:'K Trust Mart',d=s?s[1]:'';let h=SRC.replace('<html lang="en">','<html lang="en" data-routes="path">').replace('<title>','<meta name="kt-server" content="1"><title>');
 const k=h.indexOf('<body>');let head=h.slice(0,k),rest=h.slice(k);head=head.replace(/<title>.*?<\/title>/,'<title>'+esc(t)+'</title>');if(d)head=head.replace(/(<meta name="description" content=")[^"]*"/,'$1'+esc(d)+'"');
 head=head.replace('content="index,follow"','content="'+(pub?'index,follow':'noindex,nofollow')+'"').replace(/(<meta property="og:title" content=")[^"]*"/,'$1'+esc(t)+'"');if(d)head=head.replace(/(<meta property="og:description" content=")[^"]*"/,'$1'+esc(d)+'"');
 head=head.split(TOKEN+'/').join(origin+'/'+(route&&pub?route:'')).split(TOKEN).join(origin);
 head=head.replace(/(<script type="application\/ld\+json" id="ld">)([\s\S]*?)(<\/script>)/,(m,a,b,c)=>a+b.split(origin+'/'+route).join(origin+'/')+c);
 if(s)rest=rest.replace('<main id="app"></main>','<main id="app"><noscript><h1>'+esc(s[2])+'</h1><p>'+esc(s[3])+'</p><p>'+['shop','deals','about','blog','contact'].map(x=>'<a href="/'+x+'">'+esc(SEO[x][2])+'</a>').join(' ')+'</p></noscript></main>');return head+rest}
function loadSrc(){SRC=fs.readFileSync(path.join(PUB,'index.html'),'utf8');const m=SRC.match(/<script>([\s\S]*?)<\/script>/);const h=crypto.createHash('sha256').update(m[1]).digest('base64');
 CSP="default-src 'none'; script-src 'self' 'sha256-"+h+"'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://images.unsplash.com; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'"}
loadSrc();
const origin=req=>SITE||((isHttps(req)||(TRUST&&req.headers['x-forwarded-proto']==='https')?'https':'http')+'://'+(req.headers.host||'localhost'));
// ---------- API ----------
const startSession=(res,c,who)=>{if(c.tok)SESS.delete(c.tok);const now=Date.now(),payload=Buffer.from(JSON.stringify({role:who.role,perms:Array.isArray(who.perms)?who.perms:[],name:String(who.name||'').slice(0,80),iat:now,exp:now+288e5,nonce:crypto.randomBytes(12).toString('hex')})).toString('base64url'),tok=payload+'.'+sign(payload);setC(res,'kt_adm',tok,{ss:'Strict',age:28800})};
async function api(req,res,u,c){const m=req.method,r=u.pathname,ip=ipOf(req);if(!ADM&&fs.existsSync(AF)){ADM=rd(AF,null);if(ADM)SETUP=''}
 if(!rl('a:'+ip,900,60000))throw bad('Too many requests',429);
 if(m!=='GET'){if(req.headers['x-kt']!=='1')throw bad('Forbidden',403);const o=req.headers.origin;if(o){let h;try{h=new URL(o).host}catch(e){h=''}if(h!==req.headers.host)throw bad('Forbidden',403)}if(!rl('w:'+ip,180,60000))throw bad('Too many requests',429)}
 if(r==='/api/me'&&m==='GET')return json(res,200,{vid:c.vid});
 if(r==='/api/v'&&m==='GET')return json(res,200,{v:DB.v});
 if(r==='/api/doc'){const p=u.searchParams.get('p')||'';if(!/^[a-z]+\/[A-Za-z0-9_-]{1,64}$/.test(p))throw bad('Bad path');
  if(m==='GET'){if(!canRead(p,c))throw bad('Not allowed',403);let d=D(p);if(p==='config/store'&&d&&c.role==='visitor'&&d.showAcc!=='1'){d={...d};['jazz','easy','bank'].forEach(k=>delete d[k])}return json(res,200,{exists:d!==undefined,data:d||null})}
  if(!['PUT','PATCH','DELETE'].includes(m))throw bad('Method not allowed',405);const b=m==='DELETE'?{}:await body(req,1500000);if(m!=='DELETE'&&(!b||typeof b.data!=='object'||b.data===null||Array.isArray(b.data)))throw bad('Invalid data');
  const out=authzWrite(p,m,b.data,c);if(m==='DELETE')delete DB.docs[p];else DB.docs[p]=out;save();return json(res,200,{ok:true})}
 if(r==='/api/col'&&m==='GET'){const n=u.searchParams.get('c'),ok=n==='products'||n==='status'||(n==='orders'&&(has(c,'orders')||has(c,'slips')||has(c,'dash')))||(n==='reviews'&&has(c,'reviews'));if(!ok)throw bad('Not allowed',403);
  return json(res,200,{docs:Object.keys(DB.docs).filter(k=>k.startsWith(n+'/')).map(k=>({id:k.slice(n.length+1),data:DB.docs[k]}))})}
 if(r==='/api/upload'&&m==='POST'){if(!has(c,'products')&&!has(c,'site'))throw bad('Not allowed',403);const b=await body(req,3000000),mm=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(b.dataUrl||'');if(!mm)throw bad('Invalid image');const buf=Buffer.from(mm[2],'base64');
  const magic=buf.slice(0,3).equals(Buffer.from([255,216,255]))||buf.slice(0,4).equals(Buffer.from([137,80,78,71]))||(buf.slice(0,4).toString()==='RIFF'&&buf.slice(8,12).toString()==='WEBP');if(!magic||buf.length>2e6)throw bad('Invalid image');
  const ext=buf[0]===255?'jpg':buf[0]===137?'png':'webp',name=crypto.randomBytes(12).toString('hex')+'.'+ext;fs.writeFileSync(path.join(DATA,'uploads',name),buf);return json(res,200,{url:'/uploads/'+name})}
 if(r==='/api/admin/me'&&m==='GET'){if(c.role==='visitor')return json(res,401,{error:'Not logged in'});return json(res,200,{role:c.role,name:c.name,perms:c.role==='admin'?[]:c.perms})}
 if(r==='/api/admin/status'&&m==='GET')return json(res,200,{setup:!ADM,mail:mailOn(),needCode:!isLocal(req),hint:ADM?maskMail(ADM.email):''});
 if(r==='/api/admin/setup'&&m==='POST'){const b=await body(req,4000);if(ADM)throw bad('The owner account already exists.',403);if(!rl('su:'+ip,8,9e5))throw bad('Too many attempts. Try again in 15 minutes.',429);
  if(!isLocal(req)){const x=Buffer.from(String(b.code||'').trim().toUpperCase()),y=Buffer.from(SETUP);if(x.length!==y.length||!crypto.timingSafeEqual(x,y))throw bad('The setup code is not correct. On an online store the code is in the server log, or set SETUP_CODE in the .env file. On your own computer, open http://localhost:3000/admin instead.',403)}
  const em=String(b.email||'').trim();if(!okMail(em))throw bad('Enter a valid email address.');if(!strong(b.password))throw bad('Password needs 10+ characters with letters and numbers.');
  makeAdmin(em,b.password);SETUP='';{const mp=String(b.mailPass||'').replace(/\s+/g,'');if(mp.length>=8&&mp.length<=100&&/@(gmail|googlemail)\.com$/i.test(em))wr(MAILF,{host:'smtp.gmail.com',port:465,user:em.toLowerCase(),pass:mp,from:em.toLowerCase()})}const who={role:'admin',perms:[],name:'Owner'};startSession(res,c,who);return json(res,200,who)}
 if(r==='/api/admin/login'&&m==='POST'){const b=await body(req,4000);if(!ADM)throw bad('No owner account exists yet. Create it first.',503);
  const f=fails.get(ip)||{n:0,until:0};if(f.until>Date.now()||(gfails=gfails.filter(t=>t>Date.now()-36e5)).length>=20)throw bad('Too many attempts. Try again in 15 minutes.',429);
  const user=String(b.user||'').trim().toLowerCase().slice(0,120),pw=String(b.password||'').slice(0,200);let who=null;
  if(user===ADM.email){if(chk(pw,ADM))who={role:'admin',perms:[],name:'Owner'}}else{const s=(ADM.staff||[]).find(x=>x.name.toLowerCase()===user);if(chk(pw,s))who={role:'staff',perms:s.perms,name:s.name};else if(!s)chk(pw,null)}
  if(!who){f.n++;gfails.push(Date.now());if(f.n>=5){f.until=Date.now()+9e5;f.n=0}fails.set(ip,f);throw bad('Wrong email/name or password',401)}
  fails.delete(ip);startSession(res,c,who);return json(res,200,who)}
 if(r==='/api/admin/logout'&&m==='POST'){if(c.tok)SESS.delete(c.tok);saveSess();setC(res,'kt_adm','',{ss:'Strict',age:0});return json(res,200,{ok:true})}
 if(r==='/api/admin/reset/request'&&m==='POST'){const b=await body(req,2000);if(!ADM)throw bad('No owner account exists yet. Create it first.',503);if(!rl('rr:'+ip,6,36e5)||!rl('rr:all',12,36e5))throw bad('Too many requests. Try again later.',429);
  if(!mailOn())throw bad('Email sending is not set up yet, so no code can be sent. On the computer that runs the store, open the store folder in a terminal and run:  node server.js reset-password',503);
  if(String(b.email||'').trim().toLowerCase()===ADM.email){const code=String(crypto.randomInt(0,1e6)).padStart(6,'0');ADM.reset={hash:crypto.createHmac('sha256',SECRET).update(code).digest('hex'),exp:Date.now()+6e5,tries:0};saveAdm();
   try{await sendMail(ADM.email,'K Trust Mart admin password reset code','Your password reset code is: '+code+'\n\nIt is valid for 10 minutes and can be used once.\nIf you did not ask for this, ignore this email. Your password has not changed.')}catch(e){console.log('Reset email failed:',e.message);ADM.reset=null;saveAdm();throw bad(mailErr(e),502)}}
  return json(res,200,{ok:true,message:'If this is the owner email, a code has been sent to it.'})}
 if(r==='/api/admin/reset/confirm'&&m==='POST'){const b=await body(req,3000);if(!ADM)throw bad('No owner account exists yet. Create it first.',503);if(!rl('rc:'+ip,10,36e5))throw bad('Too many attempts. Try again later.',429);
  const e=String(b.email||'').trim().toLowerCase(),code=String(b.code||'').replace(/\D/g,''),R=ADM.reset;
  if(e!==ADM.email||!R||R.exp<Date.now()||R.tries>=5)throw bad('The code is wrong or expired. Ask for a new code.',400);R.tries++;saveAdm();
  const h=crypto.createHmac('sha256',SECRET).update(code).digest('hex');if(code.length!==6||!crypto.timingSafeEqual(Buffer.from(h),Buffer.from(R.hash)))throw bad('The code is wrong or expired. Ask for a new code.',400);
  if(!strong(b.password))throw bad('New password needs 10+ characters with letters and numbers.');Object.assign(ADM,mk(b.password));ADM.reset=null;saveAdm();SESS.clear();
  sendMail(ADM.email,'K Trust Mart admin password was changed','The admin password of your store was just changed using a reset code. If this was not you, contact your developer immediately.').catch(()=>{});const who={role:'admin',perms:[],name:'Owner'};startSession(res,c,who);return json(res,200,{ok:true,...who})}
 if(r.startsWith('/api/admin/')&&c.role!=='admin')throw bad(c.role==='visitor'?'Not logged in':'Owner only',c.role==='visitor'?401:403);
 if(r==='/api/admin/mail'&&m==='GET'){const M=mailCfg();return json(res,200,{owner:ADM.email,host:M.host||'smtp.gmail.com',port:M.port,user:M.user||ADM.email,set:!!M.pass})}
 if(r==='/api/admin/mail'&&m==='POST'){const b=await body(req,3000),M=mailCfg(),host=String(b.host||'').trim().toLowerCase(),user=String(b.user||'').trim().toLowerCase(),port=+b.port||465,pass=String(b.pass||'').replace(/\s+/g,'');
  if(!/^[a-z0-9.-]{3,100}$/.test(host)||!okMail(user))throw bad('Enter a valid sender email and SMTP host.');if(port!==465)throw bad('Only port 465 (secure SMTP) is supported.');
  if(pass&&(pass.length<8||pass.length>100))throw bad('The App password looks wrong.');wr(MAILF,{host,port,user,from:user,pass:pass||M.pass||''});return json(res,200,{ok:true})}
 if(r==='/api/admin/mail/test'&&m==='POST'){if(!mailOn())throw bad('Save the sender email and App password first.');if(!rl('mt:'+ip,6,36e5))throw bad('Too many tests. Try again later.',429);try{await sendMail(ADM.email,'K Trust Mart test email','This is a test. Your password reset codes will arrive in this inbox.')}catch(e){throw bad(mailErr(e),502)}return json(res,200,{ok:true,to:ADM.email})}
 if(r==='/api/admin/password'&&m==='POST'){const b=await body(req,3000);if(!chk(b.current,ADM))throw bad('Current password is not correct',403);if(!strong(b.password))throw bad('New password needs 10+ characters with letters and numbers.');Object.assign(ADM,mk(b.password));saveAdm();for(const[k,s]of SESS)if(k!==c.tok)SESS.delete(k);saveSess();return json(res,200,{ok:true})}
 if(r==='/api/admin/staff'){if(m==='GET')return json(res,200,{list:(ADM.staff||[]).map(s=>({id:s.id,name:s.name,perms:s.perms}))});
  if(m==='POST'){const b=await body(req,3000),P=['dash','orders','slips','products','site','deal','reviews'];if((ADM.staff||[]).length>=10)throw bad('Maximum 10 staff');if(!str(b.name,40,2)||/@/.test(b.name)||b.name.toLowerCase()===ADM.email||(ADM.staff||[]).some(s=>s.name.toLowerCase()===b.name.toLowerCase()))throw bad('Choose a different name');if(!strong(b.password))throw bad('Staff password needs 10+ characters with letters and numbers.');const pm=(b.perms||[]).filter(x=>P.includes(x));if(!pm.length)throw bad('Choose at least one permission');
   (ADM.staff=ADM.staff||[]).push({id:'u'+Date.now(),name:b.name.trim(),perms:pm,...mk(b.password)});saveAdm();return json(res,200,{ok:true})}
  if(m==='DELETE'){const id=u.searchParams.get('id');const s=(ADM.staff||[]).find(x=>x.id===id);ADM.staff=(ADM.staff||[]).filter(x=>x.id!==id);saveAdm();for(const[k,v]of SESS)if(v.role==='staff'&&s&&v.name===s.name)SESS.delete(k);saveSess();return json(res,200,{ok:true})}}
 if(r==='/api/admin/backup'&&m==='GET')return send(res,200,JSON.stringify(DB),'application/json',{'Content-Disposition':'attachment; filename="k-trust-mart-backup.json"'});
 throw bad('Not found',404)}
// ---------- server ----------
const srv=http.createServer(async(req,res)=>{try{res._sec=isHttps(req);const u=new URL(req.url,'http://x'),p=u.pathname.replace(/\/+$/,'')||'/';
 if(p.startsWith('/api/'))return await runWithBlobState(req,res,()=>api(req,res,u,ctxOf(req,res)));
 if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,'Method not allowed','text/plain');
 const up=/^\/uploads\/([a-f0-9]{24}\.(jpg|png|webp))$/.exec(p);if(up){const f=path.join(DATA,'uploads',up[1]);if(!fs.existsSync(f)&&blobGet&&process.env.BLOB_READ_WRITE_TOKEN){const item=await blobGet(BLOB_PREFIX+'/uploads/'+up[1],{access:'private'});if(item&&item.statusCode===200)fs.writeFileSync(f,Buffer.from(await new Response(item.stream).arrayBuffer()),{mode:0o600})}if(!fs.existsSync(f))return send(res,404,'Not found','text/plain');hdr(res,{'Content-Type':MIME['.'+up[2]],'Cache-Control':'public, max-age=31536000, immutable'});return res.end(fs.readFileSync(f))}
 const o=origin(req);
 if(p==='/robots.txt')return send(res,200,'User-agent: *\nAllow: /\n'+PRIV.map(x=>'Disallow: /'+x).join('\n')+'\nDisallow: /api/\n\nSitemap: '+o+'/sitemap.xml\n','text/plain; charset=utf-8',{'Cache-Control':'public, max-age=3600'});
 if(p==='/sitemap.xml')return send(res,200,'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+['',...Object.keys(SEO).filter(x=>x)].map(x=>`  <url><loc>${o}/${x}</loc><changefreq>weekly</changefreq><priority>${x?'0.8':'1.0'}</priority></url>`).join('\n')+'\n</urlset>\n','application/xml',{'Cache-Control':'public, max-age=3600'});
 const route=p==='/'||p==='/index.html'?'':p.slice(1);
 if(route===''||SEO[route]||VIEWS.includes(route)){const h=variant(route,o);return send(res,200,req.method==='HEAD'?'':h,MIME['.html'],{'Cache-Control':'no-cache',...(PRIV.includes(route)?{'X-Robots-Tag':'noindex, nofollow'}:{})})}
 send(res,404,'<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Page not found | K Trust Mart</title><body style="font-family:system-ui;text-align:center;padding:60px"><h1>Page not found</h1><p><a href="/">Go to the home page</a></p>',MIME['.html'])
}catch(e){const s=e.status||500;if(s===500)console.log('Error:',e.message);try{json(res,s,{error:s===500?'Server error':e.message})}catch(x){}}});
module.exports=(req,res)=>srv.emit('request',req,res);
if(require.main===module)srv.listen(PORT,process.env.HOST||'0.0.0.0',()=>{const mail=mailOn();
 console.log('\n==============================================\n K Trust Mart is running:  http://localhost:'+PORT+(SITE?'   ('+SITE+')':'')+'\n Admin login:              http://localhost:'+PORT+'/admin\n Your data folder:         '+DATA+'\n   (keep it safe; updating the app never touches it)\n Owner account:           '+(ADM?'ready ('+ADM.email+')':'NOT CREATED YET')+'\n Password-reset email:     '+(mail?'configured':'not configured (see README step 3)')+'\n==============================================');
 if(!ADM)console.log('\n >>> FIRST TIME: open  http://localhost:'+PORT+'/admin  and create your owner account.\n >>> Your SETUP CODE is:  '+SETUP+'\n >>> (On THIS computer, http://localhost:'+PORT+'/admin needs NO code. The code is needed only when you open the store from the internet.)\n')});
