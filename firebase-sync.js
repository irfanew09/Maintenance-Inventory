(function(){
 'use strict';
 const FIREBASE_CONFIG={
  apiKey:'AIzaSyB18-5KeRXB4VUJhZ2bsDH0hbGui8DTyQQ',
  authDomain:'mims-database.firebaseapp.com',
  databaseURL:'https://mims-database-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId:'mims-database',
  storageBucket:'mims-database.firebasestorage.app',
  messagingSenderId:'934188939152',
  appId:'1:934188939152:web:60ac046279293cda616515'
 };
 const ROOT='mims';
 const COLS=['items','tx','reqs','reqForms','reqArchive','opnames','pics','images'];
 const DESC={reqForms:true,reqArchive:true};      // koleksi yang memakai unshift (terbaru di depan)
 const NESTED=['reqForms','reqArchive'];          // record yang punya array items di dalamnya
 const SDK='https://www.gstatic.com/firebasejs/10.8.0/';
 /* Update 41: koleksi "images" (gambar base64, paling berat) TIDAK ikut sinkron awal. Ia diunduh belakangan (setelah data utama
    siap dan aplikasi sudah bisa dipakai). Selama belum siap, images dilewati oleh semua langkah sinkron (cols()). Gambar lokal
    tetap tampil karena sudah ada di S.images dari IndexedDB. */
 const LAZY=['images'];
 let imgReady=false, imgStarted=false;
 const MAINC=COLS.filter(c=>!LAZY.includes(c));   // koleksi utama: satu-satunya yang diproses jalur snapshot utama (onSnap)
 const cols=()=>imgReady?COLS:MAINC;                // koleksi yang boleh DIKIRIM ke Firebase (images ikut setelah siap)
 const DIRTY_KEY='mims_fb_dirty', DEV_KEY='mims_fb_device', BASE_KEY='mims_fb_base_v1';

 let fb=null, db=null, auth=null;   // modul SDK & instance Firebase
 let bootDone=false;                // true setelah boot aplikasi selesai (mimsFbStart dipanggil)
 let ready=false;                   // true setelah sinkron awal selesai
 let hasBase=false;                 // true bila base tersimpan dari sesi sebelumnya
 let connected=false, errMsg='';
 let lastP=null;                    // snapshot Firebase terakhir (sudah diurai)
 const base={}, seq={}, rewrite={}; // base[c]: Map kunci->hash | seq[c]: Map kunci->nomor urut | rewrite[c]: tulis ulang node (migrasi)
 COLS.forEach(c=>{base[c]=new Map();seq[c]=new Map();rewrite[c]=false});
 let timer=null, baseTimer=null, pushing=false, again=false, renderWait=false, savingRemote=false;

 /* ---------- Util ---------- */
 const clone=x=>JSON.parse(JSON.stringify(x));
 const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
 const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
 const lsDel=k=>{try{localStorage.removeItem(k)}catch(e){}};
 function deviceId(){let d=lsGet(DEV_KEY);if(!d){d='dev-'+Math.random().toString(36).slice(2,8);lsSet(DEV_KEY,d)}return d}

 /** Firebase menyimpan array sebagai objek berindeks dan membuang nilai kosong; ini mengembalikannya menjadi array. */
 function arr(v){
  if(Array.isArray(v))return v.filter(x=>x!=null);
  if(v&&typeof v==='object')return Object.keys(v).sort((a,b)=>a-b).map(k=>v[k]).filter(x=>x!=null);
  return [];
 }

 /** Bentuk teks stabil: kunci diurutkan; null, array kosong, dan objek kosong diabaikan (Firebase membuangnya). */
 function canon(v){
  if(Array.isArray(v))return '['+v.map(canon).join(',')+']';
  if(v&&typeof v==='object'){
   const ks=Object.keys(v).filter(k=>{
    const x=v[k];
    if(x===undefined||x===null)return false;
    if(Array.isArray(x))return x.length>0;
    if(typeof x==='object')return Object.keys(x).length>0;
    return true;
   }).sort();
   return '{'+ks.map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}';
  }
  return JSON.stringify(v===undefined?null:v);
 }

 /** Hash 53-bit (cyrb53) dari teks; dipakai membandingkan record tanpa menyimpan isinya. */
 function hash(s){
  let h1=0xdeadbeef,h2=0x41c6ce57;
  for(let i=0,ch;i<s.length;i++){ch=s.charCodeAt(i);h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677)}
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
  h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
  return (4294967296*(2097151&h2)+(h1>>>0)).toString(36);
 }
 const rawHash=rec=>hash(canon(rec));
 /* Update 41: hash record di-cache per objek. Selama JSON record tidak berubah, hash lama dipakai (JSON.stringify native jauh lebih
    cepat daripada canon()+hash() berbasis JS). Nilai hash TIDAK berubah, jadi base tersimpan dari sesi lama tetap cocok. */
 const hashCache=new WeakMap();
 const recHash=rec=>{
  let j;
  try{j=JSON.stringify(rec)}catch(e){return rawHash(rec)}
  const c=hashCache.get(rec);
  if(c&&c.j===j)return c.h;
  const h=rawHash(rec);
  hashCache.set(rec,{j,h});
  return h;
 };

 /** Kunci node Firebase dari id record: awalan "k" + id (karakter terlarang . $ # [ ] / % di-encode). */
 const encKey=id=>'k'+String(id).replace(/[.$#\[\]\/%]/g,ch=>'%'+ch.charCodeAt(0).toString(16).toUpperCase());
 const newId=()=>(typeof uid==='function'?uid():Math.random().toString(36).slice(2,9));

 /* ---------- Lencana status di sidebar ---------- */
 function refreshStatus(){
  const el=document.getElementById('fbStatus');
  if(!el)return;
  let t,c;
  if(errMsg){t='⚠️ Firebase: '+errMsg;c='var(--er)'}
  else if(!bootDone||!fb){t='☁️ Firebase: menghubungkan…';c='var(--mt)'}
  else if(!connected){t='☁️ Offline (tersimpan lokal)';c='var(--wa)'}
  else if(!ready||pushing||lsGet(DIRTY_KEY)==='1'){t='☁️ Menyinkronkan…';c='var(--wa)'}
  else{t='☁️ Firebase: tersinkron';c='var(--ok)'}
  el.textContent=t;el.style.color=c;el.title=(errMsg||'Sinkronisasi Firebase Realtime Database')+' - klik untuk diagnosa';
 }

 /* ---------- Tampilan ---------- */
 /** True bila pengguna sedang mengisi form (jangan gambar ulang agar isian tidak hilang). */
 function formBusy(){
  const app=document.getElementById('app');
  if(!app)return false;
  const a=document.activeElement;
  if(a&&app.contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return true;
  if(['in','out','req','opname','master','pic'].includes(V)){
   return [...app.querySelectorAll('input:not([type=checkbox]):not([type=radio]),textarea')].some(x=>String(x.value||'').trim()!=='');
  }
  return false;
 }
 function refreshUI(){
  if(typeof currentUser==='undefined'||!currentUser)return;
  try{renderNav()}catch(e){}
  if(formBusy()){
   if(!renderWait){
    renderWait=true;
    const iv=setInterval(()=>{
     if(!currentUser){clearInterval(iv);renderWait=false;return}
     if(!formBusy()){clearInterval(iv);renderWait=false;try{render()}catch(e){console.error(e)}}
    },1500);
   }
   return;
  }
  try{render()}catch(e){console.error('[MIMS] Gagal menggambar ulang:',e)}
 }

 /* ---------- Penyimpanan base & cadangan (IndexedDB) ---------- */
 function backup(prefix,obj){
  try{dataPut(JSON.stringify(obj),prefix+Date.now()).catch(e=>console.error('[MIMS] Cadangan gagal:',e))}catch(e){}
 }
 /** Membaca base tersimpan; null bila tidak ada/rusak. */
 function baseGet(){
  return dataDb().then(d=>new Promise((res,rej)=>{
   const q=d.transaction(DATA_STORE,'readonly').objectStore(DATA_STORE).get(BASE_KEY);
   q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);
  })).then(raw=>{
   try{const o=typeof raw==='string'?JSON.parse(raw):raw;return o&&o.v===1&&o.cols?o:null}catch(e){return null}
  }).catch(()=>null);
 }
 /** Menyimpan base lewat antrean penulisan yang sama dengan save() agar urutannya benar. */
 function scheduleSaveBase(){
  clearTimeout(baseTimer);
  baseTimer=setTimeout(()=>{
   const cols={};COLS.forEach(c=>{cols[c]=Object.fromEntries(base[c])});
   const json=JSON.stringify({v:1,cols});
   try{saveChain=saveChain.then(()=>dataPut(json,BASE_KEY)).catch(e=>console.error('[MIMS] Gagal menyimpan base sinkron:',e))}catch(e){}
  },800);
 }

 /* ---------- Peta record ---------- */
 /** Peta kunci -> {rec,h} dari S[c]. Record tanpa id / id ganda diberi id baru. */
 function localMap(c){
  const m=new Map(), seen=new Set();
  (S[c]||[]).forEach(rec=>{
   if(!rec||typeof rec!=='object')return;
   let id=rec.id;
   if(id==null||id===''||seen.has(String(id))){id=rec.id=newId()}
   seen.add(String(id));
   m.set(encKey(id),{rec,h:recHash(rec)});
  });
  return m;
 }

 /** Mengurai isi Firebase menjadi peta per koleksi; mengenali format lama (array) untuk migrasi. */
 function parseRemote(v){
  const maps={}, legacy={};
  COLS.forEach(c=>{
   const node=v&&v[c], m=new Map();
   const isLegacy=Array.isArray(node)||!!(node&&typeof node==='object'&&Object.keys(node).some(k=>k[0]!=='k'));
   legacy[c]=isLegacy;
   if(node&&typeof node==='object'){
    let list;
    if(isLegacy){const a=arr(node);list=a.map((rec,idx)=>[rec,DESC[c]?a.length-idx:idx+1])}
    else list=Object.keys(node).map(k=>[node[k],Number(node[k]&&node[k]._i)||0]);
    list.forEach(([r,i])=>{
     if(!r||typeof r!=='object'||r.id==null||r.id==='')return;
     const rec=Object.assign({},r);delete rec._i;   // Update 41: salinan dangkal (cukup; snapshot dipakai ulang oleh gerbang koleksi)
     if(NESTED.includes(c))rec.items=arr(rec.items).map(x=>(x&&x.parts!==undefined)?{...x,parts:arr(x.parts)}:x);
     m.set(encKey(rec.id),{rec,h:rawHash(rec),i});
    });
   }
   maps[c]=m;
  });
  return {maps,legacy};
 }

 /** Memberi nomor urut pada record lokal yang belum punya (urutan sesuai posisi di array). */
 function ensureSeq(c,L){
  let mx=0;seq[c].forEach(v=>{if(v>mx)mx=v});
  const ks=[...L.keys()];if(DESC[c])ks.reverse();
  ks.forEach(k=>{if(!seq[c].has(k))seq[c].set(k,++mx)});
 }

 /** Menyusun ulang S[c] dari peta L menurut nomor urut (koleksi DESC: terbaru di depan). */
 function rebuild(c,L){
  ensureSeq(c,L);
  const ents=[...L.entries()];
  ents.sort((a,b)=>{
   const d=(seq[c].get(a[0])||0)-(seq[c].get(b[0])||0);
   return d!==0?(DESC[c]?-d:d):(a[0]<b[0]?-1:1);
  });
  S[c]=ents.map(e=>e[1].rec);
 }

 /** True bila isi lokal berbeda dari Firebase. */
 function differs(P,cs=MAINC){
  return cs.some(c=>{
   const L=localMap(c),R=P.maps[c];
   if(L.size!==R.size)return true;
   for(const [k,v] of L){const r=R.get(k);if(!r||r.h!==v.h)return true}
   return false;
  });
 }

 /* ---------- Merge tiga arah ---------- */
 const CORE_GUARD=['items','tx','pics']; // koleksi inti permanen (bukan antrean kerja sementara seperti reqs / reqForms)
 const r3n=n=>Math.round((Number(n)||0)*1000)/1000;
 const txSignedQty=t=>{
  if(!t||t.isInit)return 0;
  const q=Number(t.qty)||0;
  if(!q)return 0;
  return t.type==='in'?q:(t.type==='out'?-q:0);
 };

 /** Merapikan nomor dokumen PR (PR-MNT/YYYYMMDD/NN) yang bentrok akibat pembuatan PR bersamaan di beberapa perangkat. */
 function dedupePrDocNos(){
  const arch=Array.isArray(S.reqArchive)?S.reqArchive:[];
  const forms=Array.isArray(S.reqForms)?S.reqForms:[];
  const all=[...arch,...forms].filter(f=>f&&f.docNo);
  if(all.length<2)return false;
  const counts=new Map();
  all.forEach(f=>{const d=String(f.docNo);counts.set(d,(counts.get(d)||0)+1)});
  if(![...counts.values()].some(n=>n>1))return false;
  const archSet=new Set(arch);
  const ordered=[...all].sort((a,b)=>{
   const ia=archSet.has(a)?0:1, ib=archSet.has(b)?0:1;
   if(ia!==ib)return ia-ib;
   const ta=String(a.date||'')+' '+String(a.time||''), tb=String(b.date||'')+' '+String(b.time||'');
   if(ta!==tb)return ta<tb?-1:1;
   return String(a.id||'')<String(b.id||'')?-1:(String(a.id||'')>String(b.id||'')?1:0);
  });
  const used=new Set([...counts.entries()].filter(([,n])=>n===1).map(([d])=>d));
  const kept=new Set();
  let changed=false;
  ordered.forEach(f=>{
   const cur=String(f.docNo);
   if(counts.get(cur)===1)return;
   if(!kept.has(cur)){kept.add(cur);used.add(cur);return}
   const m=cur.match(/^(PR-MNT\/\d{8}\/)(\d+)$/);
   let next='';
   if(m){
    let n=(parseInt(m[2],10)||0)+1;
    const pad=Math.max(2,m[2].length);
    next=m[1]+String(n).padStart(pad,'0');
    while(used.has(next)){n++;next=m[1]+String(n).padStart(pad,'0')}
   }else{
    let n=2;
    next=cur+'-'+n;
    while(used.has(next)){n++;next=cur+'-'+n}
   }
   const oldDoc=f.docNo;
   f.docNo=next;
   used.add(next);
   changed=true;
   if(Array.isArray(S.tx)&&Array.isArray(f.items)){
    const txIds=new Set();
    f.items.forEach(x=>{
     if(x&&x.txId)txIds.add(x.txId);
     if(x&&Array.isArray(x.parts))x.parts.forEach(p=>{if(p&&p.txId)txIds.add(p.txId)});
    });
    if(txIds.size){
     S.tx.forEach(t=>{if(t&&txIds.has(t.id)&&typeof t.note==='string'&&t.note.includes(oldDoc))t.note=t.note.replace(oldDoc,next)});
    }
   }
  });
  return changed;
 }

 /** Menggabungkan snapshot Firebase ke S per record. Hasil: {adopted, pushNeeded}. */
 function merge(P,cs=MAINC,canReconcileStock=true){
  let adopted=false, pushNeeded=false;
  const itemLocalChanged=new Set();
  const remoteTxDelta=new Map();
  cs.forEach(c=>{
   const R=P.maps[c], L=localMap(c), B=base[c];
   R.forEach((r,k)=>{seq[c].set(k,r.i)});
   const keys=new Set([...R.keys(),...L.keys(),...B.keys()]);
   const take=[];
   keys.forEach(k=>{
    const b=B.get(k), l=L.has(k)?L.get(k).h:undefined, r=R.has(k)?R.get(k).h:undefined;
    const lc=l!==b, rc=r!==b;
    if(!lc&&rc)take.push(k);                              // hanya Firebase berubah
    else if(lc&&!rc)pushNeeded=true;                      // hanya lokal berubah
    else if(lc&&rc){                                      // keduanya berubah
     if(l===r){if(l===undefined)B.delete(k);else B.set(k,l)}   // hasilnya sama
     else pushNeeded=true;                                // beda: lokal menang (stok direkonsiliasi di bawah)
    }
    if(c==='items'&&lc&&L.has(k))itemLocalChanged.add(k);
   });
   if(take.length){
    take.forEach(k=>{
     const r=R.get(k);
     if(c==='tx'&&canReconcileStock){
      const oldTx=L.has(k)?L.get(k).rec:null;
      const newTx=r?r.rec:null;
      if(oldTx){
       const d=-txSignedQty(oldTx);
       if(d&&oldTx.item)remoteTxDelta.set(oldTx.item,r3n((remoteTxDelta.get(oldTx.item)||0)+d));
      }
      if(newTx){
       const d=txSignedQty(newTx);
       if(d&&newTx.item)remoteTxDelta.set(newTx.item,r3n((remoteTxDelta.get(newTx.item)||0)+d));
      }
     }
     if(r){L.set(k,{rec:clone(r.rec),h:r.h});B.set(k,r.h)}
     else{L.delete(k);B.delete(k);seq[c].delete(k)}
    });
    rebuild(c,L);
    adopted=true;
   }
  });
  // Rekonsiliasi stok: bila suatu barang juga berubah di lokal, terapkan selisih transaksi baru/batal dari perangkat lain agar mutasi stok tidak saling menimpa.
  if(canReconcileStock&&remoteTxDelta.size&&itemLocalChanged.size&&Array.isArray(S.items)){
   remoteTxDelta.forEach((delta,itemId)=>{
    if(!delta)return;
    if(!itemLocalChanged.has(encKey(itemId)))return;
    const it=S.items.find(x=>String(x.id)===String(itemId));
    if(!it)return;
    it.stock=Math.max(0,r3n((Number(it.stock)||0)+delta));
    adopted=true;
    pushNeeded=true;
   });
  }
  // Rekonsiliasi nomor dokumen Form PR bila dua perangkat membuat nomor urut yang sama secara bersamaan.
  if(cs.includes('reqForms')&&dedupePrDocNos()){
   adopted=true;
   pushNeeded=true;
  }
  return {adopted,pushNeeded};
 }

 /** Persiapan sinkron awal: menyiapkan base agar merge menghasilkan perilaku yang aman. */
 function prepareFirst(P,cs=MAINC){
  const rEmpty=!cs.some(c=>P.maps[c].size>0);
  cs.forEach(c=>{if(P.legacy[c])rewrite[c]=true});
  if(hasBase){
   // Penjaga: bila data lokal tampak hilang karena kerusakan penyimpanan (bukan perubahan sengaja / antrean sementara), pulihkan dari Firebase.
   if(lsGet(DIRTY_KEY)!=='1'){
    cs.forEach(c=>{
     if(!CORE_GUARD.includes(c))return;
     const L=localMap(c),B=base[c];let miss=0;
     B.forEach((h,k)=>{if(!L.has(k))miss++});
     if(B.size>=10&&miss/B.size>0.5){
      L.forEach((v,k)=>B.set(k,v.h));B.forEach((h,k)=>{if(!L.has(k))B.delete(k)});
      try{toast('Data lokal tidak lengkap, dipulihkan dari Firebase')}catch(e){}
     }
    });
   }
   return;
  }
  if(rEmpty)return;                                   // Firebase kosong: semua data lokal dianggap baru -> diunggah
  if(lsGet(DIRTY_KEY)==='1'){
   backup('cadangan_firebase_',{maps:Object.fromEntries(cs.map(c=>[c,[...P.maps[c].values()].map(x=>x.rec)]))});
   cs.forEach(c=>{const L=localMap(c);P.maps[c].forEach((r,k)=>{if(L.has(k))base[c].set(k,r.h)})});   // lokal menang untuk record yang sama
  }else{
   if(differs(P,cs))backup('cadangan_sebelum_sync_',cs===MAINC?{items:S.items,tx:S.tx,reqs:S.reqs,reqForms:S.reqForms,reqArchive:S.reqArchive,opnames:S.opnames,pics:S.pics,images:S.images,meta:S.meta}:Object.fromEntries(cs.map(c=>[c,S[c]])));   // putaran images: cadangkan koleksinya saja
   cs.forEach(c=>{localMap(c).forEach((v,k)=>base[c].set(k,v.h))});                                  // lokal dianggap tidak berubah -> Firebase menang
  }
 }

 /** Payload lama (mims/payload) berisi data MIMS yang valid? */
 const validPayload=v=>!!(v&&typeof v==='object'&&Array.isArray(v.items)&&Array.isArray(v.tx));

 function saveRemote(){
  savingRemote=true;
  try{save({fromRemote:true})}finally{savingRemote=false}
 }

 function onSnap(snap){
  errMsg='';
  const raw=snap.val();
  let P=parseRemote(raw), fromPayload=false;
  const first=!ready;
  const canReconcile=hasBase||!first;
  if(first&&!hasBase&&!MAINC.some(c=>P.maps[c].size>0)&&raw&&validPayload(raw.payload)){
   P=parseRemote(raw.payload);fromPayload=true;       // migrasi dari mims/payload
   MAINC.forEach(c=>{rewrite[c]=true});               // tulis koleksi utama ke format per-record (images menyusul lewat jalurnya)
  }
  lastP=P;
  if(first){prepareFirst(P);ready=true}
  if(first)dlog('Sinkron awal','snapshot pertama diterima');
  const r=merge(P,MAINC,canReconcile);
  if(r.adopted){saveRemote();refreshUI();if(!first)try{toast('Data diperbarui dari perangkat lain')}catch(e){}}
  if(fromPayload)try{toast('Data dari mims/payload dipindahkan ke format per-record')}catch(e){}
  if(r.pushNeeded||cols().some(c=>rewrite[c]))schedulePush(first?0:400);
  scheduleSaveBase();
  refreshStatus();
  if(first)startImagesLater();   // Update 41: gambar diunduh setelah data utama siap
 }
 /* Optimasi B: snapshot pertama langsung diproses; event berikutnya yang datang berdekatan
    digabung (hanya yang terakhir diproses setelah 300 ms) sehingga parse+merge seluruh data tidak diulang-ulang. */
 let snapTimer=null, latestSnap=null;
 function onSnapDebounced(snap){
  if(!ready){onSnap(snap);return}
  latestSnap=snap;
  clearTimeout(snapTimer);
  snapTimer=setTimeout(()=>{const s=latestSnap;latestSnap=null;if(s)onSnap(s)},300);
 }
 function onErr(e){
  console.error('[MIMS] Gagal membaca Firebase:',e);
  dlog('Baca data','GAGAL - '+((e&&(e.code||e.message))||e));
  errMsg=(e&&/permission/i.test(String(e.message||e.code)))?'akses ditolak (periksa Rules)':'gagal membaca data';
  refreshStatus();
 }

 /* ---------- MIMS -> Firebase ---------- */
 function schedulePush(ms){clearTimeout(timer);timer=setTimeout(doPush,ms)}
 const withSeq=(rec,i)=>{const o=clone(rec);o._i=i;return o};

 /** Menyusun update atomik berisi record yang berbeda dari base. sent = [koleksi, kunci, hash|undefined]. */
 function buildUpdates(){
  const updates={}, sent=[];
  cols().forEach(c=>{
   const L=localMap(c), B=base[c];
   ensureSeq(c,L);
   const bulk=rewrite[c]||(B.size===0&&L.size>=50&&lastP&&lastP.maps[c].size===0);
   if(bulk){                                          // tulis seluruh node sekaligus (migrasi / unggah awal besar)
    const obj={};
    L.forEach((v,k)=>{obj[k]=withSeq(v.rec,seq[c].get(k));sent.push([c,k,v.h])});
    B.forEach((h,k)=>{if(!L.has(k))sent.push([c,k,undefined])});
    updates[ROOT+'/'+c]=Object.keys(obj).length?obj:null;
    return;
   }
   L.forEach((v,k)=>{
    if(v.h!==B.get(k)){updates[ROOT+'/'+c+'/'+k]=withSeq(v.rec,seq[c].get(k));sent.push([c,k,v.h])}
   });
   B.forEach((h,k)=>{
    if(!L.has(k)){updates[ROOT+'/'+c+'/'+k]=null;sent.push([c,k,undefined])}
   });
  });
  return {updates,sent};
 }

 async function doPush(){
  if(!ready||!db)return;
  if(pushing){again=true;return}
  const cs=cols();                                    // Update 41: koleksi yang ikut dikirim pada putaran ini
  const {updates,sent}=buildUpdates();
  if(!sent.length){if(imgReady)lsDel(DIRTY_KEY);refreshStatus();return}
  pushing=true;refreshStatus();
  try{
   await fb.update(fb.ref(db),updates);
   // Optimasi A: info _sync ditulis di luar node "mims" (yang didengarkan onValue) agar tidak memicu onSnap ulang.
   // Dipisah & dibungkus catch supaya bila Rules mims_meta belum diizinkan, sinkron data utama tidak ikut gagal.
   fb.update(fb.ref(db),{'mims_meta/_sync':{at:fb.serverTimestamp(),by:(typeof currentUser!=='undefined'&&currentUser)||'-',device:deviceId()}}).catch(()=>{});
   sent.forEach(([c,k,h])=>{if(h===undefined)base[c].delete(k);else base[c].set(k,h)});
   cs.forEach(c=>{rewrite[c]=false});
   errMsg='';
  }catch(e){
   console.error('[MIMS] Gagal mengirim ke Firebase:',e);
   dlog('Kirim data','GAGAL - '+((e&&(e.code||e.message))||e));
   errMsg=(e&&/permission/i.test(String(e.message||e.code)))?'akses ditolak (periksa Rules)':'gagal mengirim data';
   pushing=false;refreshStatus();
   schedulePush(15000);                              // coba lagi
   return;
  }
  pushing=false;
  scheduleSaveBase();
  // Optimasi C: tidak lagi memanggil buildUpdates() kedua kali (hash ulang seluruh record). Perubahan saat push ditangkap flag "again".
  if(again){again=false;schedulePush(0);return}
  lsDel(DIRTY_KEY);
  refreshStatus();
 }

 /** Dipanggil save() setiap data berubah. */
 window.mimsFbPush=function(){
  if(!bootDone||savingRemote)return;                // save() saat boot atau adopsi snapshot remote bukan perubahan lokal
  lsSet(DIRTY_KEY,'1');
  if(ready)schedulePush(400);
  refreshStatus();
 };

 /* ---------- Akun Online (presence) ---------- */
 const PRES_PATH='mims_meta/presence';
 let presRemote={}, presOffset=0, presTimer=null;
 function sessId(){let d=null;try{d=sessionStorage.getItem('mims_pres_sid')}catch(e){}if(!d){d='s'+Math.random().toString(36).slice(2,10);try{sessionStorage.setItem('mims_pres_sid',d)}catch(e){}}return d}
 const presKey=()=>deviceId()+'_'+sessId();
 const presUser=()=>(typeof currentUser!=='undefined'&&currentUser&&typeof currentUsername!=='undefined'&&currentUsername)||null;

 /** Menggambar tabel Akun Online: hanya akun yang sedang login (data Firebase yang masih segar + sesi ini). */
 function renderOnline(){
  const panel=document.getElementById('onlinePanel'),list=document.getElementById('onlineList'),cnt=document.getElementById('onlineCount');
  if(!panel||!list)return;
  const me=presUser();
  if(!me){panel.style.display='none';return}
  const now=Date.now()+presOffset,m=new Map();
  Object.values(presRemote||{}).forEach(v=>{
   if(!v||!v.u)return;
   const at=Number(v.at)||0;
   if(at&&now-at>120000)return;            // heartbeat basi (tab mati tanpa logout) -> dianggap offline
   m.set(String(v.u).toLowerCase(),String(v.u));
  });
  m.set(String(me).toLowerCase(),String(me));
  const names=[...m.values()].sort((a,b)=>a.localeCompare(b,'id'));
  list.innerHTML=names.map(n=>'<tr><td><span class="on-dot"></span>'+String(n).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])+'</td></tr>').join('');
  if(cnt)cnt.textContent='('+names.length+')';
  panel.style.display='';
 }

 /** Dipanggil saat login/logout/pemulihan sesi/koneksi pulih: mendaftarkan atau menghapus status online sesi ini. */
 function presSync(){
  renderOnline();
  if(!fb||!db)return;
  try{
   const r=fb.ref(db,PRES_PATH+'/'+presKey()),u=presUser();
   clearInterval(presTimer);presTimer=null;
   if(!u){fb.remove(r).catch(()=>{});return}
   const beat=()=>fb.set(r,{u:String(u),at:fb.serverTimestamp()}).catch(()=>{});
   fb.onDisconnect(r).remove().catch(()=>{});
   beat();
   presTimer=setInterval(beat,30000);
  }catch(e){console.error('[MIMS] Presence:',e)}
 }
 window.mimsPresenceSync=presSync;
 setInterval(renderOnline,30000);
 window.addEventListener('pagehide',()=>{try{if(fb&&db)fb.remove(fb.ref(db,PRES_PATH+'/'+presKey()))}catch(e){}});

 /* ---------- Koneksi ---------- */
 async function loadSdk(){
  const [a,d,u]=await Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-database.js'),import(SDK+'firebase-auth.js')]);
  return {initializeApp:a.initializeApp,getDatabase:d.getDatabase,ref:d.ref,onValue:d.onValue,get:d.get,update:d.update,set:d.set,remove:d.remove,onDisconnect:d.onDisconnect,serverTimestamp:d.serverTimestamp,
          getAuth:u.getAuth,signInAnonymously:u.signInAnonymously};
 }

 /* Update 41: unduh+evaluasi SDK dimulai SEGERA saat script ini dimuat (paralel dengan pembacaan data lokal), bukan menunggu boot selesai. */
 let sdkP=null;
 const startSdk=()=>sdkP||(sdkP=loadSdk());

 const dlogs=[];
 function dlog(step,msg){dlogs.push(new Date().toTimeString().slice(0,8)+'  '+step+': '+msg);if(dlogs.length>60)dlogs.shift()}

 /** Teks singkat penyebab error Firebase Auth / SDK, agar mudah didiagnosis dari lencana status. */
 function hint(e){
  const c=String((e&&(e.code||e.message))||e||'');
  if(/configuration-not-found/.test(c))return 'buka Authentication di Firebase Console, klik Get started, lalu aktifkan Anonymous';
  if(/operation-not-allowed|admin-restricted/.test(c))return 'aktifkan Anonymous di Authentication > Sign-in method';
  if(/not-supported-in-this-environment/.test(c))return 'buka lewat http:// atau https://, bukan file://';
  if(/api-key|invalid-api/.test(c))return 'API Key tidak valid';
  if(/network|Failed to fetch|import/i.test(c))return 'tidak ada koneksi internet / CDN Firebase diblokir';
  return c.slice(0,70);
 }

 async function connect(){
  const baseP=baseGet();                            // Update 41: baca base lokal paralel dengan pemuatan SDK
  try{
   fb=await startSdk();
   dlog('Muat SDK','berhasil');
  }catch(e){
   dlog('Muat SDK','GAGAL - '+((e&&(e.code||e.message))||e));
   console.error('[MIMS] SDK Firebase tidak dapat dimuat (mode offline):',e);
   fb=null;errMsg='SDK tidak dapat dimuat ('+hint(e)+')';refreshStatus();return;
  }
  try{
   const app=fb.initializeApp(FIREBASE_CONFIG);
   db=fb.getDatabase(app);
   auth=fb.getAuth(app);
   dlog('Inisialisasi','berhasil');
  }catch(e){
   dlog('Inisialisasi','GAGAL - '+((e&&(e.code||e.message))||e));
   console.error('[MIMS] Inisialisasi Firebase gagal:',e);
   fb=null;errMsg='inisialisasi gagal ('+hint(e)+')';refreshStatus();return;
  }
  const saved=await baseP;
  if(saved){
   COLS.forEach(c=>{base[c]=new Map(Object.entries(saved.cols[c]||{}))});
   hasBase=true;
  }
  try{
   const cred=await fb.signInAnonymously(auth);    // login anonim ke Firebase (untuk Rules auth != null)
   dlog('Login anonim','berhasil (uid '+String((cred&&cred.user&&cred.user.uid)||'?').slice(0,6)+'...)');
  }catch(e){
   dlog('Login anonim','GAGAL - '+((e&&(e.code||e.message))||e));
   console.error('[MIMS] Login anonim Firebase gagal:',e);
   errMsg='login anonim gagal: '+hint(e);refreshStatus();
  }                                                 // tetap lanjut: bila Rules masih terbuka, sinkronisasi tetap bisa
  fb.onValue(fb.ref(db,'.info/connected'),s=>{connected=!!s.val();dlog('Koneksi RTDB',connected?'tersambung':'terputus');refreshStatus();if(connected)presSync()});
  fb.onValue(fb.ref(db,'.info/serverTimeOffset'),s=>{presOffset=Number(s.val())||0;renderOnline()},()=>{});
  fb.onValue(fb.ref(db,PRES_PATH),s=>{presRemote=s.val()||{};renderOnline()},()=>{});   // Akun Online (gagal diam-diam bila Rules belum mengizinkan)
  startMainListeners();                                // Optimasi B + Update 41: koleksi utama didengarkan per koleksi, images menyusul
  refreshStatus();
 }

 /* ---------- Update 41: listener per koleksi (tanpa images) + images belakangan ---------- */
 const MAIN=MAINC;
 const parts={};                                      // parts[c] = nilai terakhir node mims/<c> dari Firebase
 function startMainListeners(){
  let got=0, gated=false;
  const mkRaw=()=>Object.assign({},parts);            // bentuk sama dengan snapshot mims lama: {items:..., tx:..., payload?:...}
  const fire=async()=>{
   // Migrasi lama: bila belum ada data per-record sama sekali, cek mims/payload (sekali saja)
   if(!ready&&!hasBase&&MAIN.every(c=>!parts[c])){
    try{const s=await fb.get(fb.ref(db,ROOT+'/payload'));parts.payload=s.val()}catch(e){}
   }
   onSnapDebounced({val:mkRaw});
  };
  MAIN.forEach(c=>{
   let first=true;
   fb.onValue(fb.ref(db,ROOT+'/'+c),s=>{
    parts[c]=s.val();
    if(first){first=false;got++}
    if(got<MAIN.length)return;                        // tunggu snapshot pertama SEMUA koleksi utama
    if(!gated){gated=true;fire();return}
    onSnapDebounced({val:mkRaw});
   },onErr);
  });
 }
 /** Mulai mendengarkan images sedikit setelah sinkron awal (saat browser idle), agar tidak menghambat pemakaian awal. */
 function startImagesLater(){
  if(imgStarted)return;
  imgStarted=true;
  const go=()=>startImages();
  if('requestIdleCallback' in window)requestIdleCallback(go,{timeout:2500});else setTimeout(go,1200);
 }
 let imgRaw=null, imgTimer=null;
 function startImages(){
  if(!fb||!db)return;
  let first=true;
  fb.onValue(fb.ref(db,ROOT+'/images'),s=>{
   imgRaw=s.val();
   if(first){first=false;onImgSnap(true);return}
   clearTimeout(imgTimer);
   imgTimer=setTimeout(()=>onImgSnap(false),300);
  },onErr);
 }
 function onImgSnap(first){
  const P=parseRemote({images:imgRaw});
  if(first){imgReady=true;prepareFirst(P,['images'])}
  if(lastP)lastP.maps.images=P.maps.images;           // buildUpdates() memakai lastP untuk mendeteksi node kosong
  const r=merge(P,['images']);
  if(r.adopted){saveRemote();refreshUI();if(!first)try{toast('Gambar diperbarui dari perangkat lain')}catch(e){}}
  if(r.pushNeeded||rewrite.images)schedulePush(first?0:400);
  else if(first&&lsGet(DIRTY_KEY)==='1')schedulePush(0);
  scheduleSaveBase();
  refreshStatus();
 }

 /* ---------- Diagnosa (klik lencana status ☁️) ---------- */
 async function probe(label,url){
  try{
   const r=await fetch(url);let b='';
   try{b=(await r.text()).replace(/\s+/g,' ').slice(0,110)}catch(e){}
   return {line:label+': HTTP '+r.status+' '+b,status:r.status};
  }catch(e){
   return {line:label+': GAGAL ('+((e&&e.message)||e)+')',status:0};
  }
 }
 async function runDiag(box){
  const L=[];
  const show=()=>{box.value=L.join('\n')};
  L.push('MIMS Firebase - diagnosa '+new Date().toISOString());
  L.push('Alamat halaman : '+location.protocol+'//'+(location.host||'(file lokal)'));
  L.push('Browser online : '+navigator.onLine);
  L.push('Status aplikasi: '+(errMsg||'tidak ada error')+' | RTDB tersambung: '+connected+' | sinkron awal: '+ready);
  L.push('--- Log tahap ---');
  dlogs.slice(-25).forEach(x=>L.push(x));
  L.push('--- Uji langsung (memeriksa...) ---');show();
  const url=FIREBASE_CONFIG.databaseURL+'/mims.json?shallow=true';
  const a=await probe('REST tanpa login ',url);
  let tok=null;try{tok=auth&&auth.currentUser?await auth.currentUser.getIdToken():null}catch(e){}
  const b=tok?await probe('REST dengan login',url+'&auth='+encodeURIComponent(tok)):{line:'REST dengan login: dilewati (login anonim belum berhasil)',status:-1};
  L.pop();L.push('--- Uji langsung ---',a.line,b.line,'--- Kesimpulan ---');
  if(location.protocol==='file:')L.push('* Halaman dibuka dari file://. Bila login anonim gagal, buka lewat http://localhost atau hosting.');
  if(a.status===0)L.push('* Browser tidak bisa menjangkau database. Periksa internet/firewall/antivirus yang memblokir *.firebasedatabase.app.');
  else if(a.status===404)L.push('* URL database salah atau Realtime Database belum dibuat di Firebase Console.');
  else if(a.status===401||a.status===403)L.push('* Database terjangkau. Menolak tanpa login (normal bila Rules memakai auth != null).');
  else if(a.status===200)L.push('* PERHATIAN: database bisa dibaca TANPA login. Rules belum dipublikasikan atau masih terbuka.');
  if(b.status===200)L.push('* Login anonim dan Rules sudah benar. Bila masih gagal, kirim log tahap di atas.');
  else if(b.status===401||b.status===403)L.push('* Login berhasil tetapi Rules menolak. Pastikan Rules dipublikasikan di Realtime Database yang benar (default-rtdb) dan berisi mims dengan auth != null.');
  else if(b.status===-1)L.push('* Login anonim belum berhasil: lihat baris "Login anonim" di log tahap untuk penyebabnya.');
  show();
 }
 function showDiag(){
  if(document.getElementById('fbDiag'))return;
  const w=document.createElement('div');
  w.id='fbDiag';
  w.style.cssText='position:fixed;inset:0;z-index:3000;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px';
  w.innerHTML='<div style="background:var(--sf);color:var(--tx);border:1px solid var(--bd);border-radius:12px;max-width:760px;width:100%;padding:16px;box-shadow:0 12px 40px rgba(0,0,0,.35)">'+
   '<b>Diagnosa Firebase</b><textarea id="fbDiagTx" readonly rows="18" style="width:100%;margin-top:10px;font:12px/1.45 Consolas,monospace;background:var(--sf2);color:var(--tx);border:1px solid var(--bd);border-radius:8px;padding:8px;box-sizing:border-box">Memeriksa...</textarea>'+
   '<div style="display:flex;gap:8px;margin-top:10px;justify-content:flex-end"><button class="btn s" id="fbDiagCopy">Salin</button><button class="btn p" id="fbDiagClose">Tutup</button></div></div>';
  document.body.appendChild(w);
  const box=document.getElementById('fbDiagTx');
  document.getElementById('fbDiagClose').onclick=()=>w.remove();
  document.getElementById('fbDiagCopy').onclick=()=>{
   box.select();
   try{navigator.clipboard.writeText(box.value).then(()=>toast('Diagnosa disalin')).catch(()=>{document.execCommand('copy')})}catch(e){try{document.execCommand('copy')}catch(x){}}
  };
  runDiag(box).catch(e=>{box.value+='\nDiagnosa gagal dijalankan: '+((e&&e.message)||e)});
 }

 /** Dipanggil dari boot aplikasi setelah data lokal selesai dimuat. */
 window.mimsFbStart=function(){
  if(bootDone)return;
  bootDone=true;
  const el=document.getElementById('fbStatus');
  if(el){el.style.cursor='pointer';el.onclick=showDiag}
  refreshStatus();
  connect();
 };
 startSdk().catch(()=>{});                             // Update 41: mulai memuat SDK sekarang; kegagalan ditangani di connect()
 // Saat koneksi internet pulih, coba kirim lagi perubahan yang tertunda.
 window.addEventListener('online',()=>{if(ready)schedulePush(0)});
 if(window.__mimsDataReady)window.mimsFbStart();
})();
