/* ==========================================================================
   [01] PENANGKAP ERROR GLOBAL
   --------------------------------------------------------------------------
   Tujuan   : Jika script gagal berjalan dan area #app masih kosong, tampilkan pesan
              ramah (bukan layar putih) yang menyarankan memuat ulang / memakai Chrome atau Edge.
   Catatan  : Tidak menangani error di dalam fungsi; hanya jaring pengaman tampilan awal.
   ========================================================================== */

window.addEventListener('error',function(e){
 const msg=String(e&&e.message||'Kesalahan JavaScript');
 const app=document.getElementById('app');
 if(app&&!app.innerHTML.trim()){
  app.innerHTML='<section style="margin:24px;padding:20px;border:1px solid #e5a3a3;border-radius:12px;background:#fff7f7;color:#7f1d1d"><h2>Dashboard gagal dimuat</h2><p>Segarkan halaman. Jika masih gagal, buka file ini menggunakan Google Chrome atau Microsoft Edge versi terbaru.</p><small>Detail: '+msg.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))+'</small></section>';
 }else{
  console.error('[MIMS] JavaScript error:',e&&e.error||msg);
  const t=document.getElementById('toast');
  if(t){t.textContent='Terjadi kesalahan pada aplikasi. Periksa Console atau muat ulang jika fungsi terhenti.';t.classList.add('on');}
 }
});
window.addEventListener('unhandledrejection',function(e){
 const reason=e&&e.reason;
 console.error('[MIMS] Unhandled promise rejection:',reason);
 const t=document.getElementById('toast');
 if(t){t.textContent='Proses latar belakang gagal. Data yang sudah tersimpan tetap dipertahankan.';t.classList.add('on');}
});

/* ==========================================================================
   [02] UTILITAS DASAR
   --------------------------------------------------------------------------
   Tujuan   : Fungsi kecil yang dipakai di seluruh aplikasi. Tidak tahu apa-apa soal fitur.
   Isi      : $ (pemilih DOM), esc (anti-XSS), rp/num (format angka), uid, r3/parseDec/
              cleanDec/idNum (angka desimal), toast (notifikasi), dl (unduh file).
   Aturan   : Teks pengguna yang masuk ke string HTML WAJIB lewat esc().
   Cara ubah: Hati-hati, perubahan di sini berdampak ke semua fitur.
   ========================================================================== */

/** Pintasan document.querySelector. Contoh: $('#app'). */
const $=s=>document.querySelector(s);

/** Escape karakter HTML (& < > ") agar aman disisipkan ke string HTML. WAJIB untuk semua teks dari pengguna/data. */
const ESC_MAP={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'};
const esc=s=>{s=String(s??'');return /[&<>"]/.test(s)?s.replace(/[&<>"]/g,c=>ESC_MAP[c]):s};   // Update 41: tanpa membuat objek baru per karakter

/** Format angka gaya Indonesia (pemisah ribuan titik), contoh 1500.5 -> "1.500,5". */
const NUM_FMT=new Intl.NumberFormat('id-ID');   // Update 41: formatter dibuat sekali (toLocaleString membuat formatter baru di setiap panggilan)
const num=n=>NUM_FMT.format(Number(n||0));

/** Update 41: menunda pemanggilan fn sampai pengguna berhenti mengetik selama ms milidetik. */
function debounce(fn,ms){let t;return function(){const a=arguments,c=this;clearTimeout(t);t=setTimeout(()=>fn.apply(c,a),ms)}}

/** Membuat ID acak pendek (7 karakter) untuk record baru. */
const uid=()=>Math.random().toString(36).slice(2,9);

/** Membulatkan ke 3 angka desimal (hindari galat floating point pada stok). */
const r3=n=>Math.round((Number(n)||0)*1000)/1000;

/** Membaca input angka desimal pengguna (menerima koma/titik), hasil 0 bila tidak valid. */
/** Membaca angka input format Indonesia. "1.000" & "1.000.000" = ribuan; "1.250,5" & "1,5" = desimal; separator di akhir diabaikan. */
function parseDec(v){
 let s=String(v==null?'':v).replace(/rp/ig,'').replace(/\s/g,'').replace(/[.,]+$/,'');
 const seps=(s.match(/[.,]/g)||[]);
 if(seps.length&&/^-?\d{1,3}([.,]\d{3})+$/.test(s)&&seps.every(c=>c===seps[0])){s=s.replace(/[.,]/g,'')}
 else{const li=Math.max(s.lastIndexOf(','),s.lastIndexOf('.'));if(li>=0)s=s.slice(0,li).replace(/[.,]/g,'')+'.'+s.slice(li+1).replace(/[.,]/g,'')}
 const n=Number(s.replace(/[^\d.-]/g,''));
 return isFinite(n)?n:0;
}

/** Dipanggil dari oninput: membersihkan field angka agar hanya berisi digit dan satu pemisah desimal. */
function cleanDec(el){const v=String(el.value).replace(/[^\d.,]/g,'');if(el.value!==v)el.value=v}

/** Membaca angka format Indonesia/Excel ("1.250,50", "Rp 1.000") menjadi Number. Dipakai saat Import CSV. */
function idNum(s){
 s=String(s==null?'':s).replace(/rp/ig,'').replace(/\s/g,'').trim();
 if(!s)return 0;
 const hasDot=s.includes('.'),hasCom=s.includes(',');
 if(hasDot&&hasCom)s=s.replace(/\./g,'').replace(',','.');
 else if(hasCom)s=s.replace(',','.');
 else if(hasDot&&/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
 const n=Number(s);return isFinite(n)?n:0;
}

/** Menampilkan notifikasi singkat di bawah layar (2,5 detik). Elemen: #toast. */
function toast(m){
 const t=$('#toast');if(!t)return;
 t.textContent=String(m??'');t.classList.add('on');
 clearTimeout(toast.t);
 toast.t=setTimeout(()=>{if(t.isConnected)t.classList.remove('on')},3000);
}

/**
 * Mengunduh teks atau data biner (Uint8Array) sebagai file (Blob + tautan sementara).
 * @param n nama file, t isi file, m tipe MIME. Dipakai semua fitur export.
 */
function dl(n,t,m){
 try{
  const url=URL.createObjectURL(new Blob([t],{type:m}));
  const a=document.createElement('a');
  a.href=url;
  a.download=n;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
  toast('File '+n+' berhasil diunduh');
 }catch(e){toast('Unduhan tidak didukung di lingkungan ini')}
}

/* ==========================================================================
   [03] WAKTU OPERASIONAL WIB (Asia/Jakarta, UTC+7)
   --------------------------------------------------------------------------
   Tujuan   : Semua tanggal/jam aplikasi mengacu ke WIB, bukan zona waktu komputer.
   Format   : tanggal "YYYY-MM-DD", jam "HH:MM". Tanggal disimpan sebagai string sehingga
              bisa dibandingkan langsung dengan operator < > dan localeCompare.
   Fungsi   : wibParts -> wibDate/wibTime -> today/ago; dateOffset untuk geser tanggal.
   Jam sidebar: updateClock() dijalankan tiap 15 detik (dan setiap render()).
   Cara ubah: Untuk zona waktu lain, ganti timeZone di wibParts() dan label "WIB" di UI.
   ========================================================================== */

/** Memecah waktu menjadi bagian (year, month, day, hour, minute, second) pada zona Asia/Jakarta. */
let _wibFmt=null;   // Update 41: Intl.DateTimeFormat mahal dibuat; cukup sekali
function wibParts(d=new Date()){
 const f=_wibFmt||(_wibFmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}));
 const p={};f.formatToParts(d).forEach(x=>{p[x.type]=x.value});
 return p;
}

/** Tanggal WIB format "YYYY-MM-DD". */
function wibDate(d=new Date()){
 const p=wibParts(d);
 return `${p.year}-${p.month}-${p.day}`;
}

/** Jam WIB format "HH:MM" (jam 24 ditulis 00). */
function wibTime(d=new Date()){
 const p=wibParts(d);
 const hh=p.hour==='24'?'00':p.hour;
 return `${hh}:${p.minute}`;
}

/** Menggeser tanggal "YYYY-MM-DD" sebanyak N hari (negatif = mundur), tanpa terpengaruh zona waktu. */
function dateOffset(baseDateStr,days){
 const [y,m,d]=baseDateStr.split('-').map(Number);
 const dt=new Date(Date.UTC(y,m-1,d,12,0,0));
 dt.setUTCDate(dt.getUTCDate()+days);
 return dt.toISOString().slice(0,10);
}

/** Tanggal hari ini (WIB) "YYYY-MM-DD". */
const today=()=>wibDate(new Date());

/** Tanggal N hari yang lalu (WIB). Contoh: ago(7). */
const ago=d=>dateOffset(today(),-d);

/** Memperbarui jam di sidebar (#wibClock). */
function updateClock(){
 const el=$('#wibClock');
 if(el)el.textContent=wibTime()+' WIB';
}

/** Memperbarui jam sidebar setiap 15 detik. */
setInterval(updateClock,15000);

/* ==========================================================================
   [04] TEMA TERANG / GELAP
   --------------------------------------------------------------------------
   Tujuan   : Mode terang & gelap. Pilihan disimpan di localStorage (wh_theme_v1);
              bila belum ada, mengikuti pengaturan sistem komputer.
   Cara kerja: atribut data-theme pada elemen <html>; warna diatur variabel CSS pada :root.
   Cara ubah: Ubah warna di variabel CSS (bagian CSS 1), bukan di JavaScript.
   ========================================================================== */

/** Menentukan tema awal: pilihan tersimpan -> pengaturan sistem -> terang. Dipanggil saat boot. */
function initTheme(){
 let th='light';
 try{
  const saved=localStorage.getItem('wh_theme_v1');
  if(saved==='dark'||saved==='light')th=saved;
  else if(window.matchMedia&&window.matchMedia('(prefers-color-scheme:dark)').matches)th='dark';
 }catch(e){}
 applyTheme(th);
}

/** Menerapkan tema ("light" | "dark"), memperbarui teks tombol, dan menyimpannya. */
function applyTheme(th){
 document.documentElement.setAttribute('data-theme',th);
 const btn=$('#themeBtn');
 if(btn)btn.innerHTML=th==='dark'?'☀️ Mode Terang':'🌙 Mode Gelap';
 try{localStorage.setItem('wh_theme_v1',th)}catch(e){}
}

/** Beralih terang <-> gelap. Dipanggil tombol #themeBtn di sidebar. */
function toggleTheme(){
 const cur=document.documentElement.getAttribute('data-theme')==='dark'?'dark':'light';
 applyTheme(cur==='dark'?'light':'dark');
}

/* ==========================================================================
   [05] KONFIGURASI & STATE GLOBAL
   --------------------------------------------------------------------------
   Tujuan   : Semua variabel global dan konstanta konfigurasi ada di sini, sebelum fungsi
              apa pun dieksekusi. Pernyataan let/const di bagian ini harus tetap SEBELUM [21].
   Isi      : state (S, currentUser, V, ...), skuCollator (urut kode alfanumerik),
              ACCOUNTS (akun & menu per peran), TABS (daftar menu sidebar).
   Cara ubah: Menu baru -> TABS + ACCOUNTS[peran].tabs + peta render() (bagian 09).
              Peran/kata sandi -> ACCOUNTS dan doLogin() (bagian 08).
   ========================================================================== */

/* Data utama aplikasi. Struktur lengkap: lihat dokumentasi bagian 4 di atas file. */
let S={items:[],tx:[],reqs:[],reqForms:[],reqArchive:[],opnames:[],pics:[],images:[],meta:{}};

/* Sesi & navigasi */
let currentUsername=null;   // username login yang sedang aktif (untuk tabel Akun Online)
let currentUser=null;   // null (belum login) | 'user' | 'supervisor' | 'admin'
let V='dash';           // id tab yang sedang tampil (lihat TABS)
let editId=null;        // id barang yang sedang diedit di form Master Barang (null = tambah baru)

/* Konfirmasi dua klik: kunci aksi yang menunggu klik kedua
   ('tx_<id>', 'prf_<id>', 'arf_<id>', 'picdel_<id>', 'clr_req', 'imp', atau id barang) */
let pend=null;

/* Proses Request */
let procTab='active';   // sub-tab: 'active' (form berjalan) | 'archive' (arsip PR)
let archQ='';           // kata kunci pencarian arsip PR
let openFormId=null;    // id Form PR yang sedang terbuka (accordion)
let openArchId=null;    // id arsip PR yang sedang terbuka
let rcvPic='';          // nama PIC penerima pada ceklis penerimaan barang
let rcvDraft={};        // isian "Terima Sekarang" per baris PR (id baris -> teks); menjaga isian tetap ada saat halaman digambar ulang

/* Isian awal form dari tombol cepat (diisi quickTx/quickReq, dipakai & dikosongkan oleh go()) */
let preItem='';         // barang untuk form Masuk/Keluar
let preReqItem='';      // barang untuk form Request
let preReqQty='';       // jumlah untuk form Request

/* Request Sparepart */
let reqSort='typeSku';  // urutan daftar draft: 'typeSku' | 'sku'

/* Filter tampilan */
let F={q:'',cat:'',st:'',sort:'name'};          // filter Daftar Suku Cadang
let RF={type:'',q:'',from:'',to:''};            // filter Transaksi Terakhir
let chartPeriod='7';                            // periode grafik Dashboard: '1' | '7' | '30'

/** Pembanding urutan kode barang yang memperlakukan angka sebagai angka ("A-2" sebelum "A-10"). */
const skuCollator=new Intl.Collator('id',{numeric:true,sensitivity:'base'});

/**
 * Daftar akun/peran. Kunci = username. tabs = id menu yang boleh dibuka (disaring di renderNav() & go()).
 * Penjagaan aksi di dalam fungsi tetap wajib (cek currentUser).
 */
const ACCOUNTS={
 user:{name:'User (Kendali Penuh)',role:'user',tabs:['dash','list','req','proc','masters','master','in','out','tx','opname','data','pic']},
 supervisor:{name:'Supervisor (Pengawas)',role:'supervisor',tabs:['dash','list','req','proc','in','out','tx','opname','masters','master']},
 admin:{name:'Admin (Operator Gudang)',role:'admin',tabs:['list','out','tx']}   // Update 37: Admin hanya Daftar Suku Cadang, Suku Cadang Keluar, Transaksi Terakhir
};

/** Menu pertama yang boleh dibuka peran saat ini: Dashboard bila diizinkan, selain itu menu pertama di ACCOUNTS[peran].tabs (Admin -> Daftar Suku Cadang). Dipakai setelah login, pemulihan sesi, dan boot. */
function homeTab(){
 const t=(ACCOUNTS[currentUser]||{}).tabs||[];
 return t.includes('dash')?'dash':(t[0]||'list');
}

/** Daftar menu sidebar: [id, label]. Urutan di sini = urutan tampil. "masters" adalah hub menu Master. */
const TABS=[
 ['dash','📊 Dashboard'],
 ['list','📋 Daftar Suku Cadang'],
 ['req','🛒 Request Sparepart'],
 ['proc','⏳ Proses Request'],
 ['in','➕ Suku Cadang Masuk'],
 ['out','➖ Suku Cadang Keluar'],
 ['tx','🕑 Transaksi Terakhir'],
 ['opname','🧮 Stock Opname'],
 ['data','💾 Export / Import'],
 ['masters','📁 Master'],

];

/* ==========================================================================
   [06] PENYIMPANAN DATA (IndexedDB)
   --------------------------------------------------------------------------
   Tujuan   : Memuat, menyimpan, dan menginisialisasi data S.
   Kunci    : wh_dash_v1 di IndexedDB (JANGAN diganti, data lama akan hilang).
   Cache    : memoBy() menyimpan hitungan turunan dashboard; dataVer naik di setiap save().
   Alur     : boot -> load(): ada data valid? pakai & normalisasi : seed() data contoh -> save().
              Setiap perubahan data -> save() (juga memicu jadwal Auto Backup).
   Migrasi  : Koleksi baru di S wajib dinormalisasi di load() agar data lama tetap terbaca.
   ========================================================================== */

/** Mengisi S dengan data contoh (12 barang, transaksi 7 hari, 1 Form PR) saat belum ada data. Hapus/ubah di sini untuk memulai dengan data kosong. */
function seed(){
 const L=[
  ['MEK-001','Bearing 6205 ZZ','Mekanikal','A-01','pcs',48,20,'PT Sinar Bearing'],
  ['MEK-002','V-Belt B-52','Mekanikal','A-02','pcs',12,15,'CV Teknik Jaya'],
  ['MEK-003','Seal Hidrolik 50mm','Mekanikal','A-03','pcs',30,10,'PT Hidrolik Indo'],
  ['ELK-001','Kontaktor 25A','Elektrikal','B-01','unit',9,4,'PT Elektro Mandiri'],
  ['ELK-002','Sensor Proximity M18','Elektrikal','B-02','unit',3,4,'PT Otomasi Nusantara'],
  ['ELK-003','Sekring 10A','Elektrikal','B-03','pcs',0,30,'CV Elektrikal'],
  ['PLM-001','Oli Hidrolik ISO 46','Pelumas','C-01','liter',160,60,'PT Pelumas Utama'],
  ['PLM-002','Grease EP2','Pelumas','C-02','kg',22,10,'PT Pelumas Utama'],
  ['FLT-001','Filter Oli','Filter','D-01','pcs',18,8,'CV Filterindo'],
  ['FLT-002','Filter Udara Kompresor','Filter','D-02','pcs',5,6,'CV Filterindo'],
  ['CON-001','Kain Majun (Lap)','Consumable','E-01','kg',40,15,'UD Maju Bersama'],
  ['APD-001','Sarung Tangan Safety','APD','E-02','pasang',60,25,'PT Safety Pratama']
 ];
 S.items=L.map(a=>({id:uid(),sku:a[0],name:a[1],cat:a[2],loc:a[3],unit:a[4],stock:a[5],min:a[6],sup:a[7]||''}));
 S.tx=[];
 S.reqs=[];
 S.reqForms=[];
 S.reqArchive=[];
 const hrs=['07:30','09:15','11:20','13:45','15:10','16:30'];
 const pics=['Andi (Mekanik)','Budi (Elektrik)','Rian (Welding)','Dedi (Utility)','Hendra (Maintenance)'];
 S.pics=pics.map((n,k)=>({id:'PIC-'+(k+1),name:n,title:(n.match(/\((.*)\)/)||[])[1]||'',active:true,createdBy:'contoh'}));
 for(let d=6;d>=0;d--){
  for(let k=0;k<3;k++){
   const it=S.items[(d*3+k*5)%12];
   const ty=(d+k)%2?'out':'in';
   const q=Math.min(ty==='out'?Math.max(1,it.stock):15, 2+((d*3+k*5)%8));
   S.tx.push({id:uid(),date:ago(d),time:hrs[(d+k)%hrs.length],item:it.id,sku:it.sku,name:it.name,unit:it.unit,type:ty,qty:q,pic:pics[(d+k)%pics.length],note:ty==='in'?'Restock PO-0'+(d+1):'Perawatan Mesin Line '+(k+1)});
  }
 }
 const c1=S.items[5],c2=S.items[4],c3=S.items[1];
 S.reqForms.push({
  id:uid(),
  docNo:'PR-MNT/'+ago(1).replace(/-/g,'')+'/01',
  date:ago(1),
  time:'09:30',
  items:[
   {id:uid(),itemId:c1.id,sku:c1.sku,name:c1.name,stockSnapshot:c1.stock,qty:35,unit:c1.unit,note:'Stok Habis',received:false},
   {id:uid(),itemId:c2.id,sku:c2.sku,name:c2.name,stockSnapshot:c2.stock,qty:6,unit:c2.unit,note:'Restock Stok Menipis',received:false},
   {id:uid(),itemId:c3.id,sku:c3.sku,name:c3.name,stockSnapshot:c3.stock,qty:8,unit:c3.unit,note:'Restock Stok Menipis',received:false}
  ]
 });
 openFormId=S.reqForms[0].id;
}

/* ---- Penyimpanan IndexedDB ----
   Data S disimpan di IndexedDB (database mims_data_db, store kv, kunci wh_dash_v1).
   Kapasitasnya jauh lebih besar daripada localStorage. Data lama dari localStorage dipindahkan
   otomatis satu kali saat file pertama kali dibuka, lalu entri lama dihapus. */
const DATA_DB='mims_data_db', DATA_STORE='kv', DATA_KEY='wh_dash_v1', LEGACY_KEY='wh_dash_v1';
let dataDbP=null;                 // koneksi IndexedDB, dibuka sekali
let saveChain=Promise.resolve();  // antrean penulisan agar urutannya tetap
let dataVer=0;                    // naik setiap kali S berubah; dipakai untuk cache hitungan turunan

/** Membuka (sekali) koneksi ke IndexedDB. */
function dataDb(){
 if(!dataDbP)dataDbP=new Promise((res,rej)=>{
  if(!('indexedDB' in window))return rej(new Error('IndexedDB tidak didukung browser ini'));
  const req=indexedDB.open(DATA_DB,1);
  req.onupgradeneeded=()=>req.result.createObjectStore(DATA_STORE);
  req.onsuccess=()=>res(req.result);
  req.onerror=()=>rej(req.error);
 });
 return dataDbP;
}

/** Membaca teks JSON data utama dari IndexedDB. */
function dataGet(){
 return dataDb().then(db=>new Promise((res,rej)=>{
  const q=db.transaction(DATA_STORE,'readonly').objectStore(DATA_STORE).get(DATA_KEY);
  q.onsuccess=()=>res(q.result);
  q.onerror=()=>rej(q.error);
 }));
}

/** Menulis teks JSON data utama ke IndexedDB. */
function dataPut(json,key=DATA_KEY){
 return dataDb().then(db=>new Promise((res,rej)=>{
  const tx=db.transaction(DATA_STORE,'readwrite');
  tx.objectStore(DATA_STORE).put(json,key);
  tx.oncomplete=()=>res(true);
  tx.onerror=()=>rej(tx.error);
  tx.onabort=()=>rej(tx.error||new Error('Penulisan dibatalkan'));
 }));
}

/**
 * Membaca S dari IndexedDB (atau dari localStorage bila ini pertama kali pindah), menormalisasi koleksi yang belum ada
 * (reqs, reqForms, reqArchive, opnames, pics, meta), dan membuat daftar PIC awal dari riwayat bila kosong.
 * Data rusak atau belum ada -> seed().
 */
async function load(){
 let raw=null, fromLegacy=false;
 try{raw=await dataGet()}catch(e){console.error('[MIMS] Gagal membaca IndexedDB:',e)}
 if(!raw){
  try{raw=localStorage.getItem(LEGACY_KEY);fromLegacy=!!raw}catch(e){}
 }
 try{
  if(raw){
   const saved=typeof raw==='string'?JSON.parse(raw):raw;
   if(saved&&Array.isArray(saved.items)&&Array.isArray(saved.tx)){
    if(!Array.isArray(saved.reqs))saved.reqs=[];
    if(!Array.isArray(saved.reqForms))saved.reqForms=[];
    if(!Array.isArray(saved.reqArchive))saved.reqArchive=[];
    if(!Array.isArray(saved.opnames))saved.opnames=[];
    if(!Array.isArray(saved.pics))saved.pics=[];
    if(!Array.isArray(saved.images))saved.images=[];
    if(!saved.meta||typeof saved.meta!=='object')saved.meta={};
    S=saved;
    S.items.forEach(i=>{if(i&&'price' in i)delete i.price});   // fitur harga dihapus (Update 22)
    if(!S.pics.length){const old=[...new Set((S.tx||[]).filter(t=>t.type==='out'&&t.pic).map(t=>t.pic))];S.pics=old.map((name,i)=>({id:'PIC-'+(i+1),name,title:'Jabatan belum diisi',active:true,createdBy:'migrasi'}));}
    // Update 38: kata sandi awal semua akun PIC = 123 (sekali per PIC; penanda pwV:1 ikut tersimpan & tersinkron)
    {let ch=false;for(const p of S.pics){if(p&&p.username&&p.passHash&&p.pwV!==1){const salt=newSalt();p.salt=salt;p.passHash=await hashPw(salt,'123');p.pw='123';p.pwV=1;ch=true}}
     if(ch)try{save()}catch(e){}}
    dataVer++;
    if(fromLegacy){
     await dataPut(JSON.stringify(S))
      .then(()=>{try{localStorage.removeItem(LEGACY_KEY)}catch(e){}})
      .catch(e=>console.error('[MIMS] Pemindahan data lama gagal:',e));
    }
    return;
   }
  }
 }catch(e){console.error('[MIMS] Data tersimpan tidak bisa dibaca:',e)}
 if(raw){
  try{
   await dataPut(typeof raw==='string'?raw:JSON.stringify(raw),'cadangan_rusak_'+Date.now());
   toast('Data lama tidak terbaca dan disimpan sebagai cadangan di browser.');
  }catch(e){console.error('[MIMS] Cadangan data rusak gagal:',e)}
 }
 seed();
 dataVer++;
 save();
}

/** Menyimpan seluruh S ke IndexedDB lalu menjadwalkan Auto Backup. Panggil setiap selesai mengubah data. */
/** Banner merah tetap di atas layar bila data terakhir gagal tersimpan; hilang setelah penyimpanan berikutnya berhasil. */
function setSaveState(ok){
 let el=document.getElementById('saveErr');
 if(ok){if(el)el.remove();return}
 if(!el){
  el=document.createElement('div');el.id='saveErr';el.setAttribute('role','alert');
  el.style.cssText='position:fixed;top:0;left:0;right:0;z-index:2000;background:var(--er);color:#fff;padding:10px 16px;font-weight:600;text-align:center;font-size:13px';
  el.textContent='⚠️ Data terakhir TIDAK tersimpan. Ekspor backup JSON sekarang dan periksa ruang penyimpanan browser.';
  document.body.appendChild(el);
 }
}

/** Menyimpan seluruh S ke IndexedDB lalu menjadwalkan Auto Backup. Panggil setiap selesai mengubah data. */
let saveQueued=false;   // Update 41: beberapa save() berturut-turut digabung menjadi SATU stringify + SATU tulis IndexedDB
let saveTimer=null;     // Update 43: penulisan ditunda SAVE_DEBOUNCE_MS agar klik/entri beruntun tidak men-stringify seluruh data berulang kali
const SAVE_DEBOUNCE_MS=200;
function flushDataSave(){
 if(!saveQueued)return;
 saveQueued=false;
 if(saveTimer){clearTimeout(saveTimer);saveTimer=null}
 let json;
 try{json=JSON.stringify(S)}catch(e){console.error('[MIMS] Gagal menyusun data:',e);setSaveState(false);return}
 saveChain=saveChain.then(()=>dataPut(json)).then(()=>setSaveState(true)).catch(e=>{
  console.error('[MIMS] Gagal menyimpan data:',e);
  setSaveState(false);
 });
}
function save(opts){
 dataVer++;
 if(!saveQueued){
  saveQueued=true;
  if(saveTimer)clearTimeout(saveTimer);
  saveTimer=setTimeout(flushDataSave,SAVE_DEBOUNCE_MS);
 }
 qSave();
 try{abSchedule()}catch(e){console.error('[MIMS] Gagal menjadwalkan backup:',e)}
 if(!(opts&&opts.fromRemote)){
  try{window.mimsFbPush&&window.mimsFbPush()}catch(e){console.error('[MIMS] Firebase:',e)}
 }
 return true;
}
// Update 43: tulis tertunda segera dijalankan saat tab disembunyikan / ditutup agar tidak ada perubahan yang tertinggal.
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushDataSave()});
window.addEventListener('pagehide',flushDataSave);

/* ==========================================================================
   [07] HELPER DOMAIN (status stok, pencarian, hitungan bersama)
   --------------------------------------------------------------------------
   Tujuan   : Fungsi kecil yang memahami data (barang, PIC, request) dan dipakai banyak fitur.
   Status stok: Habis (stock <= 0), Menipis (stock <= min), Aman (lainnya) -> stat()/badge().
   PR berjalan : pendQty(id) = jumlah barang yang sudah dipesan tetapi belum diterima; dipakai
              agar tidak memesan ganda dan untuk lencana "dalam PR".
   ========================================================================== */

/** Status stok sebuah barang: ["Habis","er"] | ["Menipis","wa"] | ["Aman","ok"] (teks, kelas warna). */
const stat=i=>i.stock<=0?['Habis','er']:i.stock<=i.min?['Menipis','wa']:['Aman','ok'];

/** HTML lencana status stok berwarna untuk sebuah barang. */
const badge=i=>{const s=stat(i);return `<span class="b ${s[1]}">${s[0]}</span>`};

/** Daftar kategori unik (terurut) dari seluruh barang. */
const cats=()=>[...new Set(S.items.map(i=>i.cat))].sort();

/** Daftar nama PIC yang aktif; dipakai sebagai pilihan (datalist) PIC penerima di Proses Request. */
const picsList=()=>((S.pics||[]).filter(p=>p.active!==false).map(p=>p.name));

/** Mencari PIC aktif berdasarkan nama persis. Dipakai validasi barang keluar. */
const findPic=name=>(S.pics||[]).find(p=>p.name===name&&p.active!==false);

/** Mencari barang berdasarkan id. */
/* Update 41: indeks id -> barang (Map) dibangun sekali per perubahan data, bukan pencarian linear di setiap pemanggilan.
   Indeks dianggap basi bila array/jumlah barang/dataVer berubah; bila tidak ketemu dicek ulang secara linear (aman). */
let _idxMap=null,_idxArr=null,_idxLen=-1,_idxVer=-1;
function itemIndex(){
 const a=S.items;
 if(_idxMap&&_idxArr===a&&_idxLen===a.length&&_idxVer===dataVer)return _idxMap;
 const m=new Map();
 for(const x of a)if(x&&!m.has(x.id))m.set(x.id,x);
 _idxMap=m;_idxArr=a;_idxLen=a.length;_idxVer=dataVer;
 return m;
}
const findById=id=>{
 const x=itemIndex().get(id);
 if(x&&x.id===id)return x;
 return S.items.find(v=>v.id===id);
};

/** Nama barang dari id ("(dihapus)" bila barang sudah tidak ada). */
const nm=id=>{const i=findById(id);return i?i.name:'(dihapus)'};

/** Satuan barang dari id. */
const unitOf=id=>{const i=findById(id);return i?i.unit:''};

/** Kode SKU, nama, dan satuan untuk transaksi t (memakai master aktif, atau snapshot pada record transaksi bila master sudah dihapus). */
const txSku=t=>{const i=t&&findById(t.item);return i?i.sku:(t&&t.sku)||'-'};
const txName=t=>{const i=t&&findById(t.item);return i?i.name:(t&&t.name)||'(dihapus)'};
const txUnit=t=>{const i=t&&findById(t.item);return i?i.unit:(t&&t.unit)||''};

/** Nama peran penginput saat ini ("User" | "Supervisor" | "Admin") untuk kolom pic/catatan otomatis. */
const actor=()=>{const cp=curPic();return cp?cp.name:({user:'User',supervisor:'Supervisor',admin:'Admin'})[currentUser]||'-'};

/** Peran akun PIC: 'user' | 'supervisor' | 'admin' (default admin bila belum diatur). */
const picRole=p=>(p&&Object.hasOwn(ACCOUNTS,p.role))?p.role:'admin';
const roleLabel=r=>({user:'User',supervisor:'Supervisor',admin:'Admin'})[r]||'Admin';

/** ID PIC yang sedang login (null bila login memakai akun umum user/supervisor/admin). */
let currentPicId=null;
/** Data PIC aktif yang sedang login, atau null. PIC nonaktif/terhapus dianggap tidak login sebagai PIC. */
const curPic=()=>currentPicId?((S.pics||[]).find(p=>p.id===currentPicId&&p.active!==false)||null):null;

/** Hash kata sandi PIC: SHA-256(salt + ':' + sandi). Cadangan sederhana bila crypto.subtle tidak tersedia. */
async function hashPw(salt,pw){
 const txt=salt+':'+pw;
 try{
  if(window.crypto&&crypto.subtle){
   const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(txt));
   return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
  }
 }catch(e){}
 let h1=0x811c9dc5,h2=5381;
 for(let i=0;i<txt.length;i++){const c=txt.charCodeAt(i);h1^=c;h1=Math.imul(h1,16777619)>>>0;h2=(Math.imul(h2,33)^c)>>>0}
 return 'f'+h1.toString(16).padStart(8,'0')+h2.toString(16).padStart(8,'0');
}
const newSalt=()=>Array.from({length:16},()=>Math.floor(Math.random()*256).toString(16).padStart(2,'0')).join('');

/** Isian PIC pada form transaksi: PIC login -> tampil otomatis (terkunci); akun umum -> pilihan manual dari Master PIC. */
function picFieldHtml(id){
 const cp=curPic();
 if(cp)return `<input id="${id}" value="${esc(cp.name)}" readonly style="background:var(--sf2);cursor:not-allowed"><small class="mt">Otomatis sesuai akun yang login${cp.title?' ('+esc(cp.title)+')':''}.</small>`;
 return `<select id="${id}"><option value="">-- Pilih PIC --</option>${(S.pics||[]).filter(p=>p.active!==false).map(p=>`<option value="${esc(p.name)}">${esc(p.name)}${p.title?' — '+esc(p.title):''}</option>`).join('')}</select><small class="mt">Akun ini tidak terhubung ke PIC, pilih PIC dari Master PIC.</small>`;
}
/** Nilai PIC untuk disimpan: PIC login -> namanya; akun umum -> isi pilihan manual. */
const picValue=id=>{const cp=curPic();return cp?cp.name:($('#'+id)?.value||'').trim()};

/** Total jumlah barang yang sudah ada di Form PR berjalan namun belum diterima. */
/** Cache hitungan turunan: dihitung ulang hanya bila data (dataVer) atau kuncinya berubah. */
const memoStore={};
function memoBy(name,key,fn){
 const k=dataVer+'|'+key, c=memoStore[name];
 if(c&&c.k===k)return c.r;
 const r=fn();
 memoStore[name]={k,r};
 return r;
}

/** Peta kode barang -> jumlah dalam Form PR berjalan yang belum diterima. Dihitung sekali per perubahan data. */
const pendMap=()=>memoBy('pend','',()=>{
 const m=new Map();
 (S.reqForms||[]).forEach(f=>(f.items||[]).forEach(x=>{if(!x.received){const rm=rowRemain(x);if(rm>0)m.set(x.itemId,(m.get(x.itemId)||0)+rm)}}));
 return m;
});
const pendQty=id=>pendMap().get(id)||0;

/** Daftar kedatangan (penerimaan parsial) sebuah baris PR. Baris lama tanpa parts yang sudah diterima dibaca sebagai satu kedatangan. */
function rowParts(r){
 if(Array.isArray(r.parts))return r.parts;
 if(r.parts&&typeof r.parts==='object')return Object.keys(r.parts).sort((a,b)=>a-b).map(k=>r.parts[k]).filter(Boolean);
 if(r.received)return [{id:'legacy',qty:Number(r.recvQty??r.qty)||0,date:r.receivedDate||'',time:r.receivedTime||'',by:r.receivedBy||'',txId:r.txId||null}];
 return [];
}
/** Total yang sudah diterima untuk satu baris PR. */
function rowRecv(r){return r3(rowParts(r).reduce((a,p)=>a+(Number(p.qty)||0),0))}
/** Sisa yang masih ditunggu untuk satu baris PR (0 bila sudah lengkap). */
function rowRemain(r){return r3(Math.max(0,(Number(r.qty)||0)-rowRecv(r)))}
/** Mengubah baris lama menjadi format parts[] sebelum diubah. */
function ensureParts(r){if(!Array.isArray(r.parts))r.parts=rowParts(r).map(p=>p.id==='legacy'?{...p,id:uid()}:p)}
/** Menyelaraskan field ringkas baris (received, recvQty, receivedDate/Time/By, txId) dengan parts[]. */
function syncRowReceipt(r){
 const ps=rowParts(r),last=ps[ps.length-1];
 if(ps.length)r.recvQty=rowRecv(r);else delete r.recvQty;
 r.received=ps.length>0&&rowRemain(r)<=0;
 r.receivedDate=last?(last.date||''):'';
 r.receivedTime=last?(last.time||''):'';
 r.receivedBy=last?(last.by||''):'';
 r.txId=last?(last.txId||null):null;
}

/** HTML lencana "+N dalam PR" bila barang sedang dipesan. */
const pendBadge=i=>{const q=pendQty(i.id);return q>0?` <span class="b" title="Sudah ada dalam PR yang sedang diproses">📦 +${num(q)} dalam PR</span>`:''};

/** Nomor dokumen PR yang menjadi asal sebuah transaksi masuk ("" bila bukan dari PR). Dipakai agar transaksi dari PR tidak dihapus lewat riwayat. */
const prLinkOfTx=txId=>{for(const f of [...(S.reqForms||[]),...(S.reqArchive||[])]){if((f.items||[]).some(x=>x.txId===txId||rowParts(x).some(p=>p.txId===txId)))return f.docNo}return''};

/** Menjelaskan di mana barang masih dipakai (draft request, Form PR aktif, atau antrean pemeriksaan). Dipakai untuk mencegah penghapusan barang. */
function itemUsageRef(id){
 if((S.reqs||[]).some(r=>r.itemId===id))return 'daftar draft Request Sparepart';
 const f=(S.reqForms||[]).find(f=>(f.items||[]).some(x=>x.itemId===id));
 if(f)return 'Form '+f.docNo+' (Proses Request aktif)';
 if(typeof TXQ!=='undefined'){
  if((TXQ.in||[]).some(x=>x.item===id))return 'Daftar Pemeriksaan Barang Masuk';
  if((TXQ.out||[]).some(x=>x.item===id))return 'Daftar Pemeriksaan Barang Keluar';
 }
 if(typeof OPQ!=='undefined'&&(OPQ||[]).some(x=>x.itemId===id))return 'Daftar Pemeriksaan Stock Opname';
 return '';
}

/* ==========================================================================
   [08] AUTENTIKASI (login, logout, sesi)
   --------------------------------------------------------------------------
   Tujuan   : Pembatas akses per peran di sisi tampilan. Bukan keamanan sungguhan (lihat
              catatan dokumentasi bagian 10).
   Tampilan : Overlay #loginOverlay (markup di <body>). Form #loginForm dikirim lewat submit
              agar klik tombol dan tombol Enter sama-sama bekerja.
   Sesi     : username disimpan di localStorage wh_session_v1 (tetap login saat dibuka kembali); checkSession() memulihkannya saat boot.
   Cara ubah: Kata sandi -> pengecekan p!=='123' di doLogin(). Akun/peran -> ACCOUNTS (bagian 05).
   ========================================================================== */

/**
 * Memvalidasi username/kata sandi, mengatur currentUser, menyimpan sesi, merender menu & halaman, menyembunyikan overlay.
 * Bila render gagal: sesi dibatalkan dan pesan error ditampilkan di form login.
 */
async function doLogin(){
 const userEl=$('#loginUser'),passEl=$('#loginPass'),err=$('#loginErr');
 const u=(userEl?.value||'').trim().toLowerCase();
 const p=(passEl?.value||'').trim();
 const showErr=m=>{if(err){err.textContent=m;err.style.display='block'}passEl?.focus();return false};
 let role=null,picId=null,label='',sess='';
 if(Object.hasOwn(ACCOUNTS,u)){
  if(p!=='123')return showErr('Username atau password salah.');
  role=u;label=ACCOUNTS[u].name;sess=u;
 }else{
  // Akun PIC: username + password dari Master PIC
  const pic=(S.pics||[]).find(x=>x.username&&String(x.username).toLowerCase()===u);
  if(!pic||!pic.passHash||!pic.salt)return showErr('Username atau password salah.');
  if(pic.active===false)return showErr('Akun PIC ini nonaktif. Hubungi User/Supervisor.');
  const h=await hashPw(pic.salt,p);
  if(h!==pic.passHash)return showErr('Username atau password salah.');
  role=picRole(pic);picId=pic.id;label='PIC: '+pic.name+(pic.title?' ('+pic.title+')':'')+' · '+roleLabel(role);sess='pic:'+pic.id;
 }
 if(err)err.style.display='none';
 currentUser=role;currentPicId=picId;
 currentUsername=picId?((S.pics||[]).find(x=>x.id===picId)||{}).username||u:u;
 try{localStorage.setItem('wh_session_v1',sess)}catch(e){/* Login tetap dapat berjalan tanpa penyimpanan sesi */}
 const acc=ACCOUNTS[role];
 if(!acc.tabs.includes(V))V=homeTab();
 try{
  $('#currentUserBadge').innerHTML=`<span>👤 ${esc(label)}</span>`;
  renderNav();
  render();
  $('#loginOverlay').style.display='none';
  toast('Berhasil masuk sebagai '+label);
  authUi();try{window.mimsPresenceSync&&window.mimsPresenceSync()}catch(e){}
  return true;
 }catch(e){
  currentUser=null;currentPicId=null;currentUsername=null;
  try{localStorage.removeItem('wh_session_v1')}catch(ignore){}
  $('#loginOverlay').style.display='flex';
  if(err){err.textContent='Login diterima, tetapi dashboard gagal dibuka: '+String(e?.message||e);err.style.display='block'}
  console.error('MIMS login/render error:',e);
  return false;
 }
}

/** Menampilkan tombol Ganti Password hanya untuk akun PIC yang sedang login. */
function authUi(){const b=document.getElementById('chgPwBtn');if(b)b.style.display=curPic()?'':'none'}

/** Lupa password: buka/tutup kotak isian username di halaman login. */
function toggleForgot(){
 const b=$('#forgotBox');if(!b)return;
 const open=b.style.display==='none';
 b.style.display=open?'flex':'none';
 const r=$('#forgotRes');if(r)r.style.display='none';
 if(open){$('#forgotUser').value='';$('#forgotUser').focus()}
}

/** Lupa password: bila username PIC benar, password langsung ditampilkan. */
function doForgot(){
 const u=($('#forgotUser')?.value||'').trim().toLowerCase(),out=$('#forgotRes');
 if(!out)return;
 const msg=(t,ok)=>{out.textContent='';out.style.display='block';
  out.style.color=ok?'var(--ok)':'var(--er)';out.style.background=ok?'var(--ok-bg,var(--sf2))':'var(--er-bg)';out.style.borderColor=ok?'var(--ok)':'var(--er)';
  if(ok){out.innerHTML='Password Anda: <b style="font-size:15px;user-select:all">'+esc(t)+'</b>'}else out.textContent=t};
 if(!u)return msg('Isi username terlebih dahulu.');
 const pic=(S.pics||[]).find(x=>x.username&&String(x.username).toLowerCase()===u);
 if(!pic)return msg('Username tidak ditemukan.');
 if(pic.active===false)return msg('Akun PIC ini nonaktif. Hubungi User.');
 if(!pic.pw)return msg('Password akun ini belum tersimpan untuk fitur lupa password. Minta User mengatur ulang password di Master PIC.');
 msg(pic.pw,true);
}

/** Dialog Ganti Password (khusus akun PIC yang sedang login). */
function openChangePw(){
 const cp=curPic();
 if(!cp)return toast('Ganti password hanya tersedia untuk akun PIC.');
 closeChangePw();
 const d=document.createElement('div');d.id='pwDlg';d.className='pw-dlg';
 d.innerHTML=`<div class="pw-card" role="dialog" aria-label="Ganti Password"><h3>🔑 Ganti Password</h3><p class="mt" style="margin:0 0 6px">Akun: <b>${esc(cp.username||cp.name)}</b></p>
  <label for="pw_old">Password saat ini</label><input id="pw_old" type="password" autocomplete="current-password">
  <label for="pw_new">Password baru (min. ${pwMin(cp)} karakter)</label><input id="pw_new" type="password" autocomplete="new-password">
  <label for="pw_new2">Ulangi password baru</label><input id="pw_new2" type="password" autocomplete="new-password" onkeydown="if(event.key==='Enter')saveChangePw()">
  <div id="pw_err" class="pw-err" role="alert"></div>
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn" onclick="closeChangePw()">Batal</button><button class="btn p" onclick="saveChangePw()">Simpan Password</button></div></div>`;
 document.body.appendChild(d);
 $('#pw_old').focus();
}
function closeChangePw(){const d=document.getElementById('pwDlg');if(d)d.remove()}

/** Update 38: panjang minimum password semua akun = 3 karakter (kata sandi awal "123"). */
const pwMin=p=>3;

/** Memvalidasi password lama, lalu menyimpan password baru (hash + salt baru) untuk PIC yang login. */
async function saveChangePw(){
 const cp=curPic(),err=$('#pw_err');
 const fail=m=>{if(err){err.textContent=m;err.style.display='block'}return false};
 if(!cp)return fail('Sesi PIC tidak valid. Silakan login ulang.');
 const o=$('#pw_old').value,n=$('#pw_new').value,n2=$('#pw_new2').value;
 if(!o||!n||!n2)return fail('Semua kolom wajib diisi.');
 if(n.length<pwMin(cp))return fail('Password baru minimal '+pwMin(cp)+' karakter.');
 if(n!==n2)return fail('Ulangi password baru tidak sama.');
 if(n===o)return fail('Password baru harus berbeda dari password saat ini.');
 if(await hashPw(cp.salt||'',o)!==cp.passHash)return fail('Password saat ini salah.');
 const p=S.pics.find(x=>x.id===cp.id);
 if(!p)return fail('Data PIC tidak ditemukan.');
 const salt=newSalt();
 p.salt=salt;p.passHash=await hashPw(salt,n);p.pw=n;p.pwV=1;
 save();closeChangePw();toast('Password berhasil diganti.');
}

/** Menghapus sesi, mengosongkan form, menampilkan kembali overlay login. */
function doLogout(){
 currentUser=null;currentPicId=null;currentUsername=null;picPwShown=new Set();closeChangePw();closeItemDlg();
 authUi();try{window.mimsPresenceSync&&window.mimsPresenceSync()}catch(e){}
 try{localStorage.removeItem('wh_session_v1')}catch(e){}
 $('#loginOverlay').style.display='flex';
 $('#loginUser').value='';
 $('#loginPass').value='';
}

/** Saat boot: bila ada sesi tersimpan yang valid, lewati login; jika tidak tampilkan overlay. */
function checkSession(){
 try{
  const saved=localStorage.getItem('wh_session_v1');
  if(saved&&Object.hasOwn(ACCOUNTS,saved)){
   currentUser=saved;currentPicId=null;currentUsername=saved;
   $('#loginOverlay').style.display='none';
   const acc=ACCOUNTS[saved];
   $('#currentUserBadge').innerHTML=`<span>👤 ${acc.name}</span>`;
   return;
  }
  if(saved&&saved.startsWith('pic:')){
   const pic=(S.pics||[]).find(x=>x.id===saved.slice(4)&&x.username&&x.passHash&&x.active!==false);
   if(pic){
    currentUser=picRole(pic);currentPicId=pic.id;currentUsername=pic.username;
    $('#loginOverlay').style.display='none';
    $('#currentUserBadge').innerHTML=`<span>👤 ${esc('PIC: '+pic.name+(pic.title?' ('+pic.title+')':'')+' · '+roleLabel(picRole(pic)))}</span>`;
    return;
   }
  }
 }catch(e){}
 $('#loginOverlay').style.display='flex';
}

/** Referensi elemen form login. */
const loginForm=document.getElementById('loginForm');

/** Menghubungkan submit form login ke doLogin() (mencegah reload halaman). */
if(loginForm){
 loginForm.addEventListener('submit',function(event){
  event.preventDefault();
  doLogin();
 });
}

/* ==========================================================================
   [09] NAVIGASI & ROUTER TAMPILAN
   --------------------------------------------------------------------------
   Tujuan   : Berpindah menu, menyaring menu per peran, dan menggambar halaman aktif.
   Alur     : go(id) -> cek izin -> V=id -> renderNav() -> render() -> isi #app dengan hasil vXxx().
   Peta tab : render() memuat peta id tab -> fungsi tampilan. Tab baru WAJIB didaftarkan di sini.
   Tombol cepat: quickTx/quickReq mengisi preItem/preReqItem lalu go(); go() menerapkan isian awal itu.
   ========================================================================== */

/** Menggambar menu sesuai peran; pada ponsel memakai dropdown. Menampilkan lencana request dan menandai menu aktif. */
function renderNav(){
 if(!currentUser)return;
 const allowedTabs=ACCOUNTS[currentUser].tabs;
 const reqCount=(S.reqs||[]).length;
 const procCount=(S.reqForms||[]).length;
 const tabs=TABS.filter(t=>allowedTabs.includes(t[0]));
 const selectedTab=V==='master'||V==='pic'?'masters':V;
 const selected=tabs.find(t=>t[0]===selectedTab)||tabs[0];
 const selectedCount=selected[0]==='req'?reqCount:selected[0]==='proc'?procCount:0;
 const renderButtons=handler=>tabs.map(t=>{
  let badgeHtml='';
  if(t[0]==='req'&&reqCount>0)badgeHtml=`<span class="nav-badge">${reqCount}</span>`;
  if(t[0]==='proc'&&procCount>0)badgeHtml=`<span class="nav-badge wa">${procCount}</span>`;
  const active=(t[0]===V||t[0]==='masters'&&(V==='master'||V==='pic'))?'on':'';
  return `<button class="${active}" onclick="${handler}('${t[0]}')"><span>${t[1]}</span>${badgeHtml}</button>`;
 }).join('');
 const mobileButtons=renderButtons('goMobile');
 const desktopButtons=renderButtons('go');
 const nav=$('#nav');
 nav.classList.remove('mobile-open','mobile-closing');
 $('#nav').innerHTML=`<button type="button" class="nav-toggle" aria-controls="mobileNavDropdown" aria-expanded="false" onclick="toggleMobileNav()"><span>${esc(selected[1])}${selectedCount?` (${selectedCount})`:''}</span><span class="nav-toggle-chevron" aria-hidden="true">⌄</span></button><div class="nav-dropdown" id="mobileNavDropdown">${mobileButtons}</div><div class="nav-desktop">${desktopButtons}</div>`;
}

/** Membuka atau menutup daftar navigasi pada layar ponsel. */
function toggleMobileNav(){
 const nav=$('#nav');
 if(!nav)return;
 const open=nav.classList.toggle('mobile-open');
 if(open)nav.classList.remove('mobile-closing');
 const toggle=nav.querySelector('.nav-toggle');
 if(toggle)toggle.setAttribute('aria-expanded',String(open));
}

/** Menutup dropdown dengan animasi sebelum membuka halaman yang dipilih. */
function goMobile(v){
 const nav=$('#nav');
 if(!nav||!nav.classList.contains('mobile-open'))return go(v);
 if(nav.classList.contains('mobile-closing'))return;
 nav.classList.remove('mobile-open');
 nav.classList.add('mobile-closing');
 const toggle=nav.querySelector('.nav-toggle');
 if(toggle)toggle.setAttribute('aria-expanded','false');
 const delay=window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:260;
 setTimeout(()=>go(v),delay);
}

/**
 * Pindah ke tab. Menolak bila peran tidak berhak, mereset editId bila keluar dari form master,
 * lalu menerapkan isian awal dari tombol cepat (preItem / preReqItem / preReqQty).
 */
function go(v){
 if(v==='form')v='master';
 if(currentUser&&!ACCOUNTS[currentUser].tabs.includes(v))return toast('Akses ditolak! Akun Anda tidak memiliki izin untuk menu ini.');
 V=v;
 if(v!=='master')editId=null;
 renderNav();
 render();
 scrollTo(0,0);
 if((v==='in'||v==='out')&&preItem){
  const inp=$('#t_item');
  if(inp){inp.value=preItem;txInfo();$('#t_qty')?.focus()}
  preItem='';
 }
 if(v==='req'&&preReqItem){
  const inp=$('#r_item');
  if(inp){
   inp.value=preReqItem;
   reqInfo();
   if(preReqQty)$('#r_qty').value=preReqQty;
   $('#r_qty')?.focus();
   $('#r_qty')?.select();
  }
  preReqItem='';
  preReqQty='';
 }
}

/** Dari kartu Dashboard: set filter status stok lalu buka Daftar Suku Cadang. */
function filterFromDash(st){
 F.st=st;
 F.q='';
 F.cat='';
 go('list');
}

/** Tombol cepat "Masuk/Keluar" di tabel: buka form transaksi dengan barang terisi. @param ty "in" | "out". */
function quickTx(id,ty){
 const it=findById(id);
 if(!it)return;
 preItem=`${it.sku} · ${it.name}`;
 go(ty);
}

/** Tombol cepat "Pesan": buka form Request dengan barang & jumlah saran (kekurangan dari minimum + 5, memperhitungkan PR berjalan). */
function quickReq(id){
 const it=findById(id);
 if(!it)return;
 preReqItem=`${it.name} (${it.sku})`;
 preReqQty=r3(Math.max(1,(Number(it.min)||1)-((Number(it.stock)||0)+pendQty(it.id))+5));
 go('req');
}

/**
 * Menggambar halaman sesuai V ke dalam #app (dengan animasi). Dipanggil setelah setiap perubahan data.
 * Peta id tab -> fungsi tampilan ada di dalam fungsi ini.
 */
function render(){
 if(!currentUser)return;
 if(!ACCOUNTS[currentUser].tabs.includes(V))V=homeTab();   // jaring pengaman: peran tidak boleh melihat tab di luar haknya
 const html=({
  dash:vDash,
  masters:vMastersHome,
  list:vList,
  req:vReq,
  proc:vProc,
  master:vForm,
  in:()=>vTx('in'),
  out:()=>vTx('out'),
  tx:vRecent,
  opname:vOpname,
  pic:vPicMaster,
  data:vData
 })[V]();
 
 $('#app').innerHTML=`<div class="tab-content">${html}</div>`;
 
 if(V==='list')drawTable();
 updateClock();
}

const nativeSelectValueDescriptor=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');
let fancyControlSequence=0,fancyControlsObserver=null;

function fancyMenuPosition(wrapper,menu,anchor){
 const rect=anchor.getBoundingClientRect();
 const isSug=menu.classList.contains('fancy-suggestion-menu');
 const minW=Math.min(isSug?300:220,innerWidth-16);
 const width=Math.min(Math.max(rect.width,minW),innerWidth-16);
 menu.style.width=width+'px';
 const alignRight=rect.left+width>innerWidth-8;
 wrapper.classList.toggle('align-right',alignRight);
 const left=alignRight?Math.max(8,rect.right-width):Math.max(8,Math.min(rect.left,innerWidth-width-8));
 menu.style.left=left+'px';
 menu.style.right='auto';
 const maxHeight=Math.min(320,innerHeight*.5);
 const below=innerHeight-rect.bottom-8;
 const above=rect.top-8;
 const desired=Math.min((menu.scrollHeight||220)+8,maxHeight);
 const openUp=below<desired&&above>below;
 wrapper.classList.toggle('opens-up',openUp);
 const avail=Math.max(110,Math.min(maxHeight,openUp?above:below));
 menu.style.setProperty('--fancy-max-h',avail+'px');
 if(openUp){
  menu.style.top='auto';
  menu.style.bottom=(innerHeight-rect.top+4)+'px';
 }else{
  menu.style.bottom='auto';
  menu.style.top=(rect.bottom+4)+'px';
 }
}

function fancyControlClose(wrapper,focusTrigger){
 if(!wrapper)return;
 wrapper.classList.remove('is-open','opens-up','align-right');
 const trigger=wrapper.querySelector('.fancy-select-trigger');
 if(trigger){
  trigger.setAttribute('aria-expanded','false');
  if(focusTrigger)trigger.focus();
 }
 const input=wrapper.querySelector('.fancy-autocomplete-input');
 if(input)input.setAttribute('aria-expanded','false');
}

function fancyControlOpen(wrapper){
 document.querySelectorAll('.fancy-select.is-open,.fancy-autocomplete.is-open').forEach(el=>{
  if(el!==wrapper)fancyControlClose(el,false);
 });
 const menu=wrapper.querySelector('.fancy-select-menu,.fancy-suggestion-menu');
 const anchor=wrapper.querySelector('.fancy-select-trigger,.fancy-autocomplete-input');
 if(!menu||!anchor)return;
 fancyMenuPosition(wrapper,menu,anchor);
 wrapper.classList.add('is-open');
 const trigger=wrapper.querySelector('.fancy-select-trigger,.fancy-autocomplete-input');
 if(trigger)trigger.setAttribute('aria-expanded','true');
}

function syncFancySelect(wrapper){
 const select=wrapper.querySelector('select');
 const value=wrapper.querySelector('.fancy-select-value');
 const trigger=wrapper.querySelector('.fancy-select-trigger');
 const optionButtons=wrapper.querySelectorAll('.fancy-select-option');
 if(!select||!value||!trigger)return;
 const selected=select.options[select.selectedIndex];
 value.textContent=selected?selected.textContent.trim():'Pilih opsi';
 trigger.disabled=select.disabled;
 optionButtons.forEach((button,index)=>button.setAttribute('aria-selected',String(index===select.selectedIndex)));
}

function enhanceFancySelect(select){
 if(select.dataset.fancySelect==='1'||!select.parentNode)return;
 const wrapper=document.createElement('div');
 wrapper.className='fancy-select';
 if(select.hasAttribute('style'))wrapper.setAttribute('style',select.getAttribute('style'));
 const trigger=document.createElement('button');
 const menu=document.createElement('div');
 const sequence=++fancyControlSequence;
 trigger.type='button';
 trigger.id='fancy-select-trigger-'+sequence;
 trigger.className='fancy-select-trigger';
 trigger.setAttribute('aria-haspopup','listbox');
 trigger.setAttribute('aria-expanded','false');
 trigger.setAttribute('aria-controls','fancy-select-menu-'+sequence);
 const linkedLabel=select.closest('label')||Array.from(document.querySelectorAll('label[for]')).find(label=>label.htmlFor===select.id);
 const labelText=linkedLabel?linkedLabel.textContent.trim():'';
 trigger.setAttribute('aria-label',select.getAttribute('aria-label')||labelText||'Pilih opsi');
 if(linkedLabel&&linkedLabel.htmlFor===select.id)linkedLabel.htmlFor=trigger.id;
 const selectedText=document.createElement('span');
 selectedText.className='fancy-select-value';
 const chevron=document.createElement('span');
 chevron.className='fancy-select-chevron';
 chevron.setAttribute('aria-hidden','true');
 chevron.textContent='⌄';
 trigger.append(selectedText,chevron);
 menu.id='fancy-select-menu-'+sequence;
 menu.className='fancy-select-menu';
 menu.setAttribute('role','listbox');
 Array.from(select.options).forEach((option,index)=>{
  const item=document.createElement('button');
  item.type='button';
  item.className='fancy-select-option';
  item.setAttribute('role','option');
  item.setAttribute('aria-selected',String(index===select.selectedIndex));
  item.dataset.index=String(index);
  item.textContent=option.textContent.trim();
  item.disabled=option.disabled;
  item.addEventListener('click',()=>{
   select.selectedIndex=index;
   syncFancySelect(wrapper);
   fancyControlClose(wrapper,false);
   select.dispatchEvent(new Event('change',{bubbles:true}));
   if(trigger.isConnected)trigger.focus();
  });
  item.addEventListener('keydown',event=>{
   const items=Array.from(menu.querySelectorAll('.fancy-select-option:not(:disabled)'));
   const current=items.indexOf(item);
   if(event.key==='ArrowDown'||event.key==='ArrowUp'){
    event.preventDefault();
    items[(current+(event.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();
   }else if(event.key==='Escape'){
    event.preventDefault();
    fancyControlClose(wrapper,true);
   }
  });
  menu.appendChild(item);
 });
 select.parentNode.insertBefore(wrapper,select);
 wrapper.append(select,trigger,menu);
 select.dataset.fancySelect='1';
 select.classList.add('fancy-select-native');
 select.tabIndex=-1;
 select.setAttribute('aria-hidden','true');
 if(nativeSelectValueDescriptor&&nativeSelectValueDescriptor.get&&nativeSelectValueDescriptor.set){
  Object.defineProperty(select,'value',{
   configurable:true,
   enumerable:false,
   get(){return nativeSelectValueDescriptor.get.call(this)},
   set(value){nativeSelectValueDescriptor.set.call(this,value);syncFancySelect(wrapper)}
  });
 }
 select.addEventListener('change',()=>syncFancySelect(wrapper));
 trigger.addEventListener('click',()=>wrapper.classList.contains('is-open')?fancyControlClose(wrapper,false):fancyControlOpen(wrapper));
 trigger.addEventListener('keydown',event=>{
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
   event.preventDefault();
   fancyControlOpen(wrapper);
   const active=menu.querySelector(`[data-index="${select.selectedIndex}"]:not(:disabled)`)||menu.querySelector('.fancy-select-option:not(:disabled)');
   active?.focus();
  }else if(event.key==='Escape')fancyControlClose(wrapper,false);
 });
 syncFancySelect(wrapper);
}

function closeFancyAutocomplete(wrapper){
 fancyControlClose(wrapper,false);
}

function updateFancyAutocomplete(input,wrapper){
 const list=document.getElementById(input.dataset.fancyList);
 const menu=wrapper.querySelector('.fancy-suggestion-menu');
 if(!list||!menu)return;
 const toks=input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const matches=Array.from(list.options).filter(option=>{
  if(!toks.length)return true;
  const text=(option.value+' '+option.label+' '+option.textContent).toLowerCase();
  return toks.every(t=>text.includes(t));
 }).slice(0,40);
 menu.replaceChildren();
 matches.forEach((option,index)=>{
  const item=document.createElement('button');
  item.type='button';
  item.className='fancy-suggestion-option';
  item.setAttribute('role','option');
  item.id=menu.id+'-'+index;
  item.textContent=option.value;
  if(option.label&&option.label!==option.value){
   const detail=document.createElement('small');
   detail.textContent=option.label;
   item.appendChild(detail);
  }
  item.addEventListener('click',()=>{
   input.value=option.value;
   closeFancyAutocomplete(wrapper);
   input.dispatchEvent(new Event('input',{bubbles:true}));
   input.dispatchEvent(new Event('change',{bubbles:true}));
  });
  menu.appendChild(item);
 });
 if(matches.length)fancyControlOpen(wrapper);
 else closeFancyAutocomplete(wrapper);
}

function enhanceFancyAutocomplete(input){
 const listId=input.getAttribute('list');
 const list=listId&&document.getElementById(listId);
 if(input.dataset.fancyAutocomplete==='1'||!list||!input.parentNode)return;
 const parent=input.parentNode;
 const wrapper=document.createElement('div');
 wrapper.className='fancy-autocomplete';
 wrapper.style.width=input.style.width||'100%';
 if(input.style.minWidth)wrapper.style.minWidth=input.style.minWidth;
 if(input.style.flex)wrapper.style.flex=input.style.flex;
 const menu=document.createElement('div');
 menu.className='fancy-suggestion-menu';
 menu.id='fancy-suggestion-menu-'+(++fancyControlSequence);
 menu.setAttribute('role','listbox');
 parent.insertBefore(wrapper,input);
 wrapper.append(input,menu);
 input.dataset.fancyAutocomplete='1';
 input.dataset.fancyList=listId;
 input.removeAttribute('list');
 input.classList.add('fancy-autocomplete-input');
 input.setAttribute('role','combobox');
 input.setAttribute('aria-autocomplete','list');
 input.setAttribute('aria-controls',menu.id);
 input.setAttribute('aria-expanded','false');
 list.hidden=true;
 input.addEventListener('focus',()=>updateFancyAutocomplete(input,wrapper));
 input.addEventListener('input',()=>updateFancyAutocomplete(input,wrapper));
 input.addEventListener('blur',()=>setTimeout(()=>{
  if(!wrapper.contains(document.activeElement))closeFancyAutocomplete(wrapper);
 },120));
 input.addEventListener('keydown',event=>{
  if(event.key==='ArrowDown'){
   if(!wrapper.classList.contains('is-open'))updateFancyAutocomplete(input,wrapper);
   const first=menu.querySelector('.fancy-suggestion-option');
   if(first){event.preventDefault();first.focus()}
  }else if(event.key==='Escape')closeFancyAutocomplete(wrapper);
 });
 menu.addEventListener('pointerdown',event=>event.preventDefault());
 menu.addEventListener('keydown',event=>{
  const items=Array.from(menu.querySelectorAll('.fancy-suggestion-option'));
  const current=items.indexOf(document.activeElement);
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
   event.preventDefault();
   items[(current+(event.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();
  }else if(event.key==='Escape'){
   event.preventDefault();
   closeFancyAutocomplete(wrapper);
   input.focus();
  }
 });
}

function enhanceFancyControlTree(root){
 if(!root||root.nodeType!==1)return;
 if(root.matches('select'))enhanceFancySelect(root);
 if(root.matches('input[list]'))enhanceFancyAutocomplete(root);
 root.querySelectorAll('select').forEach(enhanceFancySelect);
 root.querySelectorAll('input[list]').forEach(enhanceFancyAutocomplete);
}

function repositionOpenFancyMenus(){
 document.querySelectorAll('.fancy-select.is-open,.fancy-autocomplete.is-open').forEach(wrapper=>{
  const menu=wrapper.querySelector('.fancy-select-menu,.fancy-suggestion-menu');
  const anchor=wrapper.querySelector('.fancy-select-trigger,.fancy-autocomplete-input');
  if(!menu||!anchor||!anchor.isConnected){fancyControlClose(wrapper,false);return}
  const r=anchor.getBoundingClientRect();
  if(r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth){fancyControlClose(wrapper,false);return}
  fancyMenuPosition(wrapper,menu,anchor);
 });
}

function startFancyControls(){
 const app=document.getElementById('app');
 if(!app||!document.body||fancyControlsObserver)return;
 enhanceFancyControlTree(app);
 fancyControlsObserver=new MutationObserver(records=>{
  records.forEach(record=>record.addedNodes.forEach(enhanceFancyControlTree));
 });
 fancyControlsObserver.observe(document.body,{childList:true,subtree:true});
 document.addEventListener('pointerdown',event=>{
  const target=event.target instanceof Element?event.target:null;
  if(!target)return;
  if(!target.closest('.fancy-select'))document.querySelectorAll('.fancy-select.is-open').forEach(el=>fancyControlClose(el,false));
  if(!target.closest('.fancy-autocomplete'))document.querySelectorAll('.fancy-autocomplete.is-open').forEach(closeFancyAutocomplete);
  if(!target.closest('#r_item,#reqSug'))reqSugClose();
 });
 window.addEventListener('resize',repositionOpenFancyMenus);
 document.addEventListener('scroll',event=>{
  const t=event.target instanceof Element?event.target:null;
  if(t&&t.closest('.fancy-select-menu,.fancy-suggestion-menu'))return;
  repositionOpenFancyMenus();
  if(t&&t.closest('#reqSug'))return;
  const reqEl=document.getElementById('reqSug'),reqInp=$('#r_item');
  if(reqEl&&reqEl.classList.contains('is-open')){
   if(!reqInp||!reqInp.isConnected){reqSugClose();return}
   const r=reqInp.getBoundingClientRect();
   if(r.bottom<0||r.top>innerHeight){reqSugClose();return}
   const w=Math.min(Math.max(r.width,520),innerWidth-16);
   reqEl.style.width=w+'px';reqEl.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';
   const below=innerHeight-r.bottom;
   if(below<220&&r.top>below){reqEl.style.top='auto';reqEl.style.bottom=(innerHeight-r.top+4)+'px'}
   else{reqEl.style.bottom='auto';reqEl.style.top=(r.bottom+4)+'px'}
  }
 },{capture:true,passive:true});
}

/* ==========================================================================
   [10] FITUR: DASHBOARD
   --------------------------------------------------------------------------
   Tujuan   : Ringkasan kondisi persediaan dan aktivitas gudang.
   Menu     : tab "dash" -> vDash(). Akses: semua peran.
   Isi      : 5 kartu ringkasan (klik = filter di Daftar Suku Cadang), pengingat backup,
              grafik penerimaan vs pemakaian (1 hari / 7 hari / 30 hari), Peringatan Stok,
              tabel Sparepart Sedang Dipesan (maks. 10 item), Stok per Kategori, donut Kondisi Stok & Status Request, Transaksi Terakhir,
              Barang Paling Sering Dipakai.
   Data     : S.items, S.tx (tanpa isInit/isAdj untuk grafik & analisis), S.reqForms, S.reqArchive, S.meta.
              Tabel Sparepart Sedang Dipesan = baris Form PR berjalan (S.reqForms) yang belum lengkap diterima.
   Alur     : chartPeriod diubah setChartPeriod() -> render() ulang.
   Cara ubah: Kartu/seksi baru -> tambahkan di template vDash(). Hitungan donut -> dashboardStatusChartsHtml().
              Tabel Sparepart Sedang Dipesan -> orderedPartsRows() (data) + dashboardOrderedHtml() (tampilan).
   ========================================================================== */

/** Menggambar daftar batang horizontal. @param rows [[label,nilai],...] @param f fungsi format nilai. */
function bars(rows,f){
 const m=Math.max(1,...rows.map(r=>r[1]));
 return rows.map(r=>`<div class="br"><span>${esc(r[0])}</span><i><b style="width:${r[1]/m*100}%"></b></i><em>${f(r[1])}</em></div>`).join('')||'<div class="mt">Belum ada data</div>';
}

/** Mengganti periode grafik ("1" | "7" | "30") lalu render ulang. */
function setChartPeriod(p){chartPeriod=p;render()}

/**
 * Menyusun data & HTML grafik batang penerimaan vs pemakaian sesuai chartPeriod.
 * 1 hari = per jam 07.00-17.00; 7 hari = per hari; 30 hari = per minggu. Transaksi isInit/isAdj tidak dihitung.
 * @returns {title, html}
 */
function dashboardChart(){return memoBy('chart',chartPeriod+'|'+today(),dashboardChartRaw)}
function dashboardChartRaw(){
 const todayKey=today(),rows=[];let title='',legacy=0;
 if(chartPeriod==='1'){
  title='Penerimaan & Pemakaian Hari Ini (Jam Kerja 07:00 – 17:00 WIB)';
  for(let h=7;h<=17;h++)rows.push({label:String(h).padStart(2,'0')+'.00',in:0,out:0,hour:h});
  S.tx.filter(t=>t.date===todayKey&&!t.isInit&&!t.isAdj).forEach(t=>{
   if(!t.time){legacy++;return}
   const h=Number(String(t.time).slice(0,2));
   if(h>=7&&h<=17){
    const r=rows.find(x=>x.hour===h);
    if(r)r[t.type==='in'?'in':'out']+=Number(t.qty)||0;
   }else{
    legacy++;
   }
  });
 }else if(chartPeriod==='7'){
  title='Penerimaan & Pemakaian 7 Hari per Hari (WIB)';
  for(let d=6;d>=0;d--){const key=dateOffset(todayKey,-d),dt=new Date(key+'T12:00:00Z');rows.push({key,label:dt.toLocaleDateString('id-ID',{weekday:'short',timeZone:'Asia/Jakarta'}),sub:key.slice(8,10)+'/'+key.slice(5,7),in:0,out:0})}
  S.tx.filter(t=>t.date>=rows[0].key&&t.date<=todayKey&&!t.isInit&&!t.isAdj).forEach(t=>{const r=rows.find(x=>x.key===t.date);if(r)r[t.type==='in'?'in':'out']+=Number(t.qty)||0});
 }else{
  title='Penerimaan & Pemakaian 30 Hari per Minggu (WIB)';
  const first=dateOffset(todayKey,-29);
  for(let w=0;w<5;w++){const a=dateOffset(first,w*7),b=dateOffset(first,Math.min(w*7+6,29));rows.push({key:a,end:b,label:'Minggu '+(w+1),sub:a.slice(8,10)+'/'+a.slice(5,7)+'–'+b.slice(8,10)+'/'+b.slice(5,7),in:0,out:0})}
  S.tx.filter(t=>t.date>=first&&t.date<=todayKey&&!t.isInit&&!t.isAdj).forEach(t=>{const r=rows.find(x=>t.date>=x.key&&t.date<=x.end);if(r)r[t.type==='in'?'in':'out']+=Number(t.qty)||0});
 }
 const max=Math.max(1,...rows.flatMap(r=>[r.in,r.out]));
 const barsHtml=rows.map(r=>`<div class="chart-col" title="${r.label}: diterima ${r.in}, dipakai ${r.out}"><div class="chart-bars"><span style="height:${r.in/max*100}%;background:var(--ok)"></span><span style="height:${r.out/max*100}%;background:var(--er)"></span></div><small>${r.label}</small>${chartPeriod==='1'?'':`<small class="chart-sub">${r.sub||''}</small>`}</div>`).join('');
 const sumIn=rows.reduce((a,r)=>a+r.in,0),sumOut=rows.reduce((a,r)=>a+r.out,0);
 return {title,html:`<div class="chart-toolbar"><div class="chart-period">${[['1','1 Hari'],['7','7 Hari'],['30','30 Hari']].map(([v,l])=>`<button class="btn s ${chartPeriod===v?'p':''}" onclick="setChartPeriod('${v}')">${l}</button>`).join('')}</div><div class="lg"><i style="background:var(--ok)"></i>Diterima<i style="background:var(--er)"></i>Dipakai</div></div><div class="chart-summary"><span>Diterima <b>${num(sumIn)}</b></span><span>Dipakai <b>${num(sumOut)}</b></span><span>Selisih <b>${sumIn-sumOut>=0?'+':''}${num(sumIn-sumOut)}</b></span></div><div class="chart-area ${chartPeriod==='1'?'hourly':''}">${barsHtml}</div>${chartPeriod==='1'&&legacy?`<p class="chart-note">${legacy} transaksi di luar jam kerja (07:00–17:00) atau tanpa catatan jam tidak ditampilkan pada grafik jam kerja.</p>`:''}`};
}

/** Kartu peringatan bila backup JSON terakhir > 7 hari atau belum pernah (membaca S.meta.lastBackupAt). */
function backupReminderHtml(){
 const last=S.meta?.lastBackupAt?new Date(S.meta.lastBackupAt):null;
 const age=last?Math.floor((Date.now()-last.getTime())/86400000):null;
 if(age!==null&&age<=7)return '';
 return `<div class="card" style="margin:12px 0;border:1px solid var(--er);background:color-mix(in srgb,var(--er) 7%,var(--sf))"><b style="color:var(--er)">⚠️ Pengingat Backup JSON</b><p class="mt" style="margin:6px 0 10px">${last?`Backup terakhir ${age} hari lalu. Sudah lebih dari 7 hari, segera buat cadangan.`:'Belum ada riwayat backup JSON. Buat backup pertama untuk melindungi data.'}</p>${currentUser==='user'?'<button class="btn p s" onclick="expJSON()">💾 Backup Sekarang</button>':'<span class="mt">Hubungi User utama untuk melakukan backup.</span>'}</div>`;
}

/**
 * Analisis pemakaian dari S.tx: "usage" = 8 barang paling sering keluar. Dihitung dalam satu kali pemindaian S.tx dan di-cache.
 */
function inventoryInsights(){
 return memoBy('insights','',()=>{
  const outCnt=new Map(), outQty=new Map();
  S.tx.forEach(t=>{
   if(t.isInit||t.isAdj||t.type!=='out')return;
   outCnt.set(t.item,(outCnt.get(t.item)||0)+1);
   outQty.set(t.item,(outQty.get(t.item)||0)+(Number(t.qty)||0));
  });
  const usage=S.items.map(i=>({i,count:outCnt.get(i.id)||0,qty:outQty.get(i.id)||0})).filter(x=>x.count>0).sort((a,b)=>b.count-a.count||b.qty-a.qty).slice(0,8);
  return {usage};
 });
}

/** Kartu "Barang Paling Sering Dipakai" (peringkat berdasarkan jumlah kali keluar). */
function inventoryInsightsHtml(){
 const x=inventoryInsights();
 const used=x.usage.map((a,n)=>`<div class="row"><span><b>${n+1}. ${esc(a.i.sku)}</b> · ${esc(a.i.name)}<small class="mt">Keluar ${a.count} kali · Total ${num(a.qty)} ${esc(a.i.unit)}</small></span><b>${a.count}x</b></div>`).join('')||'<p class="mt">Belum ada riwayat pemakaian.</p>';
 return `<div class="card"><h3>🔥 Barang Paling Sering Dipakai</h3>${used}</div>`;
}

/** Dua donut SVG: Kondisi Stok (Aman/Menipis/Habis per jenis barang) dan Status Request (Belum diterima / Sebagian / Selesai per dokumen PR). */
function dashboardStatusChartsHtml(){
 // Kondisi stok dihitung per jenis sparepart dengan konversi angka yang aman.
 const items=Array.isArray(S.items)?S.items:[];
 let safe=0,low=0,out=0;
 items.forEach(i=>{
  const stock=Number(i.stock)||0;
  const min=Number(i.min)||0;
  if(stock<=0)out++;
  else if(stock<=min)low++;
  else safe++;
 });
 const total=items.length;

 // Gabungkan dokumen aktif dan arsip tanpa menghitung ID yang sama dua kali.
 const active=Array.isArray(S.reqForms)?S.reqForms:[];
 const archived=Array.isArray(S.reqArchive)?S.reqArchive:[];
 const seen=new Set();
 const archSet=new Set(archived);   // Update 41: pencarian O(1) menggantikan archived.includes()
 let waiting=0,partial=0,completed=0;
 [...active,...archived].forEach(f=>{
  if(!f || (f.id && seen.has(f.id)))return;
  if(f.id)seen.add(f.id);
  const rows=Array.isArray(f.items)?f.items:[];
  const started=rows.filter(x=>x && (x.received===true||rowRecv(x)>0)).length;
  const full=rows.filter(x=>x && x.received===true).length;
  if(archSet.has(f)){
   completed++;
  }else if(rows.length===0 || started===0){
   waiting++;
  }else if(full<rows.length){
   partial++;
  }else{
   completed++;
  }
 });

 const donut=(parts,colors,sum)=>{
  const R=15.9155; // keliling = 100, sehingga nilai dash = persen
  const total=parts.reduce((a,p)=>a+Math.max(0,Number(p.value)||0),0);
  const pctOf=v=>total>0?Math.max(0,Number(v)||0)/total*100:0;
  let cursor=0;
  const active=parts.filter(p=>(Number(p.value)||0)>0).length;
  const gap=active>1?1.2:0; // jarak kecil antar segmen
  const segs=parts.map((p,i)=>{
   const pct=pctOf(p.value);
   if(pct<=0)return '';
   const len=Math.max(0.01,pct-gap);
   const el=`<circle class="seg" cx="21" cy="21" r="${R}" stroke="${colors[i]}" stroke-dasharray="${len.toFixed(3)} ${(100-len).toFixed(3)}" stroke-dashoffset="${(-cursor).toFixed(3)}"><title>${p.label}: ${num(p.value)} (${pct.toFixed(1).replace('.',',')}%)</title></circle>`;
   cursor+=pct;
   return el;
  }).join('');
  const label=parts.map(p=>`${p.label}: ${num(p.value)}`).join(', ');
  return `<div class="status-donut-wrap"><div class="status-donut-box"><svg class="status-donut" viewBox="0 0 42 42" role="img" aria-label="${label}"><circle class="track" cx="21" cy="21" r="${R}"/>${segs}</svg><div class="status-donut-hole"><b>${num(total)}</b><small>Total</small></div></div><div class="status-legend">${parts.map((p,i)=>`<div><i style="background:${colors[i]}"></i><span>${p.label}</span><b>${num(p.value)}</b><em>${pctOf(p.value).toFixed(0)}%</em></div>`).join('')}</div></div>`;
 };
 return `<div class="grid two status-chart-grid"><div class="card"><h3>📊 Kondisi Stok</h3>${donut([{label:'Aman',value:safe},{label:'Menipis',value:low},{label:'Habis',value:out}],['#16a34a','#eab308','#dc2626'],total)}<p class="mt" style="margin-top:8px">Berdasarkan jumlah jenis sparepart.</p></div><div class="card"><h3>📋 Status Request</h3>${donut([{label:'Belum diterima',value:waiting},{label:'Diterima sebagian',value:partial},{label:'Selesai',value:completed}],['#f59e0b','#3b82f6','#16a34a'],waiting+partial+completed)}<p class="mt" style="margin-top:8px">Berdasarkan jumlah dokumen request aktif dan arsip selesai.</p></div></div>`;
}

/** Baris PR berjalan yang belum lengkap diterima (= sparepart yang sedang dipesan), PR terlama di atas. Di-cache per perubahan data. */
function orderedPartsRows(){
 return memoBy('ordered','',()=>{
  const out=[];
  (Array.isArray(S.reqForms)?S.reqForms:[]).forEach(f=>{
   if(!f)return;
   (Array.isArray(f.items)?f.items:[]).forEach(x=>{
    if(!x||x.received)return;
    const remain=rowRemain(x);
    if(remain<=0)return;
    out.push({f,x,remain,got:rowRecv(x)});
   });
  });
  out.sort((a,b)=>String(a.f.date||'').localeCompare(String(b.f.date||''))||String(a.f.docNo||'').localeCompare(String(b.f.docNo||''),undefined,{numeric:true}));
  return out;
 });
}

/** Buka Proses Request pada tab "Dalam Proses" dengan Form PR tertentu terbuka (dipakai tabel Sparepart Sedang Dipesan di Dashboard). */
function openProcForm(formId){
 procTab='active';
 openFormId=formId;
 go('proc');
}

/** Kartu tabel "Sparepart Sedang Dipesan" di Dashboard: semua barang pada Form PR berjalan yang belum diterima lengkap. */
function dashboardOrderedHtml(){
 const MAX=10;                                   // Dashboard hanya menampilkan 10 baris teratas (PR terlama); sisanya di Proses Request
 const all=orderedPartsRows(),rows=all.slice(0,MAX);
 const prCount=new Set(all.map(r=>r.f.id)).size;
 const more=all.length>MAX;
 const partBadge='background:rgba(59,130,246,.15);color:#3b82f6';
 const head=`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px"><div><h3 style="margin:0">🛒 Sparepart Sedang Dipesan (${num(all.length)})</h3><small class="mt" style="display:block;margin-top:2px">${all.length?(more?'Menampilkan '+num(MAX)+' dari '+num(all.length)+' item':num(all.length)+' item')+' pada '+num(prCount)+' Form PR yang belum diterima lengkap · PR terlama di atas':'Seluruh barang pada Form PR sudah diterima'}</small></div><button class="btn s" onclick="go('proc')">Lihat Proses Request</button></div>`;
 if(!all.length)return `<div class="card" style="margin-top:14px">${head}<div class="mt" style="padding:6px 0">Tidak ada sparepart yang sedang dipesan.</div></div>`;
 const body=rows.map((r,n)=>{
  const {f,x,remain,got}=r,unit=esc(x.unit||'');
  const status=got>0?`<span class="b" style="${partBadge}">🔵 Sebagian</span>`:`<span class="b wa">⏳ Belum Diterima</span>`;
  return `<tr><td class="c">${n+1}</td><td><b>${esc(x.sku)}</b></td><td>${esc(x.name)}${x.note?`<small>${esc(x.note)}</small>`:''}</td><td><button type="button" class="lnk" title="Buka Form PR ini di Proses Request" onclick="openProcForm('${esc(f.id)}')">${esc(f.docNo)}</button><small>Dipesan: ${esc(f.date||'-')}</small></td><td>${prAgeBadge(f)}</td><td class="r">${num(x.qty)} ${unit}</td><td class="r">${num(got)} ${unit}</td><td class="r"><b style="color:var(--wa)">${num(remain)}</b> ${unit}</td><td>${status}</td></tr>`;
 }).join('');
 return `<div class="card" style="margin-top:14px">${head}<div class="tw" style="border:1px solid var(--bd)"><table><thead><tr><th class="c" style="width:42px">No</th><th>Kode</th><th>Nama Sparepart</th><th>No. PR / Tanggal Pesan</th><th>Umur PR</th><th class="r">Dipesan</th><th class="r">Sudah Datang</th><th class="r">Belum Datang</th><th>Status</th></tr></thead><tbody>${body}</tbody></table></div>${more?`<div class="mt" style="font-size:12px;margin-top:10px">Menampilkan ${num(MAX)} dari ${num(all.length)} item. <button type="button" class="lnk" onclick="go('proc')">Lihat semua di Proses Request</button></div>`:''}</div>`;
}

/** Tampilan halaman Dashboard (menyusun semua kartu dan memanggil fungsi di atas). */
function vDash(){
 const it=S.items,tot=it.reduce((a,i)=>a+i.stock,0);
 const low=it.filter(i=>i.stock>0&&i.stock<=i.min),out=it.filter(i=>i.stock<=0),ok=it.filter(i=>i.stock>i.min);
 const chart=dashboardChart();
 const byCat=cats().map(c=>[c,it.filter(i=>i.cat===c).reduce((a,i)=>a+i.stock,0)]);
 const locs=[...new Set(it.map(i=>i.loc.split('-')[0]).filter(Boolean))].length;
 const critAll=[...out,...low].filter(i=>i.notify!==false);
 const mutedCnt=[...out,...low].filter(i=>i.notify===false).length;
 const alert=critAll.slice(0,8).map(i=>`<div class="row"><span><b>${esc(i.sku)}</b> · ${esc(i.name)}<small class="mt">Rak ${esc(i.loc)} · Min: ${num(i.min)} ${esc(i.unit)}</small></span><span style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><label class="chk-wrap" title="Hapus centang untuk mematikan notifikasi & mengecualikan dari Auto Input Request" style="font-weight:500;color:var(--mt);margin-right:2px"><input type="checkbox" checked onchange="toggleItemNotify('${i.id}',this.checked)"><span>Notif</span></label><b>${num(i.stock)}</b> ${badge(i)}${pendBadge(i)} <button class="btn s p" title="Buat Request Pembelian Sparepart" onclick="quickReq('${i.id}')">＋ Restock</button></span></div>`).join('')||'<div class="mt">Semua stok aman 🎉 (atau notifikasi stok kritis dimatikan)</div>';
 const rec=S.tx.slice(-7).reverse().map(t=>`<div class="row"><span>${esc(txName(t))}<small class="mt">${esc(t.date)}${t.time?' · '+esc(t.time)+' WIB':''}${t.pic?' · 👤 '+esc(t.pic):''}${t.note?' · '+esc(t.note):''}</small></span><b style="color:var(--${t.type==='in'?'ok':'er'})">${t.type==='in'?'+':'−'}${num(t.qty)} ${esc(txUnit(t))}</b></div>`).join('')||'<div class="mt">Belum ada transaksi</div>';
 const kp=(l,v,s,act)=>`<div class="card kp" onclick="${act}" title="Klik untuk melihat detail"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
 
 return `<div class="page-head"><div><h2>Dashboard Maintenance</h2><p class="page-subtitle">Ringkasan kondisi persediaan dan aktivitas spare part (Peran: <b>${ACCOUNTS[currentUser].name}</b>)</p></div><div class="page-actions"><button class="btn" onclick="go('req')">🛒 Request (${(S.reqs||[]).length})</button><button class="btn" onclick="go('proc')">⏳ Proses Request (${(S.reqForms||[]).length})</button><button class="btn p" onclick="go('in')">＋ Barang Masuk</button><button class="btn d" onclick="go('out')">－ Barang Keluar</button></div></div>
 <div class="grid k">
  ${kp('Jenis Suku Cadang',num(it.length),cats().length+' kategori · '+locs+' zona',"filterFromDash('')")}
  ${kp('Total Stok Fisik',num(tot),'unit di semua lokasi',"filterFromDash('')")}
  ${kp('Stok Aman',num(ok.length),'klik untuk filter Aman',"filterFromDash('Aman')")}
  ${kp('Stok Menipis',num(low.length),'klik untuk filter Menipis',"filterFromDash('Menipis')")}
  ${kp('Stok Habis',num(out.length),'klik untuk filter Habis',"filterFromDash('Habis')")}
 </div>
 <div class="card" style="margin-top:12px;font-size:13px"><b>Keterangan status stok (Klik kartu di atas untuk memfilter):</b> <span class="b ok">Aman</span> stok di atas minimum &nbsp;·&nbsp; <span class="b wa">Menipis</span> stok sama dengan atau di bawah minimum &nbsp;·&nbsp; <span class="b er">Habis</span> stok 0</div>
 ${backupReminderHtml()}
 ${abBannerHtml()}
 <div class="grid two">
  <div class="card"><h3>${chart.title}</h3>${chart.html}</div>
  <div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px"><h3 style="margin:0">⚠️ Peringatan Stok (${critAll.length})</h3><div style="display:flex;gap:6px;align-items:center">${mutedCnt>0?`<button class="btn s" title="Kelola di Daftar Suku Cadang" onclick="go('list')">🔕 ${mutedCnt} Notif Nonaktif</button>`:''}${critAll.length?`<button class="btn s" onclick="go('req')">Ke Tab Request →</button>`:''}</div></div>${alert}</div>
 </div>
 ${dashboardOrderedHtml()}
 <div class="grid"><div class="card"><h3>Stok per Kategori (unit)</h3>${bars(byCat,num)}</div></div>
 ${dashboardStatusChartsHtml()}
 <div class="grid two"><div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><h3 style="margin:0">Transaksi Terakhir</h3><button class="btn s" onclick="go('tx')">Lihat Semua</button></div>${rec}</div>
 ${inventoryInsightsHtml()}</div>`;
}

/* ==========================================================================
   [11] FITUR: DAFTAR SUKU CADANG (Inventory)
   --------------------------------------------------------------------------
   Tujuan   : Tabel master barang dengan pencarian, filter kategori/status, urutan, dan aksi cepat.
   Menu     : tab "list" -> vList() (kerangka) + drawTable() (isi tabel, dipanggil ulang tanpa render penuh).
   Akses    : semua peran melihat; Pesan = semua; Masuk/Keluar = bukan supervisor;
              Edit/Hapus = hanya user.
   Data     : S.items; filter di variabel F.
   Alur     : ketik/ubah filter -> F diperbarui -> drawTable(). Tombol Export membuka dialog laporan (bagian 19).
   Cara ubah: Kolom tabel -> drawTable() + <thead> di vList(). Kriteria filter/urut -> filteredInventoryItems().
   ========================================================================== */

/** Kerangka halaman: judul, toolbar pencarian/filter/urutan, legenda status, dan tabel kosong yang diisi drawTable(). */
function vList(){
 TBL_LIM=TBL_PAGE;   // Update 41: render penuh = mulai lagi dari halaman pertama tabel
 return `<div class="page-head"><div><h2>Daftar Suku Cadang (Inventory)</h2><p class="page-subtitle">Kelola master data, pantau saldo, atur ceklis notifikasi stok kritis/auto-request, dan lakukan transaksi cepat.</p></div><div class="page-actions"><button class="btn" onclick="openExportDialog()">🖨️ Export Laporan (PDF)</button>${['user','supervisor'].includes(currentUser)?`<button class="btn p" onclick="go('master')">+ Master Spare Part Baru</button>`:''}</div></div>
 <div class="inventory-toolbar">
  <div class="search-wrap"><input id="q" placeholder="Cari kode, nama, lokasi, atau supplier…" value="${esc(F.q)}" oninput="F.q=this.value;tblSearch()"></div>
  <select aria-label="Filter kategori" onchange="F.cat=this.value;tblFilter()"><option value="">Semua kategori</option>${cats().map(c=>`<option ${F.cat===c?'selected':''}>${esc(c)}</option>`).join('')}</select>
  <select aria-label="Filter status" onchange="F.st=this.value;tblFilter()">${[['','Semua status'],['Aman','Aman'],['Menipis','Menipis'],['Habis','Habis']].map(o=>`<option value="${o[0]}" ${F.st===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select>
  <select aria-label="Urutkan" onchange="F.sort=this.value;tblFilter()">${[['name','Nama A–Z'],['sku','Kode A–Z'],['stock','Stok terendah'],['loc','Lokasi'],['created_desc','Waktu dimasukkan (terbaru)'],['created_asc','Waktu dimasukkan (terlama)']].map(o=>`<option value="${o[0]}" ${F.sort===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select>
  ${F.q||F.cat||F.st?`<button class="btn s" onclick="F={q:'',cat:'',st:'',sort:F.sort};render()">Reset Filter</button>`:''}
 </div>
 <p class="inventory-summary"><span class="b ok">Aman</span> di atas minimum &nbsp; <span class="b wa">Menipis</span> sama dengan/di bawah minimum &nbsp; <span class="b er">Habis</span> stok nol &nbsp;·&nbsp; Centang <b>Notif & Auto-Req</b> agar barang masuk Peringatan Stok & Auto Input Request saat menipis/habis.</p>
 <div class="card table-card"><div class="tw"><table><thead><tr><th>Kode</th><th>Nama Spare Part</th><th>Kategori</th><th>Lokasi</th><th class="r">Stok</th><th class="r">Minimum</th><th>Status</th><th class="c" title="Aktifkan/Matikan Notifikasi Habis/Menipis & Auto Input Request">Notif & Auto-Req</th><th>Aksi</th></tr></thead><tbody id="tb"></tbody></table></div><div id="cnt" class="table-meta"></div></div>`;
}

/** Barang setelah filter F (teks, kategori, status) dan urutan F.sort. Dipakai tabel dan laporan Export. */
const TXT_COLL=new Intl.Collator();   // Update 41: sama hasilnya dengan localeCompare() tanpa argumen, tetapi jauh lebih cepat
const _hayCache=new WeakMap();
/** Teks pencarian (huruf kecil) sebuah barang; di-cache per barang dan dihitung ulang hanya bila isinya berubah. */
function itemHay(i){
 const sig=[i.sku,i.name,i.loc,i.sup].join(' ');
 const c=_hayCache.get(i);
 if(c&&c.sig===sig)return c.h;
 const h=sig.toLowerCase();
 _hayCache.set(i,{sig,h});
 return h;
}
function filteredInventoryItems(){
 const toks=F.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const r=S.items.filter(i=>{
  if(F.cat&&i.cat!==F.cat)return false;
  if(F.st&&stat(i)[0]!==F.st)return false;
  if(!toks.length)return true;
  const h=itemHay(i);
  return toks.every(t=>h.includes(t));
 });
 const so={name:(a,b)=>TXT_COLL.compare(a.name,b.name),stock:(a,b)=>a.stock-b.stock,loc:(a,b)=>TXT_COLL.compare(a.loc,b.loc),sku:(a,b)=>skuCollator.compare(String(a.sku||''),String(b.sku||'')),created_desc:(a,b)=>(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0),created_asc:(a,b)=>(Date.parse(a.createdAt)||0)-(Date.parse(b.createdAt)||0)}[F.sort];
 return r.sort(so||(()=>0));
}

/** Mengisi isi tabel (#tb) dan penghitung (#cnt) sesuai filter; tombol aksi disesuaikan peran. */
const TBL_PAGE=150;   // Update 41: tabel digambar bertahap (150 baris per halaman) agar halaman tetap ringan walau barang ribuan
let TBL_LIM=TBL_PAGE;
const tblSearch=debounce(()=>{if(V!=='list'||!$('#tb'))return;TBL_LIM=TBL_PAGE;drawTable()},120);
function tblFilter(){TBL_LIM=TBL_PAGE;drawTable()}
function tblMore(){TBL_LIM+=TBL_PAGE;drawTable()}
function drawTable(){
 const tb=$('#tb'),cnt=$('#cnt');
 if(!tb)return;
 const canTab=t=>ACCOUNTS[currentUser].tabs.includes(t);   // tombol aksi hanya tampil bila peran punya menu terkait
 let r=filteredInventoryItems();
 const hasImg=new Set((S.images||[]).map(x=>x.id));
 const shown=r.length>TBL_LIM?r.slice(0,TBL_LIM):r;
 tb.innerHTML=shown.map(i=>{
  const notifOn=i.notify!==false;
  return `<tr><td><b>${esc(i.sku)}</b></td><td><button type="button" class="lnk" title="Klik untuk melihat gambar & detail" onclick="openItemDlg('${i.id}')">${esc(i.name)}</button>${hasImg.has(i.id)?' <span title="Ada gambar">📷</span>':''}${i.sup?`<small>Supplier: ${esc(i.sup)}</small>`:''}${!notifOn?`<small style="color:var(--wa)">🔕 Notifikasi & Auto-Request Nonaktif</small>`:''}</td><td>${esc(i.cat)}</td><td>${esc(i.loc)}</td><td class="r"><b>${num(i.stock)}</b> ${esc(i.unit)}${pendQty(i.id)>0?`<small>+${num(pendQty(i.id))} dalam PR</small>`:''}</td><td class="r">${num(i.min)}</td><td>${badge(i)}</td>
  <td class="c">
   <label class="chk-wrap" title="${notifOn?'Notifikasi Aktif: Masuk Peringatan Stok & Auto Input Request saat menipis/habis':'Notifikasi Nonaktif: Tidak masuk Peringatan Stok & Auto Input Request'}">
    <input type="checkbox" ${notifOn?'checked':''} onchange="toggleItemNotify('${i.id}',this.checked)">
    <span style="color:var(--${notifOn?'ok':'mt'})">${notifOn?'Aktif':'Mati'}</span>
   </label>
  </td>
  <td><div class="act-group">
   ${canTab('req')?`<button class="btn s p" title="Pesan / Request Sparepart" onclick="quickReq('${i.id}')">🛒 Pesan</button>`:''}
   ${canTab('in')?`<button class="btn s ok" title="Catat Barang Masuk" onclick="quickTx('${i.id}','in')">＋ Masuk</button>`:''}
   ${canTab('out')?`<button class="btn s d" title="Catat Barang Keluar" onclick="quickTx('${i.id}','out')" ${i.stock<=0?'disabled style="opacity:.4;cursor:not-allowed"':''}>－ Keluar</button>`:''}
   ${currentUser==='user'?`<button class="btn s" onclick="edit('${i.id}')">Edit</button>
   <button class="btn s d" onclick="delItem('${i.id}')">${pend===i.id?'Yakin?':'Hapus'}</button>`:''}
  </div></td></tr>`;
 }).join('')||'<tr><td colspan="10" class="mt">Tidak ada data yang cocok dengan filter</td></tr>';
 if(shown.length<r.length)tb.insertAdjacentHTML('beforeend',`<tr><td colspan="10" class="c"><button class="btn s" onclick="tblMore()">Tampilkan ${Math.min(TBL_PAGE,r.length-shown.length)} lagi (${shown.length} dari ${r.length})</button></td></tr>`);
 if(cnt)cnt.textContent=shown.length<r.length?('Menampilkan '+shown.length+' dari '+r.length+' item yang cocok (total '+S.items.length+' item)'):(r.length+' dari '+S.items.length+' item ditampilkan');
}

/* ---------- Gambar sparepart ---------- */
/** Hanya data-URL gambar base64 yang dirender (data dari Firebase dianggap tidak tepercaya). */
const IMG_RE=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/;
/* Update 43: indeks gambar (Map) dibangun ulang hanya saat data berubah; bila tidak ketemu dicari linear (aman). */
let _imgMap=null,_imgArr=null,_imgLen=-1,_imgVer=-1;
function imgIndex(){
 const a=S.images||[];
 if(_imgMap&&_imgArr===a&&_imgLen===a.length&&_imgVer===dataVer)return _imgMap;
 const m=new Map();
 for(const x of a)if(x&&!m.has(x.id))m.set(x.id,x);
 _imgMap=m;_imgArr=a;_imgLen=a.length;_imgVer=dataVer;
 return m;
}
const imgSrc=id=>{
 let x=imgIndex().get(id);
 if(!x||x.id!==id)x=(S.images||[]).find(v=>v.id===id);
 return x&&IMG_RE.test(String(x.data||''))?x.data:'';
};

/** Memperkecil gambar (sisi terpanjang maks. 640 px) dan mengubahnya ke JPEG agar ringan disimpan & disinkronkan. */
function compressImage(file,maxSide=640,q=0.72){
 return new Promise((res,rej)=>{
  const fr=new FileReader();
  fr.onerror=()=>rej(new Error('File tidak dapat dibaca'));
  fr.onload=()=>{
   const im=new Image();
   im.onerror=()=>rej(new Error('File bukan gambar yang valid'));
   im.onload=()=>{
    const k=Math.min(1,maxSide/Math.max(im.naturalWidth,im.naturalHeight));
    const w=Math.max(1,Math.round(im.naturalWidth*k)),h=Math.max(1,Math.round(im.naturalHeight*k));
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,w,h);g.drawImage(im,0,0,w,h);
    let out=c.toDataURL('image/jpeg',q);
    if(out.length>200000)out=c.toDataURL('image/jpeg',0.5);
    res(out);
   };
   im.src=fr.result;
  };
  fr.readAsDataURL(file);
 });
}

/** Dialog detail sparepart: menampilkan gambar. User juga dapat menambah/mengganti/menghapus gambar. */
function openItemDlg(id){
 const it=findById(id);if(!it)return;
 closeItemDlg();
 const src=imgSrc(id),isU=currentUser==='user';
 const d=document.createElement('div');d.id='itemDlg';d.className='pw-dlg';
 d.onclick=e=>{if(e.target===d)closeItemDlg()};
 d.innerHTML=`<div class="pw-card img-card" role="dialog" aria-label="Detail Suku Cadang"><h3>${esc(it.name)}</h3>
  <p class="mt" style="margin:0 0 8px">${esc(it.sku)} · ${esc(it.cat||'-')} · Lokasi ${esc(it.loc||'-')}</p>
  ${src?`<img class="item-img" src="${src}" alt="Gambar ${esc(it.name)}">`:'<div class="item-img-empty">🖼️ Belum ada gambar</div>'}
  ${isU?`<input id="itemImgFile" type="file" accept="image/*" style="display:none" onchange="pickItemImage('${id}',this)">
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn p" onclick="document.getElementById('itemImgFile').click()">${src?'Ganti Gambar':'Tambah Gambar'}</button>${src?`<button class="btn d" onclick="removeItemImage('${id}')">Hapus Gambar</button>`:''}</div>
  <small class="mt">Gambar otomatis diperkecil (maks. 640 px) agar ringan.</small>`:''}
  <div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn" onclick="closeItemDlg()">Tutup</button></div></div>`;
 document.body.appendChild(d);
}
function closeItemDlg(){const d=document.getElementById('itemDlg');if(d)d.remove()}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeItemDlg()});

/** Menyimpan gambar sparepart yang dipilih. Hanya User. */
async function pickItemImage(id,inp){
 if(currentUser!=='user')return toast('Akses ditolak! Hanya User yang dapat menambah gambar.');
 const f=inp.files&&inp.files[0];inp.value='';
 if(!f)return;
 if(!/^image\//.test(f.type))return toast('File harus berupa gambar (JPG/PNG/WebP).');
 if(f.size>15*1024*1024)return toast('Ukuran gambar terlalu besar (maks. 15 MB).');
 try{
  const data=await compressImage(f);
  if(!IMG_RE.test(data))return toast('Gambar tidak dapat diproses.');
  if(!Array.isArray(S.images))S.images=[];
  const e=S.images.find(x=>x.id===id),at=new Date().toISOString();
  if(e){e.data=data;e.by=actor();e.at=at}else S.images.push({id,data,by:actor(),at});
  save();toast('Gambar tersimpan.');
  openItemDlg(id);if(V==='list')drawTable();
 }catch(err){toast('Gagal memproses gambar: '+((err&&err.message)||err))}
}

/** Menghapus gambar sparepart. Hanya User. */
function removeItemImage(id){
 if(currentUser!=='user')return toast('Akses ditolak! Hanya User yang dapat menghapus gambar.');
 S.images=(S.images||[]).filter(x=>x.id!==id);
 save();toast('Gambar dihapus.');
 openItemDlg(id);if(V==='list')drawTable();
}

/** Mengaktifkan/mematikan notifikasi stok menipis/habis & keikutsertaan dalam Auto Input Request. */
function toggleItemNotify(id,isChecked){
 const it=findById(id);
 if(!it)return;
 it.notify=Boolean(isChecked);
 save();
 toast(it.notify?`🔔 Notifikasi & Auto Input untuk "${it.name}" diaktifkan`:`🔕 Notifikasi & Auto Input untuk "${it.name}" dimatikan`);
 if(V==='list')drawTable();
 else render();
}

/** Membuka form Master Barang untuk mengedit barang. Hanya user. */
function edit(id){
 if(currentUser!=='user')return toast('Akses ditolak! Hanya User utama yang dapat mengedit master barang.');
 editId=id;V='master';renderNav();render();scrollTo(0,0);
}

/** Hapus barang dengan konfirmasi dua klik. Ditolak bila barang masih ada di draft/Form PR. Hanya user. */
function delItem(id){
 if(currentUser!=='user')return toast('Akses ditolak! Hanya User utama yang dapat menghapus master barang.');
 const usedIn=itemUsageRef(id);
 if(usedIn)return toast('Tidak dapat dihapus: barang masih ada di '+usedIn+'. Selesaikan atau hapus dulu.');
 if(pend===id){
  const it=findById(id);
  if(it)(S.tx||[]).forEach(t=>{if(t&&t.item===id){if(!t.sku)t.sku=it.sku;if(!t.name)t.name=it.name;if(!t.unit)t.unit=it.unit}});
  S.items=S.items.filter(i=>i.id!==id);
  S.images=(S.images||[]).filter(x=>x.id!==id);
  pend=null;save();toast('Suku cadang dihapus (riwayat transaksi tetap terjaga)');drawTable();
 }else{pend=id;drawTable();setTimeout(()=>{if(pend===id){pend=null;if(V==='list')drawTable()}},3000)}
}

/* ==========================================================================
   [12] FITUR: MASTER BARANG (tambah / edit)
   --------------------------------------------------------------------------
   Tujuan   : Form menambah barang baru atau mengedit barang yang ada.
   Menu     : tab "master" -> vForm() (diakses dari menu Master, atau tombol Edit di tabel).
   Akses    : user = tambah & edit; supervisor = hanya tambah; admin = tidak ada.
   Data     : S.items, S.tx.
   Aturan   : kode (sku) unik. Barang baru dengan stok > 0 membuat transaksi "Stok awal" (isInit).
              Mengubah stok saat edit membuat transaksi penyesuaian (isAdj).
   Kode otomatis: kolom Kode HANYA-BACA (tidak bisa diketik); saveItem() menghitung kode sendiri, bukan dari isian form.
              Memilih kategori mengisi kode berikutnya (mis. MEK-004) lewat nextCode(). Nomor yang kosong dipakai lebih
              dulu (terkecil). Mode edit: mengganti kategori mengisi ulang kode sesuai kategori baru (catChg()); kode lama menjadi
              kosong dan dipakai barang baru di kategori itu. Kembali ke kategori asal = kode asli dipulihkan.
   Cara ubah: Field baru -> ikuti panduan "Menambah field pada barang" (dokumentasi bagian 8B).
   ========================================================================== */

/** Tampilan form Master Barang (mode tambah bila editId null, mode edit bila terisi). */
function vForm(){
 if(currentUser!=='user'&&!(currentUser==='supervisor'&&!editId))return `<div class="card" style="padding:24px;text-align:center"><h3 style="color:var(--er)">Akses Dibatasi</h3><p class="mt">Akun ${ACCOUNTS[currentUser].name} tidak memiliki izin mengakses registrasi master barang baru.</p><button class="btn p" onclick="go('list')">Kembali ke Daftar Inventori</button></div>`;
 const i=editId?S.items.find(x=>x.id===editId):{},v=k=>esc(i[k]??'');
 const notifOn=i.notify!==false;
 const f=(id,l,t,k,x='')=>`<div><label for="f_${id}">${l}</label><input id="f_${id}" type="${t}" value="${v(k)}" ${x}></div>`;
 return `<div class="page-head"><div><h2>${editId?'Edit Master Spare Part':'Registrasi Master Spare Part Baru'}</h2><p class="page-subtitle">${editId?'Perubahan jumlah stok pada menu ini akan otomatis tercatat sebagai transaksi penyesuaian (adjustment).':'Gunakan form ini untuk mendaftarkan kode spare part baru ke dalam sistem.'}${currentUser==='supervisor'?' Supervisor dapat menambahkan barang baru; pengeditan dan penghapusan master tetap khusus User utama.':''}</p></div><div class="page-actions"><button class="btn p" onclick="go('in')">Ke Form Restock (Barang Masuk) →</button></div></div><div class="card form-card"><div class="fm">
 <div class="form-section-title">Identitas Spare Part</div>
 ${f('sku',editId?'Kode Spare Part (otomatis, ikut kategori)':'Kode Spare Part (otomatis)','text','sku','readonly placeholder="Pilih kategori terlebih dahulu"')}${f('name','Nama Spare Part *','text','name','placeholder="Masukkan nama komponen"')}
 <div><label for="f_catsel">Kategori *</label><select id="f_catsel" onchange="catChg()"><option value="">— Pilih kategori —</option>${cats().map(c=>`<option ${i.cat===c?'selected':''}>${esc(c)}</option>`).join('')}<option value="__new">+ Kategori baru…</option></select><input id="f_cat" placeholder="Nama kategori baru" style="display:none;margin-top:8px" oninput="catChg()"></div>
 ${f('sup','Supplier','text','sup','placeholder="Nama supplier (opsional)"')}
 <div class="form-section-title">Lokasi & Parameter Persediaan</div>
 ${f('loc','Lokasi Rak','text','loc','placeholder="Contoh: A-01 / WH-02"')}${f('unit','Satuan','text','unit','placeholder="pcs, unit, liter, kg"')}
 ${f('stock',editId?'Stok Saat Ini (Koreksi Fisik)':'Stok Awal','text','stock','inputmode="decimal" oninput="cleanDec(this)"')}${f('min','Stok Minimum','text','min','inputmode="decimal" oninput="cleanDec(this)"')}
 <div style="grid-column:1/-1;margin-top:4px;padding:10px 12px;background:var(--sf2);border:1px solid var(--bd);border-radius:8px">
  <label class="chk-wrap" style="font-size:13px;color:var(--tx)">
   <input type="checkbox" id="f_notify" ${notifOn?'checked':''}>
   <span>Aktifkan Notifikasi Peringatan Stok Habis / Menipis & Sertakan dalam Auto Input Request Sparepart</span>
  </label>
  <small class="mt" style="display:block;margin-top:4px;margin-left:26px">Jika ceklis dimatikan, spare part ini tidak akan muncul di Peringatan Stok Dashboard dan tidak akan dimasukkan otomatis saat tombol Auto Input Stok Kritis ditekan.</small>
 </div>
 </div><div class="form-actions"><button class="btn p" onclick="saveItem()">Simpan Master Data</button><button class="btn" onclick="go('list')">Batal</button></div></div>`;
}

/** Nilai kategori yang dipilih; bila "kategori baru" ambil dari kolom teks. */
function catVal(){const s=$('#f_catsel').value;return s==='__new'?$('#f_cat').value.trim():s}

/**
 * Saat kategori diganti: tampilkan/sembunyikan kolom kategori baru dan isi kode otomatis.
 * Mode tambah : kode berikutnya untuk kategori itu.
 * Mode edit   : kategori diganti -> kode ikut kategori baru (nomor kosong dipakai lebih dulu); kembali ke kategori asal
 *               (atau kategori dikosongkan) -> kode asli barang dipulihkan. Kode lama yang ditinggalkan menjadi kosong
 *               dan akan dipakai barang baru di kategori lamanya (lihat nextCode()).
 */
function catChg(){
 const s=$('#f_catsel').value;$('#f_cat').style.display=s==='__new'?'':'none';
 const c=catVal();
 if(!editId){$('#f_sku').value=nextCode(c);return}
 const it=S.items.find(x=>x.id===editId);if(!it)return;
 $('#f_sku').value=(!c||c===it.cat)?it.sku:nextCode(c,editId);
}

/**
 * Membuat kode barang berikutnya untuk sebuah kategori: awalan yang paling umum di kategori itu (atau 3 huruf dari nama kategori)
 * + nomor urut 3 digit, contoh MEK-004. Nomor yang KOSONG (belum terdaftar, mis. karena barangnya pindah kategori atau dihapus)
 * dipakai lebih dulu, dimulai dari nomor terkecil; bila tidak ada yang kosong, lanjut ke nomor terbesar + 1.
 * @param c         nama kategori
 * @param excludeId (opsional) id barang yang sedang diedit; kodenya dianggap belum terpakai
 */
function nextCode(c,excludeId){
 if(!c)return'';
 const pool=S.items.filter(i=>i.id!==excludeId);
 const cnt={};pool.filter(i=>i.cat===c).forEach(i=>{const p=String(i.sku).split('-')[0];cnt[p]=(cnt[p]||0)+1});
 const p=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0]||(c.replace(/[^A-Za-z]/g,'').toUpperCase()+'XXX').slice(0,3);
 const used=new Set();
 pool.forEach(i=>{const x=String(i.sku).match(/^(.*)-(\d+)$/);if(x&&x[1]===p)used.add(+x[2])});
 let n=1,code=p+'-001';
 while(used.has(n)||pool.some(i=>String(i.sku||'').toLowerCase()===code.toLowerCase())){n++;code=p+'-'+String(n).padStart(3,'0')}
 return code;
}

/**
 * Validasi lalu menyimpan barang baru / perubahan. Menolak kode ganda; mencatat transaksi stok awal atau penyesuaian.
 * Setelah sukses pindah ke Daftar Suku Cadang.
 */
/** Update 39: kunci nama untuk pembanding duplikat (huruf kecil, tanpa tanda baca & spasi). "Bearing - 6204" == "bearing 6204". */
function normNama(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'')}
/** Kelompok barang yang namanya sama setelah dinormalisasi (hanya kelompok berisi lebih dari satu barang). */
function dupGroups(){const m=new Map();S.items.forEach(i=>{const k=normNama(i.name);if(!k)return;if(!m.has(k))m.set(k,[]);m.get(k).push(i)});return [...m.values()].filter(g=>g.length>1)}
/** Kartu "Cek Duplikat Komponen" di menu Master (User & Supervisor). */
function dupCardHtml(){
 if(!['user','supervisor'].includes(currentUser))return '';
 const gs=dupGroups();
 const body=gs.length?gs.map(g=>`<div class="row"><span><b>${esc(g[0].name)}</b><small class="mt">${g.map(i=>`<button type="button" class="lnk" onclick="openItemDlg('${i.id}')">${esc(i.sku)} · ${esc(i.name)}</button>`).join(' · ')}</small></span></div>`).join(''):'<p class="mt">Tidak ada komponen ganda terdeteksi.</p>';
 return `<div class="card" style="margin-top:14px"><h3>⚠️ Cek Duplikat Komponen (${gs.length} kelompok)</h3><p class="mt">Barang berikut namanya sama setelah tanda baca dan spasi diabaikan. Gabungkan secara manual dengan menghapus salah satunya setelah stok dan riwayatnya dipastikan.</p>${body}</div>`;
}
/** Menyelaraskan salinan sku, nama, dan satuan pada Draft Request, Form PR berjalan, dan antrean Stock Opname (Arsip PR historis tidak diubah). */
function syncActiveItemSnapshots(item){
 if(!item||!item.id)return;
 [...(S.reqs||[]),...(S.reqForms||[]).flatMap(f=>f.items||[])].forEach(r=>{
  if(r&&r.itemId===item.id){r.sku=item.sku;r.name=item.name;r.unit=item.unit}
 });
 if(typeof OPQ!=='undefined'&&Array.isArray(OPQ)){
  OPQ.forEach(r=>{
   if(r&&r.itemId===item.id){
    r.sku=item.sku;r.name=item.name;r.unit=item.unit;
    r.systemQty=r3(Number(item.stock)||0);
    r.diff=r3((Number(r.actualQty)||0)-r.systemQty);
   }
  });
 }
}
function saveItem(){
 if(currentUser!=='user'&&!(currentUser==='supervisor'&&!editId))return toast('Akses ditolak! Supervisor hanya dapat menambahkan master barang baru, bukan mengubah barang yang sudah ada.');
 const g=id=>{const el=$('#f_'+id);return el?el.value.trim():''};
 const oldItem=editId?S.items.find(x=>x.id===editId):null;
 const notifyEl=$('#f_notify');
 const notifyVal=notifyEl?Boolean(notifyEl.checked):(oldItem?oldItem.notify!==false:true);
 const cat=catVal();
 // Kode TIDAK diambil dari isian form (kolom Kode hanya-baca): selalu dihitung otomatis agar tidak ada kode ganda.
 // Tambah = nomor kosong terkecil di kategori. Edit = kode tetap bila kategori sama (dan tidak bentrok dengan barang lain);
 // bila kategori diganti, atau kode lama ternyata bentrok, ambil nomor kosong terkecil di kategori itu.
 const keepSku=Boolean(oldItem&&oldItem.cat===cat&&oldItem.sku&&!S.items.some(i=>String(i.sku||'').toLowerCase()===String(oldItem.sku).toLowerCase()&&i.id!==oldItem.id));
 const sku=!cat?'':(keepSku?oldItem.sku:nextCode(cat,oldItem?oldItem.id:undefined));
 const o={sku,name:g('name'),cat,loc:g('loc'),unit:g('unit')||'pcs',stock:Math.max(0,parseDec(g('stock'))),min:Math.max(0,parseDec(g('min'))),sup:g('sup'),notify:notifyVal};
 if(!o.sku||!o.name||!o.cat)return toast('Pilih kategori dan isi nama suku cadang');
 if(S.items.some(i=>String(i.sku||'').toLowerCase()===o.sku.toLowerCase()&&i.id!==editId))return toast('Kode sudah dipakai oleh barang lain');
 const dupNm=S.items.find(i=>i.id!==editId&&normNama(i.name)&&normNama(i.name)===normNama(o.name));
 if(dupNm)return toast('Nama mirip dengan "'+dupNm.name+'" (kode '+dupNm.sku+'). Gunakan barang yang sudah ada.');
 let codeNote='';
 if(editId){
  const existing=S.items.find(i=>i.id===editId);
  if(!existing){editId=null;return toast('Data barang yang akan diedit tidak ditemukan. Muat ulang halaman lalu coba kembali.');}
  const diff=r3(o.stock-(Number(existing.stock)||0));
  const oldSku=existing.sku;
  Object.assign(existing,o);
  if(oldSku!==o.sku)codeNote=' · Kode baru: '+o.sku;
  syncActiveItemSnapshots(existing);
  if(diff!==0){
   S.tx.push({id:uid(),date:today(),time:wibTime(),item:existing.id,sku:existing.sku,name:existing.name,unit:existing.unit,type:diff>0?'in':'out',qty:r3(Math.abs(diff)),pic:actor(),by:currentUser,isAdj:true,note:'Penyesuaian stok manual (Edit Master)'});
  }
 }else{
  const n={id:uid(),...o,createdAt:new Date().toISOString()};
  S.items.push(n);
  codeNote=' · Kode: '+n.sku;
  if(n.stock>0){
   S.tx.push({id:uid(),date:today(),time:wibTime(),item:n.id,sku:n.sku,name:n.name,unit:n.unit,type:'in',qty:n.stock,pic:actor(),by:currentUser,note:'Stok awal',isInit:true});
  }
 }
 save();toast('Master suku cadang tersimpan'+codeNote);go('list');
}

/* ==========================================================================
   [13] FITUR: SUKU CADANG MASUK & KELUAR (+ riwayatnya)
   --------------------------------------------------------------------------
   Tujuan   : Mencatat barang masuk (penerimaan manual) dan keluar (pengambilan oleh PIC),
              lengkap dengan riwayat dan laporan PDF.
   Menu     : tab "in" dan "out" -> vTx('in'|'out'). Akses: user & admin (supervisor ditolak).
   Aturan   : keluar > stok ditolak; barang keluar wajib PIC terdaftar di Master PIC;
              membatalkan transaksi masuk ditolak bila stok sekarang lebih kecil; transaksi hasil
              penerimaan PR tidak bisa dihapus dari sini (batalkan lewat Proses Request).
   Data     : S.items (stok berubah), S.tx. Filter periode di RG, batas baris tampil di LIM.
   Alur     : isi form -> saveTx() -> stok & riwayat diperbarui -> go(type).
   Cara ubah: Kolom riwayat -> vTx(). Aturan validasi -> saveTx(). Laporan PDF riwayat -> expPDF().
   ========================================================================== */

/** Filter periode riwayat per jenis: {p:"all"|"1"|"3"|"6"|"12"|"c" (bulan / custom), from, to}. */
const RG={in:{p:'all',from:'',to:'',q:''},out:{p:'all',from:'',to:'',q:''}};

/** Batas jumlah baris riwayat yang ditampilkan (rec = Transaksi Terakhir, in, out); default 100. */
const LIM={rec:100,in:100,out:100};

/** Daftar pemeriksaan transaksi sementara; stok belum berubah sampai tombol konfirmasi ditekan. */
const TXQ={in:[],out:[]};
/* Antrean pemeriksaan (TXQ & OPQ) disimpan di localStorage agar tidak hilang saat halaman dimuat ulang. */
const QUEUE_KEY='wh_queue_v1';
function qSave(){try{localStorage.setItem(QUEUE_KEY,JSON.stringify({txq:TXQ,opq:OPQ}))}catch(e){}}
function qLoad(){
 try{
  const v=JSON.parse(localStorage.getItem(QUEUE_KEY)||'null');
  if(!v)return;
  if(v.txq&&Array.isArray(v.txq.in)&&Array.isArray(v.txq.out)){TXQ.in=v.txq.in;TXQ.out=v.txq.out}
  if(Array.isArray(v.opq))OPQ=v.opq;
 }catch(e){}
}

/** Rentang tanggal [dari, sampai] aktif untuk riwayat sesuai RG. */
/** Tanggal WIB n bulan yang lalu. Bila tanggal tidak ada di bulan tujuan, dipakai hari terakhir bulan itu (31 Maret -> 28/29 Februari). */
function monthsAgo(n){
 const [y,m,d]=today().split('-').map(Number);
 const last=new Date(Date.UTC(y,m-1-n+1,0)).getUTCDate();
 return new Date(Date.UTC(y,m-1-n,Math.min(d,last))).toISOString().slice(0,10);
}

function rng(ty){
 const r=RG[ty];
 if(r.p==='all')return['',''];
 if(r.p==='c'){let a=r.from,b=r.to;if(a&&b&&a>b){const z=a;a=b;b=z}return[a,b]}
 return[monthsAgo(+r.p),today()];
}

/** Daftar transaksi suatu jenis dalam rentang RG, terbaru di atas. */
/** Update 41: seluruh transaksi urut terbaru di atas (tanggal+jam). Di-cache per perubahan data; HASILNYA JANGAN DIUBAH (pakai filter/slice untuk salinan). */
let _txSortCache=null;
function txSorted(){
 const c=_txSortCache;
 if(c&&c.arr===S.tx&&c.len===S.tx.length&&c.ver===dataVer)return c.res;
 const rows=S.tx.map((t,i)=>({t,k:(t.date||'')+(t.time||''),i}));
 rows.sort((a,b)=>TXT_COLL.compare(b.k,a.k)||b.i-a.i);   // kunci sama -> yang lebih baru dimasukkan tampil lebih dulu (sama seperti reverse() lama)
 const res=rows.map(x=>x.t);
 _txSortCache={arr:S.tx,len:S.tx.length,ver:dataVer,res};
 return res;
}
const _histCache={};
function hist(ty){
 const[f,t]=rng(ty),q=(RG[ty].q||'').trim().toLowerCase();
 const key=ty+'|'+f+'|'+t+'|'+q, ts=txSorted(), c=_histCache[ty];
 if(c&&c.key===key&&c.src===ts)return c.res;   // hbar() + vTx() + drawHist() memanggil hist() berulang kali
 const res=ts.filter(x=>x.type===ty&&(!f||x.date>=f)&&(!t||x.date<=t)&&(!q||String(x.note||'').toLowerCase().includes(q)));
 _histCache[ty]={key,src:ts,res};
 return res;
}

/** Toolbar riwayat: pilihan periode, tanggal custom, jumlah data, dan tombol PDF. */
function hbar(ty){
 const r=RG[ty],n=hist(ty).length,[f,t]=rng(ty);
 return `<div class="tb"><select onchange="setRG('${ty}','p',this.value)">${[['all','Semua periode'],['1','1 Bulan Terakhir'],['3','3 Bulan Terakhir'],['6','6 Bulan Terakhir'],['12','1 Tahun Terakhir'],['c','Atur Tanggal']].map(o=>`<option value="${o[0]}" ${r.p===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select><input list="noteDl_${ty}" placeholder="Filter Catatan (mis. Line Aska)" value="${esc(r.q||'')}" onchange="setRG('${ty}','q',this.value)"><datalist id="noteDl_${ty}">${[...new Set(S.tx.filter(x=>x.type===ty&&x.note).map(x=>x.note))].slice(0,50).map(n=>`<option value="${esc(n)}">`).join('')}</datalist>${r.p==='c'?`<span class="mt" style="align-self:center">Dari</span><input type="date" value="${r.from}" onchange="setRG('${ty}','from',this.value)"><span class="mt" style="align-self:center">sampai</span><input type="date" value="${r.to}" onchange="setRG('${ty}','to',this.value)">`:''}<button class="btn p" onclick="expPDF('${ty}')">🖨️ Export PDF</button></div><div class="mt" style="font-size:12px;margin-bottom:6px">${n} transaksi${f||t?' · periode '+(f||'awal')+' s/d '+(t||'sekarang'):''}${n>LIM[ty]?' · tabel menampilkan '+LIM[ty]+' terbaru, PDF memuat semuanya':''}</div>`;
}

/** Mengubah filter periode lalu menggambar ulang riwayat saja (tanpa render penuh). */
function setRG(ty,k,v){RG[ty][k]=v;LIM[ty]=100;drawHist(ty)}

/** Menggambar ulang toolbar (#hb) dan baris riwayat (#hrows) dari vTx(). */
function drawHist(ty){
 const hb=$('#hb'),hr=$('#hrows');
 if(!hb||!hr)return;
 const d=document.createElement('div');
 d.innerHTML=vTx(ty);
 hb.innerHTML=d.querySelector('#hb').innerHTML;
 hr.innerHTML=d.querySelector('#hrows').innerHTML;
}

/** Membuka jendela cetak (PDF) untuk riwayat masuk/keluar pada periode terpilih. Perlu izin pop-up. */
function expPDF(ty){
 const H=hist(ty),[f,t]=rng(ty),title='Riwayat Suku Cadang '+(ty==='in'?'Masuk':'Keluar');
 const w=window.open('','_blank');
 if(!w){toast('Izinkan pop-up browser untuk mencetak PDF');return}
 const rows=H.map(x=>`<tr><td>${esc(x.date)}${x.time?' '+esc(x.time):''}</td><td>${esc(txSku(x))}</td><td>${esc(txName(x))}</td><td class="num">${num(x.qty)} ${esc(txUnit(x))}</td><td>${esc(x.pic||'-')}</td><td>${esc(x.note||'-')}</td></tr>`).join('');
 const pdfTitle='Riwayat-Suku-Cadang-'+(ty==='in'?'Masuk':'Keluar')+'-'+((f||t)?((f||'awal')+'_sd_'+(t||'sekarang')):today());
 w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${esc(pdfTitle)}</title><style>
 @page{size:A4 portrait;margin:14mm}*{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#202938;margin:0}
 h1{font-size:18px;margin:0 0 4px}p{font-size:11px;color:#5d6878;margin:0 0 14px}
 table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd3df;padding:7px 9px;text-align:left}th{background:#eef2f7;font-weight:700}td.num{text-align:right;font-variant-numeric:tabular-nums}
 tbody tr:nth-child(even){background:#f8fafc}
 </style></head><body><h1>${title}</h1><p>Periode: ${f||t?(f||'awal')+' s/d '+(t||'sekarang'):'Semua periode'} &nbsp;|&nbsp; ${RG[ty].q?'Catatan: '+esc(RG[ty].q)+' &nbsp;|&nbsp; ':''}Dicetak: ${today()} ${wibTime()} WIB &nbsp;|&nbsp; Total Transaksi: ${H.length}</p>
 <table><thead><tr><th>Tanggal & Jam (WIB)</th><th>Kode</th><th>Nama Suku Cadang</th><th>Jumlah</th><th>${ty==='in'?'PIC Penerima':'PIC Pengambil'}</th><th>Catatan</th></tr></thead><tbody>${rows||'<tr><td colspan="6" style="text-align:center;padding:16px">Tidak ada transaksi pada periode ini</td></tr>'}</tbody></table>
 <script>window.onload=()=>{window.focus();window.print()}<\/script></body></html>`);
 w.document.close();
}

/** Tampilan form + riwayat untuk barang masuk/keluar. */
function vTx(ty){
 const hAll=hist(ty);
 const rows=hAll.slice(0,LIM[ty]).map(t=>{
  const gone=!findById(t.item);
  return `<tr><td>${esc(t.date)}<small>${t.time?esc(t.time)+' WIB':'-'}</small></td><td><b>${esc(txSku(t))}</b> · ${esc(txName(t))}${gone?'<small class="mt">(master dihapus)</small>':''}</td><td><span class="b ${t.type==='in'?'ok':'er'}">${t.type==='in'?'Terima':'Pakai'}</span></td><td class="r"><b>${num(t.qty)}</b> ${esc(txUnit(t))}</td><td><b>${esc(t.pic||'-')}</b>${t.picTitle?`<small>${esc(t.picTitle)}</small>`:''}${t.by?`<small>Input: ${esc(t.by)}</small>`:''}</td><td>${esc(t.note||'-')}</td><td>${txCancelActionHtml(t,`()=>drawHist('${ty}')`)}</td></tr>`;
 }).join('')||'<tr><td colspan="7" class="mt">Belum ada transaksi</td></tr>';
 const moreRow=hAll.length>LIM[ty]?`<tr><td colspan="7" class="c"><button class="btn s" onclick="LIM['${ty}']+=100;drawHist('${ty}')">Tampilkan 100 lagi (${LIM[ty]} dari ${hAll.length})</button></td></tr>`:'';
 return `<div class="page-head"><div><h2>${ty==='in'?'➕ Suku Cadang Masuk (Restock)':'➖ Suku Cadang Keluar (Pemakaian)'}</h2><p class="page-subtitle">${ty==='in'?'Tambahkan beberapa sparepart ke daftar pemeriksaan, periksa kembali, lalu konfirmasi untuk menambah stok.':'Tambahkan beberapa sparepart beserta PIC ke daftar pemeriksaan, periksa kembali, lalu konfirmasi untuk mengurangi stok.'}</p></div>${ty==='in'?`<div class="page-actions"><button class="btn" onclick="go('proc')">⏳ Cek Penerimaan dari Proses Request</button>${['user','supervisor'].includes(currentUser)?'<button class="btn" onclick="go(\'master\')">+ Buat Master Baru</button>':''}</div>`:''}</div>
 <div class="card"><div class="fm">
  <div><label>Suku Cadang (ketik nama atau kode) *</label><input id="t_item" list="tl" placeholder="mis. bearing atau MEK-001" autocomplete="off" oninput="txInfo()"><datalist id="tl">${S.items.map(i=>`<option value="${esc(i.sku)} · ${esc(i.name)}">Stok: ${num(i.stock)} ${esc(i.unit)} (${stat(i)[0]})</option>`).join('')}</datalist><div id="t_info" class="mt" style="font-size:12px;margin-top:4px"></div></div>
  <input id="t_type" type="hidden" value="${ty}">
  <div><label>Jumlah *</label><input id="t_qty" type="text" inputmode="decimal" oninput="cleanDec(this)" placeholder="Ketik jumlah…"></div>
  <div><label>${ty==='out'?'PIC Pengambilan Barang':'PIC Penerima Barang'}${curPic()?'':' *'}</label>${picFieldHtml('t_pic')}</div>
  <div><label>Catatan (No. PO / Work Order / Mesin)</label><input id="t_note" placeholder="${ty==='in'?'Contoh: PO-2026-089 dari Supplier':'Contoh: WO-104 Perbaikan Mesin Welding Line 2'}"></div>
  <div><label>Tanggal (WIB)</label><input id="t_date" type="date" value="${today()}"></div>
  <div><label>Waktu (WIB)</label><input id="t_time" type="time" value="${wibTime()}"></div>
 </div>
 <div style="margin-top:16px"><button class="btn ${ty==='in'?'p':'d'}" onclick="addTxToQueue()">${ty==='in'?'＋ Tambahkan ke Daftar Barang Masuk':'＋ Tambahkan ke Daftar Barang Keluar'}</button></div></div>
 <div id="txQueue" style="margin-top:14px">${txQueueHtml(ty)}</div>
 <div class="card tw" style="margin-top:14px"><h3>Riwayat ${ty==='in'?'Masuk':'Keluar'}</h3><div id="hb">${hbar(ty)}</div><table><thead><tr><th>Tanggal & Jam</th><th>Suku Cadang</th><th>Jenis</th><th class="r">Jumlah</th><th>${ty==='in'?'PIC Penerima':'PIC Pengambil'}</th><th>Catatan</th><th>Aksi</th></tr></thead><tbody id="hrows">${rows}${moreRow}</tbody></table></div>`;
}

/** Mencari barang dari teks pilihan form ("SKU · Nama", SKU, atau nama). */
function findItem(s){
 s=String(s||'').trim().toLowerCase();if(!s)return null;
 const m=S.items.filter(i=>
  (i.sku+' · '+i.name).toLowerCase()===s||
  (i.name+' ('+i.sku+')').toLowerCase()===s||
  String(i.sku||'').toLowerCase()===s||
  String(i.name||'').toLowerCase()===s
 );
 if(m.length===1)return m[0];
 const toks=s.split(/\s+/).filter(Boolean);
 const p=S.items.filter(i=>{const h=(i.sku+' '+i.name).toLowerCase();return toks.every(t=>h.includes(t))});
 return p.length===1?p[0]:null;
}

/** Menampilkan info stok/satuan barang yang dipilih di form transaksi. */
function txInfo(){
 const i=findItem($('#t_item').value);
 $('#t_info').innerHTML=i?`Stok saat ini: <b>${num(i.stock)} ${esc(i.unit)}</b> · Minimum: ${num(i.min)} · Lokasi: ${esc(i.loc)} · ${badge(i)}`:'';
}

/**
 * Membuat tampilan daftar pemeriksaan. Menambahkan barang ke daftar belum mengubah stok.
 */
function txQueueHtml(ty){
 const q=TXQ[ty]||[];
 const total=q.reduce((s,x)=>s+x.qty,0);
 const rows=q.map((x,n)=>{
  const it=findById(x.item)||{};
  return `<tr>
   <td>${n+1}</td><td><b>${esc(it.sku||'-')}</b><small>${esc(it.name||'-')}</small></td>
   <td class="r"><b>${num(x.qty)}</b> ${esc(it.unit||'')}</td>
   <td>${esc(x.pic||'-')}${x.picTitle?`<small>${esc(x.picTitle)}</small>`:''}</td>
   <td>${esc(x.date)}<small>${esc(x.time||'-')} WIB</small></td>
   <td>${esc(x.note||'-')}</td>
   <td><button class="btn s d" onclick="removeTxQueueItem('${ty}',${n})">Hapus</button></td>
  </tr>`;
 }).join('');
 return `<div class="card">
  <div class="row" style="justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
   <div><h3>📋 Daftar Pemeriksaan Barang ${ty==='in'?'Masuk':'Keluar'}</h3>
    <p class="mt">Periksa seluruh barang terlebih dahulu. Stok dan riwayat belum berubah sebelum konfirmasi akhir.</p></div>
   <span class="b ${ty==='in'?'ok':'er'}">${q.length} baris · Total ${num(total)}</span>
  </div>
  ${q.length?`<div class="tw" style="margin-top:10px"><table><thead><tr><th>No.</th><th>Barang</th><th class="r">Jumlah</th><th>PIC</th><th>Tanggal & Jam</th><th>Catatan</th><th>Aksi</th></tr></thead><tbody>${rows}</tbody></table></div>
   <div class="form-actions" style="margin-top:14px;justify-content:flex-end">
    <button class="btn" onclick="clearTxQueue('${ty}')">Kosongkan Daftar</button>
    <button class="btn ${ty==='in'?'p':'d'}" onclick="commitTxQueue('${ty}')">${ty==='in'?'✓ Konfirmasi & Simpan Semua Barang Masuk':'✓ Konfirmasi & Simpan Semua Barang Keluar'} (${q.length} barang)</button>
   </div>`:`<div class="mt" style="padding:16px;text-align:center;border:1px dashed var(--bd);border-radius:10px;margin-top:10px">Belum ada barang dalam daftar. Tambahkan barang dari formulir di atas.</div>`}
 </div>`;
}

/** Tambahkan satu baris transaksi ke daftar pemeriksaan, tanpa mengubah stok. */
function addTxToQueue(){
 const type=$('#t_type').value;
 if(type!=='in'&&type!=='out')return toast('Jenis transaksi tidak valid.');
 const it=findItem($('#t_item').value),q=r3(parseDec($('#t_qty').value));
 const pic=picValue('t_pic');
 if(!it)return toast('Suku cadang tidak ditemukan, pilih dari daftar yang muncul.');
 if(!(q>0))return toast('Isi jumlah lebih dari 0.');
 if(!pic)return toast(type==='out'?'Pilih PIC Pengambilan Barang dari daftar.':'Pilih PIC Penerima Barang dari daftar.');
 if(!findPic(pic))return toast('PIC tidak valid. Pilih PIC yang terdaftar pada Master PIC.');
 if(type==='out'){
  const queued=TXQ.out.filter(x=>x.item===it.id).reduce((s,x)=>s+x.qty,0);
  if(queued+q>it.stock)return toast('Jumlah melebihi stok tersedia setelah memperhitungkan barang yang sudah ada di daftar. Stok: '+num(it.stock)+' '+it.unit+'.');
 }
 TXQ[type].push({
  item:it.id,qty:q,pic:pic||(type==='in'?'Admin Gudang':'-'),
  picTitle:findPic(pic)?.title||'',
  by:currentUser,note:$('#t_note').value.trim(),
  date:$('#t_date').value||today(),time:$('#t_time')?.value||wibTime()
 });
 qSave();toast('Barang ditambahkan ke daftar pemeriksaan. Stok belum berubah.');
 $('#t_item').value='';$('#t_qty').value='';$('#t_note').value='';
 if($('#t_info'))$('#t_info').innerHTML='';
 drawTxQueue(type);
}

/** Hapus satu baris dari daftar pemeriksaan. */
function removeTxQueueItem(ty,index){
 if(!TXQ[ty]||index<0||index>=TXQ[ty].length)return;
 TXQ[ty].splice(index,1);drawTxQueue(ty);
}

/** Kosongkan daftar pemeriksaan tanpa mengubah stok. */
function clearTxQueue(ty){
 if(!TXQ[ty]||!TXQ[ty].length)return;
 TXQ[ty]=[];drawTxQueue(ty);toast('Daftar pemeriksaan dikosongkan. Stok tidak berubah.');
}

/** Gambar ulang panel daftar saja; formulir dan isian yang sedang diketik tidak terganggu. */
function drawTxQueue(ty){
 qSave();
 const el=$('#txQueue');if(el)el.innerHTML=txQueueHtml(ty);
}

/**
 * Validasi ulang seluruh daftar lalu simpan sebagai satu proses.
 * Jika satu baris tidak valid, tidak ada stok atau riwayat yang diubah.
 */
function commitTxQueue(ty){
 const q=TXQ[ty]||[];
 if(!q.length)return toast('Daftar pemeriksaan masih kosong.');
 const totals={};
 for(const x of q){
  const it=findById(x.item);
  if(!it)return toast('Ada barang dalam daftar yang sudah tidak ditemukan di Master Barang. Hapus baris tersebut lalu periksa kembali.');
  if(!(x.qty>0))return toast('Ada jumlah barang yang tidak valid. Periksa daftar.');
  if(ty==='out'){
   if(!findPic(x.pic))return toast('PIC '+(x.pic||'')+' tidak lagi valid. Periksa daftar dan Master PIC.');
   totals[x.item]=(totals[x.item]||0)+x.qty;
  }
 }
 if(ty==='out'){
  for(const id of Object.keys(totals)){
   const it=findById(id);
   if(!it||totals[id]>it.stock)return toast('Konfirmasi dibatalkan: total '+(it?.name||'barang')+' dalam daftar ('+num(totals[id])+' '+(it?.unit||'')+') melebihi stok tersedia ('+num(it?.stock||0)+' '+(it?.unit||'')+').');
  }
 }
 // Semua validasi lolos; baru terapkan stok dan histori.
 q.forEach(x=>{
  const it=findById(x.item);
  it.stock=r3(it.stock+(ty==='in'?x.qty:-x.qty));
  S.tx.push({id:uid(),date:x.date||today(),time:x.time||wibTime(),item:x.item,sku:it.sku,name:it.name,unit:it.unit,type:ty,qty:x.qty,
   pic:x.pic|| (ty==='in'?'Admin Gudang':'-'),picTitle:x.picTitle||'',by:x.by||currentUser,note:x.note||''});
 });
 const count=q.length;TXQ[ty]=[];
 save();toast(count+' baris barang '+(ty==='in'?'masuk':'keluar')+' berhasil dikonfirmasi dan disimpan.');
 go(ty);
}

/** Alasan sebuah transaksi tidak boleh dibatalkan langsung dari riwayat ("" bila boleh dibatalkan oleh peran saat ini). */
function txCancelBlockReason(t){
 if(!t)return 'Transaksi tidak ditemukan.';
 const lk=prLinkOfTx(t.id);
 if(lk)return 'Transaksi ini berasal dari Form '+lk+'. Batalkan lewat menu Proses Request.';
 if(t.isOpname)return 'Penyesuaian Stock Opname tidak dapat dibatalkan dari riwayat. Lakukan Stock Opname ulang bila perlu koreksi.';
 if(t.isInit)return 'Stok awal registrasi barang tidak dapat dibatalkan dari riwayat. Ubah stok melalui Edit Master atau Stock Opname.';
 if(t.isAdj)return 'Penyesuaian stok Master/Import tidak dapat dibatalkan dari riwayat. Koreksi melalui Edit Master atau Stock Opname.';
 if(!ACCOUNTS[currentUser]?.tabs.includes(t.type))return `Akun ${ACCOUNTS[currentUser]?.name||currentUser} tidak memiliki izin membatalkan transaksi ${t.type==='in'?'barang masuk':'barang keluar'}.`;
 if(!findById(t.item))return 'Master barang transaksi ini sudah dihapus sehingga stok tidak dapat dikembalikan.';
 return '';
}

/** HTML kolom aksi pada tabel riwayat transaksi (tombol Batal bila diizinkan, atau lencana terkunci beserta alasan). */
function txCancelActionHtml(t,rerenderExpr){
 const blk=txCancelBlockReason(t);
 if(!blk)return `<button class="btn s d" onclick="delTx('${t.id}',${rerenderExpr})">${pend==='tx_'+t.id?'Yakin Batal?':'Batal'}</button>`;
 const tag=prLinkOfTx(t.id)?'Form PR':t.isOpname?'Opname':t.isInit?'Stok Awal':t.isAdj?'Penyesuaian':!findById(t.item)?'Master Dihapus':'Terkunci';
 return `<span class="b" style="background:var(--sf2);color:var(--mt);cursor:not-allowed" title="${esc(blk)}">🔒 ${tag}</span>`;
}

/**
 * Membatalkan transaksi manual dengan konfirmasi dua klik dan mengembalikan stok.
 * Ditolak untuk transaksi otomatis (PR, Opname, Stok Awal, Penyesuaian), peran tanpa izin menu terkait, dan bila stok tidak cukup.
 * @param rerenderFn fungsi untuk menggambar ulang halaman pemanggil.
 */
function delTx(txId,rerenderFn){
 const probe=S.tx.find(x=>x.id===txId);
 if(!probe)return;
 const blk=txCancelBlockReason(probe);
 if(blk)return toast(blk);
 if(pend!=='tx_'+txId){
  pend='tx_'+txId;
  rerenderFn();
  setTimeout(()=>{if(pend==='tx_'+txId){pend=null;rerenderFn()}},3000);
  return;
 }
 pend=null;
 const idx=S.tx.findIndex(x=>x.id===txId);
 if(idx<0)return;
 const t=S.tx[idx];
 const blk2=txCancelBlockReason(t);
 if(blk2)return toast(blk2);
 const it=findById(t.item);
 if(!it)return toast('Master barang transaksi ini sudah dihapus sehingga stok tidak dapat dikembalikan.');
 if(t.type==='in'){
  if(it.stock<t.qty)return toast('Gagal batal: stok saat ini lebih kecil dari transaksi masuk tersebut');
  it.stock=r3(it.stock-t.qty);
 }else{
  it.stock=r3(it.stock+t.qty);
 }
 S.tx.splice(idx,1);
 save();
 toast('Transaksi dibatalkan & stok dikembalikan');
 rerenderFn();
}

/* ==========================================================================
   [14] FITUR: TRANSAKSI TERAKHIR (log gabungan)
   --------------------------------------------------------------------------
   Tujuan   : Log semua transaksi (masuk, keluar, penyesuaian) dengan pencarian & filter.
   Menu     : tab "tx" -> vRecent(). Akses: semua peran melihat; pembatalan sesuai izin menu & jenis transaksi.
   Paginasi : tombol "tampilkan lebih banyak" menambah LIM.rec sebanyak 100 baris.
   Data     : S.tx; filter di RF; batas tampil LIM.rec.
   Export   : tombol CSV -> expCSV('tx') (bagian 19).
   ========================================================================== */

/** Tampilan log transaksi gabungan dengan filter jenis, tanggal, dan pencarian (RF). */
function vRecent(){
 const toks=RF.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const all=txSorted().filter(t=>{
  if(RF.type&&t.type!==RF.type)return false;
  if(RF.from&&t.date<RF.from)return false;
  if(RF.to&&t.date>RF.to)return false;
  if(toks.length){
   const hay=[txSku(t),txName(t),t.pic||'',t.note||'',t.date].join(' ').toLowerCase();
   if(!toks.every(k=>hay.includes(k)))return false;
  }
  return true;
 });
 const rows=all.slice(0,LIM.rec).map(t=>{
  const gone=!findById(t.item);
  return `<tr><td>${esc(t.date)}<small>${t.time?esc(t.time)+' WIB':'-'}</small></td><td><b>${esc(txSku(t))}</b></td><td>${esc(txName(t))}${gone?'<small class="mt">(master dihapus)</small>':''}</td><td><span class="b ${t.type==='in'?'ok':'er'}">${t.type==='in'?'Masuk':'Keluar'}</span></td><td class="r"><b>${num(t.qty)}</b> ${esc(txUnit(t))}</td><td><b>${esc(t.pic||'-')}</b>${t.picTitle?`<small>${esc(t.picTitle)}</small>`:''}${t.by?`<small>Input: ${esc(t.by)}</small>`:''}</td><td>${esc(t.note||'-')}</td><td>${txCancelActionHtml(t,'render')}</td></tr>`;
 }).join('')||'<tr><td colspan="8" class="mt">Tidak ada transaksi yang cocok</td></tr>';
 const moreRow=all.length>LIM.rec?`<tr><td colspan="8" class="c"><button class="btn s" onclick="LIM.rec+=100;drawRecentBody()">Tampilkan 100 lagi (${LIM.rec} dari ${all.length})</button></td></tr>`:'';
 return `<div class="page-head"><div><h2>Transaksi Terakhir</h2><p class="page-subtitle">Pantau seluruh histori penerimaan, pemakaian, PIC pengambil, dan batalkan transaksi jika salah input.</p></div><div class="page-actions"><button class="btn" onclick="expCSV('tx')">📥 Export Transaksi (.csv)</button></div></div>
 <div class="tb">
  <input placeholder="Cari kode, nama barang, nama PIC, atau catatan WO/PO…" value="${esc(RF.q)}" oninput="RF.q=this.value;recSearch()">
  <select onchange="RF.type=this.value;drawRecentBody()">${[['','Semua jenis'],['in','Suku Cadang Masuk'],['out','Suku Cadang Keluar']].map(o=>`<option value="${o[0]}" ${RF.type===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select>
  <input type="date" value="${RF.from}" onchange="RF.from=this.value;drawRecentBody()" title="Dari tanggal">
  <input type="date" value="${RF.to}" onchange="RF.to=this.value;drawRecentBody()" title="Sampai tanggal">
  ${RF.q||RF.type||RF.from||RF.to?`<button class="btn s" onclick="RF={type:'',q:'',from:'',to:''};render()">Reset</button>`:''}
 </div>
 <div class="card table-card"><div class="tw"><table><thead><tr><th>Tanggal & Jam</th><th>Kode</th><th>Suku Cadang</th><th>Jenis</th><th class="r">Jumlah</th><th>PIC</th><th>Catatan</th><th>Aksi</th></tr></thead><tbody id="recBody">${rows}${moreRow}</tbody></table></div></div>`;
}

/** Menggambar ulang isi log saat filter berubah. */
const recSearch=debounce(()=>{if(V==='tx'&&$('#recBody'))drawRecentBody()},150);   // Update 41: pencarian log menunggu pengguna berhenti mengetik
function drawRecentBody(){
 const rb=$('#recBody');
 if(!rb)return;
 const d=document.createElement('div');
 d.innerHTML=vRecent();
 rb.innerHTML=d.querySelector('#recBody').innerHTML;
}

/* ==========================================================================
   [15] FITUR: REQUEST SPAREPART (draft pesanan -> Form PR)
   --------------------------------------------------------------------------
   Tujuan   : Menyusun daftar barang yang akan dipesan, lalu membuat Form PR (permintaan pembelian).
   Menu     : tab "req" -> vReq(). Akses: semua peran.
   Data     : S.reqs (draft), S.reqForms (form jadi). Nomor dokumen "PR-MNT/YYYYMMDD/NN".
   Alur     : tambah barang manual (addReqItem) atau "auto-input" barang kritis (autoInputCritical)
              -> ubah jumlah/catatan -> "Buat Form PR" (createReqFormFromDraft) -> draft dikosongkan,
              form masuk tab Proses Request; Ekspor PDF hanya mencetak draft (expReqPDF); tidak memindahkan daftar.
   Aturan   : barang yang sudah tercakup PR berjalan diberi peringatan / dilewati saat auto-input.
   Cara ubah: Format nomor PR -> nextPrDocNo(). Tampilan cetak PR -> printReqFormPDF().
   ========================================================================== */

/** Tampilan halaman Request: form tambah manual, daftar draft (dengan urutan reqSort), dan tombol buat form. */
function vReq(){
 if(!Array.isArray(S.reqs))S.reqs=[];
 const reqList=[...S.reqs].sort((a,b)=>{const ia=findById(a.itemId),ib=findById(b.itemId);const sa=String(ia?ia.sku:(a.sku||'')),sb=String(ib?ib.sku:(b.sku||''));const ca=String(ia?ia.cat:'(Kategori tidak diketahui)'),cb=String(ib?ib.cat:'(Kategori tidak diketahui)');return reqSort==='sku'?sa.localeCompare(sb,'id',{numeric:true,sensitivity:'base'}):ca.localeCompare(cb,'id',{sensitivity:'base'})||sa.localeCompare(sb,'id',{numeric:true,sensitivity:'base'});});
 const rows=reqList.map((r,idx)=>{
  const it=findById(r.itemId);
  const curStock=it?it.stock:(r.stockSnapshot??0);
  const unit=it?it.unit:(r.unit||'pcs');
  const sku=it?it.sku:(r.sku||'-');
  const name=it?it.name:(r.name||'(dihapus)');
  return `<tr>
   <td>${idx+1}</td>
   <td><b>${esc(sku)}</b></td>
   <td>${esc(name)}${it?`<small>Lokasi: ${esc(it.loc||'-')} · Min: ${num(it.min)} ${esc(unit)}</small>`:''}</td>
   <td class="r">${num(curStock)}</td>
   <td class="r" style="width:130px"><input type="text" inputmode="decimal" value="${esc(r.qty)}" oninput="cleanDec(this)" style="text-align:right;padding:5px 8px;max-width:100px" onchange="updReqQty('${r.id}',this.value)"></td>
   <td>${esc(unit)}</td>
   <td><input type="text" placeholder="Ket. / Mesin (opsional)" value="${esc(r.note||'')}" style="padding:5px 8px;min-width:150px" onchange="updReqNote('${r.id}',this.value)"></td>
   <td><button class="btn s d" onclick="delReq('${r.id}')">Hapus</button></td>
  </tr>`;
 }).join('')||'<tr><td colspan="8" class="mt" style="text-align:center;padding:22px">Belum ada daftar sparepart yang ingin dipesan. Klik tombol <b>⚡ Auto Input Stok Kritis & Habis</b> di atas untuk memasukkan semua barang yang menipis/habis secara otomatis.</td></tr>';

 return `<div class="page-head">
  <div>
   <h2>🛒 Request Sparepart (Buat Form Pengajuan)</h2>
   <p class="page-subtitle">Susun daftar suku cadang yang ingin dipesan. Ekspor PDF hanya mencetak draft. Daftar masuk ke tab <b>⏳ Proses Request</b> hanya setelah klik <b>📋 Simpan ke Proses Request</b>.</p>
  </div>
  <div class="page-actions">
   <button class="btn p" onclick="autoInputCritical()">⚡ Auto Input Stok Kritis & Habis</button>
   ${S.reqs.length?`<button class="btn d" onclick="clearReqs()">${pend==='clr_req'?'Yakin Kosongkan?':'🗑️ Kosongkan Daftar'}</button>`:''}
   <button class="btn ok" onclick="submitReqToProcess(false)">📋 Simpan ke Proses Request</button>
   <button class="btn p" onclick="expReqPDF()">🖨️ Ekspor (PDF)</button>
  </div>
 </div>

 <div class="card" style="margin-bottom:16px">
  <h3>Tambah Sparepart Manual ke Daftar Pesanan</h3>
  <div class="req-grid">
   <div>
    <label for="r_item">Nama Barang / Suku Cadang *</label>
    <input id="r_item" placeholder="Ketik nama atau kode barang (mis. Bearing, Kontaktor, WEL-050)…" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="reqSug" oninput="reqInfo();reqSugOpen()" onfocus="reqSugOpen()" onkeydown="reqSugKey(event)">
   </div>
   <div>
    <label for="r_stock">Jumlah Stok Saat Ini</label>
    <input id="r_stock" type="text" readonly placeholder="Otomatis">
   </div>
   <div>
    <label for="r_qty">Jumlah Dipesan *</label>
    <input id="r_qty" type="text" inputmode="decimal" placeholder="Ketik jumlah…" oninput="cleanDec(this)" onkeydown="if(event.key==='Enter')addReqItem()">
   </div>
   <div>
    <label for="r_unit">Satuan</label>
    <input id="r_unit" type="text" readonly placeholder="Otomatis">
   </div>
   <div>
    <button class="btn p" style="width:100%;min-height:38px" onclick="addReqItem()">＋ Tambah ke List</button>
   </div>
  </div>
  <div id="r_hint" class="mt" style="font-size:12px;margin-top:8px"></div>
 </div>

 <div class="card table-card">
  <div style="padding:14px 16px;border-bottom:1px solid var(--bd);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
   <div><h3 style="margin:0 0 7px">📋 Draft Daftar Sparepart yang Akan Dipesan (${S.reqs.length} Item)</h3><label for="reqSortSelect">Urutkan daftar</label> <select id="reqSortSelect" onchange="reqSort=this.value;render()"><option value="typeSku" ${reqSort==='typeSku'?'selected':''}>Tipe Sparepart, lalu Kode</option><option value="sku" ${reqSort==='sku'?'selected':''}>Kode A–Z</option></select></div>
   <div style="display:flex;gap:8px">
    <button class="btn ok s" onclick="submitReqToProcess(false)">📋 Simpan ke Proses Request</button>
    <button class="btn p s" onclick="expReqPDF()">🖨️ Ekspor (PDF)</button>
   </div>
  </div>
  <div class="tw">
   <table>
    <thead>
     <tr>
      <th style="width:45px">No</th>
      <th>Kode</th>
      <th>Nama Barang</th>
      <th class="r">Stok Saat Ini</th>
      <th class="r">Jumlah Dipesan</th>
      <th>Satuan</th>
      <th>Keterangan</th>
      <th style="width:80px">Aksi</th>
     </tr>
    </thead>
    <tbody>${rows}</tbody>
   </table>
  </div>
  <div class="table-meta">Tips: Ekspor (PDF) hanya untuk dicetak dan diajukan ke atasan; daftar tetap bisa diubah. Setelah daftar final, klik <b>📋 Simpan ke Proses Request</b> untuk memindahkannya ke tab <b>⏳ Proses Request</b>.</div>
 </div>`;
}

/* Update 42: saran barang Request Sparepart berupa daftar lebar buatan sendiri (menggantikan datalist bawaan browser yang memotong
   nama panjang). Menampilkan nama LENGKAP + kode LENGKAP (teks turun baris, tidak dipotong), stok, status, serta penanda bila
   barang sudah ada di draft / PR berjalan. Pencarian: semua kata harus cocok di nama atau kode (urutan bebas). Maks. 40 hasil.
   Memilih saran mengisi #r_item dengan "Nama (Kode)" sehingga findItemForReq() menemukan barang yang tepat. */
let reqSugIdx=-1,reqSugList=[];
function reqSugEl(){
 let el=document.getElementById('reqSug');
 if(!el){
  el=document.createElement('div');el.id='reqSug';el.setAttribute('role','listbox');
  el.className='req-suggestion-menu';
  el.addEventListener('mousedown',e=>{e.preventDefault();const r=e.target.closest('[data-i]');if(r)reqSugPick(+r.dataset.i)});
  document.body.appendChild(el);
 }
 return el;
}
function reqSugClose(){const el=document.getElementById('reqSug');if(el)el.classList.remove('is-open');const i=$('#r_item');if(i)i.setAttribute('aria-expanded','false');reqSugIdx=-1}
function reqSugOpen(){
 const inp=$('#r_item');if(!inp||V!=='req')return;
 const toks=inp.value.toLowerCase().split(/\s+/).filter(Boolean);
 const hit=S.items.filter(i=>{const h=(i.name+' '+i.sku).toLowerCase();return toks.every(t=>h.includes(t))});
 reqSugList=hit.slice(0,40);
 const el=reqSugEl();
 if(!reqSugList.length){
  el.innerHTML='<div style="padding:10px 12px;color:var(--mt);font-size:13px">Tidak ada barang yang cocok</div>';
 }else{
  const inDraft=new Set((S.reqs||[]).map(r=>r.itemId));
  el.innerHTML=reqSugList.map((i,n)=>{
   const st=stat(i),pq=pendQty(i.id);
   return `<div data-i="${n}" role="option" style="padding:8px 10px;border-radius:8px;cursor:pointer;${n===reqSugIdx?'background:var(--sf2)':''}"><div style="font-weight:600;white-space:normal;word-break:break-word">${esc(i.name)}</div><div style="font-size:12px;color:var(--mt);margin-top:2px;white-space:normal;word-break:break-all">Kode: <b style="color:var(--tx)">${esc(i.sku)}</b> · Stok: ${num(i.stock)} ${esc(i.unit)} · <span class="b ${st[1]}">${st[0]}</span>${inDraft.has(i.id)?' · <b style="color:var(--wa)">sudah di draft</b>':''}${pq>0?' · <b style="color:var(--wa)">dalam PR +'+num(pq)+'</b>':''}</div></div>`;
  }).join('')+(hit.length>40?`<div style="padding:8px 12px;color:var(--mt);font-size:12px">Menampilkan 40 dari ${hit.length} hasil, ketik lebih spesifik.</div>`:'');
 }
 const r=inp.getBoundingClientRect(),w=Math.min(Math.max(r.width,520),innerWidth-16);
 el.style.width=w+'px';el.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';
 const below=innerHeight-r.bottom;
 if(below<220&&r.top>below){el.style.top='auto';el.style.bottom=(innerHeight-r.top+4)+'px'}else{el.style.bottom='auto';el.style.top=(r.bottom+4)+'px'}
 el.classList.add('is-open');inp.setAttribute('aria-expanded','true');
}
function reqSugPick(n){
 const i=reqSugList[n];if(!i)return;
 const inp=$('#r_item');inp.value=`${i.name} (${i.sku})`;
 reqSugClose();reqInfo();$('#r_qty')?.focus();
}
function reqSugKey(e){
 const el=document.getElementById('reqSug');
 if(!el||!el.classList.contains('is-open')){if(e.key==='ArrowDown')reqSugOpen();return}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault();const n=reqSugList.length;if(!n)return;
  reqSugIdx=(reqSugIdx+(e.key==='ArrowDown'?1:-1)+n)%n;
  [...el.querySelectorAll('[data-i]')].forEach((d,k)=>{d.style.background=k===reqSugIdx?'var(--sf2)':'';if(k===reqSugIdx)d.scrollIntoView({block:'nearest'})});
 }else if(e.key==='Enter'){if(reqSugIdx>=0){e.preventDefault();reqSugPick(reqSugIdx)}}
 else if(e.key==='Escape'||e.key==='Tab')reqSugClose();
}
document.addEventListener('mousedown',e=>{if(e.target.id!=='r_item'&&!e.target.closest('#reqSug'))reqSugClose()});
addEventListener('resize',reqSugClose);

/** Mencari barang dari teks pilihan form request ("Nama (SKU)", SKU, atau nama). */
function findItemForReq(s){
 return findItem(s);
}

/** Menampilkan info stok, status, dan PR berjalan untuk barang yang dipilih. */
function reqInfo(){
 const it=findItemForReq($('#r_item')?.value);
 const stEl=$('#r_stock'),unEl=$('#r_unit'),hintEl=$('#r_hint'),qtyEl=$('#r_qty');
 if(it){
  if(stEl)stEl.value=num(it.stock);
  if(unEl)unEl.value=it.unit;
  if(qtyEl&&!qtyEl.value){
   const sug=r3(Math.max(1,(Number(it.min)||1)-((Number(it.stock)||0)+pendQty(it.id))+5));
   qtyEl.value=it.stock<=it.min?sug:1;
  }
  if(hintEl)hintEl.innerHTML=`Kode: <b>${esc(it.sku)}</b> · Kategori: ${esc(it.cat)} · Lokasi: ${esc(it.loc)} · Stok Minimum: <b>${num(it.min)} ${esc(it.unit)}</b> · Status: ${badge(it)}${pendQty(it.id)>0?` · <b style="color:var(--wa)">⚠️ Sudah ada ${num(pendQty(it.id))} ${esc(it.unit)} dalam PR yang berjalan</b>`:''}`;
 }else{
  if(stEl)stEl.value='';
  if(unEl)unEl.value='';
  if(hintEl)hintEl.textContent='';
 }
}

/** Menambah barang ke draft; bila sudah ada jumlahnya dijumlahkan. Catatan otomatis "Stok Habis"/"Restock Stok Menipis". */
function addReqItem(){
 const it=findItemForReq($('#r_item')?.value);
 const q=parseDec($('#r_qty')?.value);
 if(!it)return toast('Pilih nama barang yang valid dari daftar suku cadang');
 if(!(q>0))return toast('Masukkan jumlah yang ingin dipesan (minimal 1)');
 if(!Array.isArray(S.reqs))S.reqs=[];
 const ex=S.reqs.find(r=>r.itemId===it.id);
 if(ex){
  ex.qty=r3(Number(ex.qty)+q);
  ex.stockSnapshot=it.stock;
  toast(`Jumlah pesanan "${it.name}" ditambahkan menjadi ${num(ex.qty)} ${it.unit}`);
 }else{
  S.reqs.push({
   id:uid(),
   itemId:it.id,
   sku:it.sku,
   name:it.name,
   stockSnapshot:it.stock,
   qty:q,
   unit:it.unit,
   note:it.stock<=0?'Stok Habis':(it.stock<=it.min?'Restock Stok Menipis':'')
  });
  toast(`"${it.name}" ditambahkan ke daftar pesanan`+(pendQty(it.id)>0?` ⚠️ Perhatian: sudah ada ${num(pendQty(it.id))} ${it.unit} dalam PR yang berjalan`:''));
 }
 save();
 renderNav();
 render();
 $('#r_item')?.focus();
}

/** Memasukkan semua barang Menipis/Habis ke draft dengan jumlah saran; melewati yang sudah di draft atau sudah tercakup PR berjalan. */
function autoInputCritical(){
 const allCrit=S.items.filter(i=>i.stock<=i.min);
 const crit=allCrit.filter(i=>i.notify!==false);
 const mutedCount=allCrit.length-crit.length;
 if(!crit.length)return toast(mutedCount>0?`Tidak ada barang yang dimasukkan (${mutedCount} sparepart kritis/habis dimatikan notifikasinya)`:'Semua stok dalam kondisi Aman (tidak ada stok menipis atau habis)');
 if(!Array.isArray(S.reqs))S.reqs=[];
 let added=0,skipped=0;
 crit.forEach(it=>{
  if(S.reqs.some(r=>r.itemId===it.id))return;
  const pq=pendQty(it.id),cur=Number(it.stock)||0,mn=Number(it.min)||0;
  if(cur+pq>mn){skipped++;return}
  S.reqs.push({
   id:uid(),itemId:it.id,sku:it.sku,name:it.name,stockSnapshot:it.stock,
   qty:r3(Math.max(1,(mn||1)-(cur+pq)+5)),unit:it.unit,
   note:it.stock<=0?'Stok Habis':'Restock Stok Menipis'
  });
  added++;
 });
 save();renderNav();render();
 const extraInfo=[skipped?`${skipped} sudah tercakup PR berjalan`:'',mutedCount?`${mutedCount} notif dimatikan`:''].filter(Boolean).join(', ');
 if(added>0)toast(`Berhasil auto-input ${added} sparepart kritis & habis!`+(extraInfo?` (${extraInfo})`:''));
 else toast(skipped?'Semua barang kritis sudah tercakup PR yang sedang berjalan':'Semua sparepart kritis yang aktif notifikasinya sudah ada di dalam daftar pesanan.');
}

/** Mengubah jumlah sebuah baris draft. */
function updReqQty(id,val){
 const r=(S.reqs||[]).find(x=>x.id===id);
 if(!r)return;
 const q=parseDec(val)>0?r3(parseDec(val)):1;
 r.qty=q;
 save();
 render();
}

/** Mengubah catatan sebuah baris draft. */
function updReqNote(id,val){
 const r=(S.reqs||[]).find(x=>x.id===id);
 if(!r)return;
 r.note=String(val||'').trim();
 save();
}

/** Menghapus satu baris dari draft. */
function delReq(id){
 S.reqs=(S.reqs||[]).filter(x=>x.id!==id);
 save();
 renderNav();
 render();
 toast('Item dihapus dari daftar pesanan');
}

/** Mengosongkan seluruh draft dengan konfirmasi dua klik (kunci pend "clr_req"). */
function clearReqs(){
 if(pend!=='clr_req'){
  pend='clr_req';
  render();
  setTimeout(()=>{if(pend==='clr_req'){pend=null;if(V==='req')render()}},3000);
  return;
 }
 pend=null;
 S.reqs=[];
 save();
 renderNav();
 render();
 toast('Daftar permintaan sparepart dikosongkan');
}

/** Nomor dokumen PR berikutnya hari ini, format PR-MNT/YYYYMMDD/NN (urutan dihitung dari form berjalan + arsip). */
function nextPrDocNo(){
 const td=today().replace(/-/g,'');
 const prefix=`PR-MNT/${td}/`;
 const used=new Set();
 let maxSeq=0;
 [...(S.reqForms||[]),...(S.reqArchive||[])].forEach(f=>{
  const d=String((f&&f.docNo)||'');
  if(d)used.add(d);
  if(d.startsWith(prefix)){
   const n=parseInt(d.slice(prefix.length),10)||0;
   if(n>maxSeq)maxSeq=n;
  }
 });
 let seq=maxSeq+1;
 let docNo=prefix+String(seq).padStart(2,'0');
 while(used.has(docNo)){seq++;docNo=prefix+String(seq).padStart(2,'0')}
 return docNo;
}

/** Mengubah draft (S.reqs) menjadi daftar item Form PR. Dipakai Simpan ke Proses Request dan cetak draft PDF. */
function draftItemsFromReqs(){
 return S.reqs.map(r=>{
  const it=findById(r.itemId);
  const curStock=it?it.stock:(r.stockSnapshot??0);
  let noteText=r.note||'';
  if(curStock<=0&&(!noteText||noteText==='Restock Stok Habis (0)'))noteText='Stok Habis';
  return {
   id:uid(),
   itemId:r.itemId,
   sku:it?it.sku:(r.sku||'-'),
   name:it?it.name:(r.name||'-'),
   stockSnapshot:curStock,
   qty:Number(r.qty)||1,
   unit:it?it.unit:(r.unit||'pcs'),
   note:noteText,
   received:false
  };
 });
}

/** Mengubah draft menjadi Form PR baru di S.reqForms, mengosongkan draft, dan membuka form itu di Proses Request. */
function createReqFormFromDraft(){
 if(!Array.isArray(S.reqForms))S.reqForms=[];
 const docNo=nextPrDocNo();
 const newForm={
  id:uid(),
  docNo,
  date:today(),
  time:wibTime(),
  items:draftItemsFromReqs()
 };
 S.reqForms.unshift(newForm);
 S.reqs=[];
 openFormId=newForm.id;
 procTab='active';
 save();
 renderNav();
 return newForm;
}

/** Tombol "Buat Form": memvalidasi draft tidak kosong, membuat form, opsional mencetak, lalu pindah ke tab Proses Request. */
function submitReqToProcess(alsoPrint){
 if(!S.reqs||!S.reqs.length)return toast('Daftar pesanan masih kosong! Tambahkan sparepart terlebih dahulu.');
 const f=createReqFormFromDraft();
 if(alsoPrint)printReqFormPDF(f);
 toast(`Form ${f.docNo} masuk ke tab Proses Request`);
 go('proc');
}

/** Cetak draft daftar sparepart ke PDF saja. Tidak membuat Form PR dan tidak memindahkan daftar ke Proses Request. */
function expReqPDF(){
 if(!S.reqs||!S.reqs.length)return toast('Daftar pesanan masih kosong! Tambahkan sparepart terlebih dahulu.');
 printReqFormPDF({docNo:'DRAFT (belum diajukan)',date:today(),time:wibTime(),items:draftItemsFromReqs()});
}

/** Cetak PDF Form PR (berjalan atau arsip) berdasarkan id. */
function printReqFormById(formId,ev){
 if(ev)ev.stopPropagation();
 const f=[...(S.reqForms||[]),...(S.reqArchive||[])].find(x=>x.id===formId);
 if(f)printReqFormPDF(f);
}

/** Membuka jendela cetak berisi dokumen Form PR (template HTML + CSS cetak ada di dalam fungsi). Perlu izin pop-up. */
function printReqFormPDF(formObj){
 const w=window.open('','_blank');
 if(!w)return toast('Izinkan pop-up browser untuk mengekspor PDF');
 const isArchived=Boolean(formObj.completedDate);
 const pdfItems=[...(formObj.items||[])].sort((a,b)=>{const ia=findById(a.itemId),ib=findById(b.itemId);const ca=String(ia?ia.cat:(a.cat||'Kategori tidak diketahui')),cb=String(ib?ib.cat:(b.cat||'Kategori tidak diketahui'));const sa=String(ia?ia.sku:(a.sku||'')),sb=String(ib?ib.sku:(b.sku||''));return ca.localeCompare(cb,'id',{sensitivity:'base'})||sa.localeCompare(sb,'id',{numeric:true,sensitivity:'base'});});
 let lastCat=null;
 const rows=pdfItems.map((r,idx)=>{
  const it=findById(r.itemId);
  const cat=String(it?it.cat:(r.cat||'Kategori tidak diketahui'));
  const sku=it?it.sku:(r.sku||'-');
  const name=it?it.name:(r.name||'-');
  const curStock=r.stockSnapshot??(it?it.stock:0);
  const unit=it?it.unit:(r.unit||'pcs');
  let noteText=r.note||'-';
  if(curStock<=0 && (!r.note || r.note==='Restock Stok Habis (0)'))noteText='Stok Habis';
  const groupRow=cat!==lastCat?`<tr class="category-row"><td colspan="7">TIPE SPAREPART: ${esc(cat)}</td></tr>`:'';lastCat=cat;
  return `${groupRow}<tr>
   <td class="c">${idx+1}</td>
   <td>${esc(sku)}</td>
   <td><b>${esc(name)}</b></td>
   <td class="num">${num(curStock)}</td>
   <td class="num"><b>${num(r.qty)}</b></td>
   <td class="c">${esc(unit)}</td>
   <td>${esc(noteText)}${isArchived&&r.receivedDate?(()=>{const ps=rowParts(r);return ps.length>1?ps.map(p=>`<br><small style="color:#16a34a">✓ Diterima ${num(p.qty)} ${esc(unit)}: ${esc(p.date||'')} ${esc(p.time||'')} (${esc(p.by||'Admin')})</small>`).join(''):`<br><small style="color:#16a34a">✓ Diterima ${num(r.recvQty??r.qty)} ${esc(unit)}: ${esc(r.receivedDate)} ${esc(r.receivedTime||'')} (${esc(r.receivedBy||'Admin')})</small>`})():''}</td>
  </tr>`;
 }).join('');

 const rawDoc=String(formObj.docNo||'').trim();
 const docSlug=/^DRAFT\b/i.test(rawDoc)?('PR-Draft-'+today()):rawDoc.replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'');
 const pdfTitle='Form-'+(docSlug||('PR-'+today()));
 w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${esc(pdfTitle)}</title><style>
 @page{size:A4 portrait;margin:0}
 *{box-sizing:border-box}
 body{font:12px/1.45 Arial,Helvetica,sans-serif;color:#1b2330;margin:0;padding:15mm}
 .doc-head{border-bottom:2px solid #1b2330;padding-bottom:8px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:flex-end;gap:18px}
 .doc-head h1{font-size:15px;line-height:1.2;margin:0 0 3px;text-transform:uppercase;letter-spacing:.02em;white-space:nowrap}
 .doc-head .request-subtitle{font-size:13px;line-height:1.2;font-weight:700;text-transform:uppercase;margin:0 0 4px;color:#1b2330}
 .doc-head p{font-size:10px;color:#4b5563;margin:0}
 .doc-meta{font-size:10px;text-align:right;line-height:1.45;white-space:nowrap}
 .doc-meta .meta-line{display:flex;flex-direction:column;align-items:flex-end;gap:2px;white-space:nowrap}
 .doc-meta .meta-line div{display:block}
 table.items{width:100%;border-collapse:collapse;margin-top:8px}
 table.items th,table.items td{border:1px solid #94a3b8;padding:7px 9px;text-align:left;font-size:11px}
 table.items th{background:#e2e8f0;font-weight:700;color:#0f172a}
 table.items td.num{text-align:right;font-variant-numeric:tabular-nums}
 table.items td.c,table.items th.c{text-align:center}
 table.items tbody tr:nth-child(even){background:#f8fafc}
 table.items tr.category-row td{background:#e5e7eb!important;color:#000!important;font-weight:700;letter-spacing:.04em;padding:6px 9px;border-top:2px solid #64748b}
 .sign-wrap{margin-top:36px;page-break-inside:avoid}
 table.sign{width:100%;border-collapse:collapse}
 table.sign th,table.sign td{border:1px solid #94a3b8;text-align:center;width:33.33%}
 table.sign th{background:#f1f5f9;padding:8px;font-size:12px;font-weight:700}
 table.sign td.space{height:85px;vertical-align:bottom;padding:8px 12px}
 .sign-line{border-top:1px dotted #64748b;padding-top:4px;font-size:11px;color:#475569;margin:0 18px}
 </style></head><body>
 <div class="doc-head">
  <div>
   <h1>Form Permintaan Suku Cadang</h1>
   <div class="request-subtitle">Request Sparepart</div>
   <p>Maintenance Inventory Management System (MIMS)${isArchived?' — ARSIP SELESAI DITERIMA':''}</p>
  </div>
  <div class="doc-meta">
   <div class="meta-line">
    <div><b>No. Dokumen:</b> ${esc(formObj.docNo)}</div>
    <div><b>Tanggal Request:</b> ${esc(formObj.date)} ${esc(formObj.time||'')} WIB</div>
   </div>
   ${isArchived?`<div><b>Tanggal Selesai:</b> ${esc(formObj.completedDate)} ${esc(formObj.completedTime||'')} WIB</div>`:''}
   <div><b>Total Jenis Barang:</b> ${(formObj.items||[]).length} Item</div>
  </div>
 </div>

 <table class="items">
  <thead>
   <tr>
    <th class="c" style="width:38px">No</th>
    <th style="width:90px">Kode</th>
    <th>Nama Suku Cadang</th>
    <th style="width:95px;text-align:right">Stok Saat Request</th>
    <th style="width:105px;text-align:right">Jumlah Dipesan</th>
    <th class="c" style="width:70px">Satuan</th>
    <th style="width:165px">Keterangan</th>
   </tr>
  </thead>
  <tbody>${rows}</tbody>
 </table>

 <div class="sign-wrap">
  <table class="sign">
   <thead>
    <tr>
     <th>Dibuat</th>
     <th>Diketahui</th>
     <th>Disetujui</th>
    </tr>
   </thead>
   <tbody>
    <tr>
     <td class="space"><div class="sign-line">Nama &amp; Tanda Tangan</div></td>
     <td class="space"><div class="sign-line">Nama &amp; Tanda Tangan</div></td>
     <td class="space"><div class="sign-line">Nama &amp; Tanda Tangan</div></td>
    </tr>
   </tbody>
  </table>
 </div>
 <script>window.onload=()=>{window.focus();window.print()}<\/script></body></html>`);
 w.document.close();
}

/* ==========================================================================
   [16] FITUR: PROSES REQUEST (monitoring kedatangan + Arsip PR)
   --------------------------------------------------------------------------
   Tujuan   : Memantau Form PR yang sudah dibuat dan mencatat penerimaan barang per baris.
   Menu     : tab "proc" -> vProc(). Sub-tab: "active" (form berjalan) dan "archive" (arsip).
   Akses    : semua melihat; ceklis penerimaan & hapus form = bukan supervisor; hapus arsip = user.
   Data     : S.reqForms, S.reqArchive, S.items (stok), S.tx (transaksi masuk otomatis).
   Alur     : isi jumlah datang + klik Terima (receiveReqItem) -> stok bertambah + transaksi masuk bertaut txId.
              Jumlah < pesanan (parsial) -> baris tetap terbuka dengan sisa; PR belum close.
              Semua baris lengkap -> form pindah ke S.reqArchive (completedDate/Time).
              Batal satu kedatangan (undoReceivePart) -> stok dikurangi & transaksi dihapus (ditolak bila stok sudah terpakai).
   Umur form: prAgeDays/prAgeBadge menandai form yang lama belum selesai.
   Cara ubah: Tampilan kartu/tabel form -> vProc(). Logika penerimaan -> receiveReqItem() / undoReceivePart().
   ========================================================================== */

/** Berpindah sub-tab Proses Request ("active" | "archive"). */
function setProcTab(t){
 procTab=t;
 render();
}

/** Umur Form PR dalam hari sejak dibuat. */
function prAgeDays(f){
 const base=String(f.date||today());
 const a=new Date(base+'T12:00:00Z'),b=new Date(today()+'T12:00:00Z');
 return Math.max(0,Math.floor((b-a)/86400000));
}

/** Lencana umur Form PR: hijau (0-7 hari), kuning (8-14 hari), merah (> 14 hari). */
function prAgeBadge(f){
 const d=prAgeDays(f);
 if(d>14)return `<span class="b er">🔴 Sudah ${d} Hari</span>`;
 if(d>=8)return `<span class="b wa">🟡 Sudah ${d} Hari</span>`;
 return `<span class="b ok">🟢 ${d} Hari</span>`;
}

/** Tampilan Proses Request: daftar Form PR berjalan (accordion + progres) dan arsip PR dengan pencarian. */
function vProc(){
 if(!Array.isArray(S.reqForms))S.reqForms=[];
 if(!Array.isArray(S.reqArchive))S.reqArchive=[];
 if(S.reqForms.length&&!openFormId)openFormId=S.reqForms[0].id;
 if(S.reqArchive.length&&!openArchId)openArchId=S.reqArchive[0].id;

 const subTabHtml=`<div class="sub-tabs">
  <button class="btn ${procTab==='active'?'p':''}" onclick="setProcTab('active')">⏳ Dalam Proses (${S.reqForms.length})</button>
  <button class="btn ${procTab==='archive'?'p':''}" onclick="setProcTab('archive')">🗄️ Riwayat Request Selesai / Arsip PR (${S.reqArchive.length})</button>
 </div>`;

 if(procTab==='archive'){
  const toks=archQ.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filteredArch=S.reqArchive.filter(f=>{
   if(!toks.length)return true;
   const hay=[f.docNo,f.date,f.completedDate||'',...f.items.map(i=>[i.sku,i.name,i.receivedBy||'',...rowParts(i).map(p=>p.pic||'')].join(' '))].join(' ').toLowerCase();
   return toks.every(t=>hay.includes(t));
  });

  const archCards=filteredArch.map(f=>{
   const total=f.items.length;
   const isOpen=openArchId===f.id;
   const rows=f.items.map((it,idx)=>{
    const ps=rowParts(it),rv=rowRecv(it)||Number(it.qty)||0;
    const origQty=it.orderedQty!==undefined?Number(it.orderedQty):Number(it.qty);
    const who=[...new Set(ps.map(p=>p.by).filter(Boolean))].join(', ')||it.receivedBy||'Admin Gudang';
    const multi=ps.length>1;
    const undoBtn=p=>{
     const uk='uarch_'+f.id+'_'+it.id+'_'+p.id,on=pend===uk;
     return ` <button class="btn s ${on?'d':''}" style="padding:1px 7px;font-size:11px" title="Batalkan kedatangan ini (stok dikurangi & PR kembali ke Dalam Proses)" onclick="undoReceivePart('${f.id}','${it.id}','${esc(p.id)}')">${on?'Yakin Batal?':'↩ Batal'}</button>`;
    };
    return `<tr>
    <td class="c">${idx+1}</td>
    <td><b>${esc(it.sku)}</b></td>
    <td>${esc(it.name)}${it.note?`<small>${esc(it.note)}</small>`:''}</td>
    <td class="r">${num(it.stockSnapshot??0)} ${esc(it.unit)}</td>
    <td class="r"><b>+${num(rv)}</b> ${esc(it.unit)}${rv!==origQty?`<small>dipesan ${num(origQty)}</small>`:''}${multi?`<small>${ps.length}x kedatangan</small>`:''}</td>
    <td><b>${esc(who)}</b></td>
    <td><span class="b ok">✓ Diterima (${esc(it.receivedDate||f.completedDate||'-')}${it.receivedTime?' '+esc(it.receivedTime)+' WIB':''})</span>${!multi&&ps[0]?undoBtn(ps[0]):''}${multi?ps.map(p=>`<small>+${num(p.qty)} ${esc(it.unit)} · ${esc(p.date||'')}${p.time?' '+esc(p.time):''} · ${esc(p.by||'-')}${undoBtn(p)}</small>`).join(''):''}</td>
   </tr>`}).join('');

   return `<div class="card pr-card ${isOpen?'open':''}">
    <div class="pr-head" onclick="toggleOpenArch('${f.id}')">
     <div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
       <b style="font-size:15px;color:var(--ok)">🗄️ ${esc(f.docNo)}</b>
       <span class="b ok">✓ Selesai (${total} / ${total} Item Diterima)</span>
      </div>
      <div class="mt" style="font-size:12px;margin-top:3px">Diajukan: ${esc(f.date)} ${esc(f.time||'')} WIB &nbsp;·&nbsp; <b>Selesai Diterima: ${esc(f.completedDate||'-')} ${esc(f.completedTime||'')} WIB</b></div>
     </div>
     <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
      <button class="btn s" onclick="printReqFormById('${f.id}',event)" title="Cetak Bukti PDF Arsip PR">🖨️ Cetak PDF</button>
      ${currentUser==='user'?`<button class="btn s d" onclick="delArchForm('${f.id}',event)" title="Hapus Permanen dari Arsip">${pend==='arf_'+f.id?'Yakin Hapus?':'Hapus Arsip'}</button>`:''}
      <span style="font-size:14px;color:var(--mt);padding:0 4px">${isOpen?'▲':'▼'}</span>
     </div>
    </div>
    ${isOpen?`<div class="pr-body">
     <div style="font-size:13px;margin-bottom:10px"><b>Rincian Penerimaan Barang pada Form ${esc(f.docNo)}:</b> Seluruh barang di bawah ini telah masuk ke stok gudang dan tercatat di Riwayat Barang Masuk. Gunakan tombol <b>↩ Batal</b> jika ada penerimaan yang perlu dikoreksi dan dikembalikan ke <b>⏳ Dalam Proses</b>.</div>
     <div class="tw" style="background:var(--sf);border:1px solid var(--bd)">
      <table>
       <thead>
        <tr>
         <th class="c" style="width:42px">No</th>
         <th>Kode</th>
         <th>Nama Sparepart</th>
         <th class="r">Stok Saat Request</th>
         <th class="r">Jumlah Diterima</th>
         <th>PIC Penerima</th>
         <th>Waktu Kedatangan</th>
        </tr>
       </thead>
       <tbody>${rows}</tbody>
      </table>
     </div>
    </div>`:''}
   </div>`;
  }).join('')||`<div class="card" style="text-align:center;padding:32px">
   <h3 style="margin-bottom:6px">Belum Ada Arsip Request Selesai yang Cocok</h3>
   <p class="mt" style="margin:0">Form Request yang seluruh barangnya telah diterima lengkap pada tab <b>⏳ Dalam Proses</b> akan otomatis tersimpan di halaman arsip ini.</p>
  </div>`;

  return `<div class="page-head">
   <div>
    <h2>🗄️ Riwayat Request Selesai (Arsip PR)</h2>
    <p class="page-subtitle">Daftar seluruh Form Request (PR) yang barangnya sudah 100% diterima di gudang untuk keperluan kontrol dan audit.</p>
   </div>
   <div class="page-actions">
    <button class="btn p" onclick="go('req')">＋ Buat Form Request Baru</button>
   </div>
  </div>
  ${subTabHtml}
  <div class="tb">
   <input placeholder="Cari nomor dokumen PR, nama barang, kode SKU, atau PIC penerima…" value="${esc(archQ)}" oninput="archSearch(this.value)">
   <span id="archReset">${archQ?`<button class="btn s" onclick="archQ='';render()">Reset Pencarian</button>`:''}</span>
  </div>
  <div id="archList">${archCards}</div>`;
 }

 const activeCards=S.reqForms.map(f=>{
  const total=f.items.length;
  const done=f.items.filter(x=>x.received).length;
  const partialRows=f.items.filter(x=>!x.received&&rowRecv(x)>0).length;
  const hasRecv=done>0||partialRows>0;
  const pct=total?Math.round(f.items.reduce((a,x)=>a+(x.received?1:(Number(x.qty)>0?Math.min(1,rowRecv(x)/Number(x.qty)):0)),0)/total*100):0;
  const isOpen=openFormId===f.id;
  const partBadge='background:rgba(59,130,246,.15);color:#3b82f6';
  const rows=f.items.map((it,idx)=>{
   const master=findById(it.itemId);
   const curStock=master?master.stock:(it.stockSnapshot??0);
   const ps=rowParts(it),got=rowRecv(it),remain=rowRemain(it),complete=Boolean(it.received);
   const isOverPend=Boolean(pend&&pend.startsWith('ovr_'+it.id+'_'));
   const log=ps.length?ps.map((p,pi)=>`<small style="display:block">#${pi+1} +${num(p.qty)} ${esc(it.unit)} · ${esc(p.date||'')}${p.time?' '+esc(p.time):''} · ${esc(p.by||'-')} <button class="btn s" style="padding:0 6px;font-size:11px" title="Batalkan kedatangan ini (stok dikurangi)" onclick="undoReceivePart('${f.id}','${it.id}','${esc(p.id)}')">↩ Batal</button></small>`).join(''):'';
   const status=complete?`<span class="b ok">✓ Lengkap</span>`:(got>0?`<span class="b" style="${partBadge}">🔵 Sebagian (${num(got)} / ${num(it.qty)})</span>`:`<span class="b wa">⏳ Belum Diterima</span>`);
   return `<tr class="${complete?'done-row':''}">
    <td class="c">${idx+1}</td>
    <td><b>${esc(it.sku)}</b></td>
    <td>${esc(it.name)}${it.note?`<small>${esc(it.note)}</small>`:''}${log}</td>
    <td class="r">${num(curStock)} ${esc(it.unit)}</td>
    <td class="r"><b>${num(it.qty)}</b> ${esc(it.unit)}</td>
    <td class="r">${num(got)} ${esc(it.unit)}</td>
    <td class="r">${complete?'-':`<b style="color:var(--wa)">${num(remain)}</b> ${esc(it.unit)}`}</td>
    <td class="r">${complete?'-':`<input id="rq_${it.id}" type="text" inputmode="decimal" value="${esc(rcvDraft[it.id]!==undefined?rcvDraft[it.id]:remain)}" oninput="cleanDec(this);rcvDraft['${it.id}']=this.value;if(pend&&pend.startsWith('ovr_${it.id}_'))pend=null" style="width:84px;text-align:right;padding:5px 8px"> ${esc(it.unit)}`}</td>
    <td>${status}</td>
    <td class="c">${complete?'':`<button class="btn s ${isOverPend?'d':'p'}" title="Catat barang yang datang sekarang. Jika kurang dari sisa, PR tetap terbuka." onclick="receiveReqItem('${f.id}','${it.id}')">${isOverPend?'Yakin Lebih?':'📥 Terima'}</button>`}</td>
   </tr>`;
  }).join('');

  return `<div class="card pr-card ${isOpen?'open':''}">
   <div class="pr-head" onclick="toggleOpenForm('${f.id}')">
    <div>
     <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
      <b style="font-size:15px;color:var(--ac)">📄 ${esc(f.docNo)}</b>
      <span class="b ${done>0||partialRows>0?'wa':'er'}">${done} / ${total} Item Diterima</span>${partialRows?`<span class="b" style="${partBadge}">${partialRows} Item Sebagian</span>`:''}${prAgeBadge(f)}
     </div>
     <div class="mt" style="font-size:12px;margin-top:3px">Tanggal Pengajuan: ${esc(f.date)} · Pukul ${esc(f.time||'-')} WIB &nbsp;|&nbsp; Klik untuk ${isOpen?'menyembunyikan':'melihat'} daftar sparepart</div>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
     <div>
      <div class="pr-prog"><i style="width:${pct}%"></i></div>
      <small class="mt" style="font-weight:600">${pct}%</small>
     </div>
     <button class="btn s" onclick="printReqFormById('${f.id}',event)" title="Cetak Ulang PDF Form Request">🖨️ PDF</button>
     ${currentUser==='user'?`<button class="btn s" style="background:var(--wa-bg);color:var(--wa);border-color:var(--wa);font-weight:600" onclick="returnReqFormToDraft('${f.id}',event)" title="Kembalikan item PR ini ke daftar draft pesanan (belum diproses)">${pend==='ret_'+f.id?'Yakin Kembalikan ke Draft?':'↩ Kembalikan ke Draft'}</button>
     <button class="btn s d" onclick="delReqForm('${f.id}',event)" title="${hasRecv?'Tutup sisa pesanan & arsipkan barang yang sudah diterima':'Hapus Form Request'}">${pend==='prf_'+f.id?(hasRecv?'Yakin Tutup & Arsipkan?':'Yakin?'):'Hapus'}</button>`:''}
     <span style="font-size:14px;color:var(--mt);padding:0 4px">${isOpen?'▲':'▼'}</span>
    </div>
   </div>
   ${isOpen?`<div class="pr-body">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px">
     <div style="font-size:13px"><b>Daftar Sparepart dalam Form ${esc(f.docNo)}:</b> Isi jumlah yang datang saat ini lalu klik <b>📥 Terima</b>. Jika jumlahnya kurang dari pesanan, stok tetap bertambah dan PR tetap terbuka menunggu sisanya.</div>
     <div style="display:flex;align-items:center;gap:8px">
      <label style="margin:0;font-size:12px">👤 PIC Penerima:</label>
      ${curPic()?`<input value="${esc(curPic().name)}" readonly title="Otomatis sesuai akun yang login" style="width:190px;padding:5px 9px;background:var(--sf2);cursor:not-allowed">`:`<input list="pic_dl" placeholder="Nama penerima (opsional)" value="${esc(rcvPic)}" oninput="rcvPic=this.value" style="width:190px;padding:5px 9px;background:var(--sf)">`}
     </div>
    </div>
    <div class="tw" style="background:var(--sf);border:1px solid var(--bd)">
     <table>
      <thead>
       <tr>
        <th class="c" style="width:42px">No</th>
        <th>Kode</th>
        <th>Nama Sparepart</th>
        <th class="r">Stok Gudang Saat Ini</th>
        <th class="r">Jumlah Dipesan</th>
        <th class="r">Sudah Diterima</th>
        <th class="r">Sisa</th>
        <th class="r">Terima Sekarang</th>
        <th>Status Kedatangan</th>
        <th class="c" style="width:110px">Aksi</th>
       </tr>
      </thead>
      <tbody>${rows}</tbody>
     </table>
    </div>
   </div>`:''}
  </div>`;
 }).join('')||`<div class="card" style="text-align:center;padding:32px">
  <h3 style="margin-bottom:6px">🎉 Semua Form Request Telah Selesai Diterima!</h3>
  <p class="mt" style="margin:0 0 14px">Tidak ada antrean pesanan yang tertunda. Anda dapat melihat histori pesanan yang telah selesai pada sub-tab <b>🗄️ Riwayat Request Selesai / Arsip PR (${S.reqArchive.length})</b> di atas.</p>
  <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
   <button class="btn p" onclick="go('req')">＋ Buat Request Sparepart Baru</button>
   ${S.reqArchive.length?`<button class="btn" onclick="setProcTab('archive')">🗄️ Lihat Arsip Selesai (${S.reqArchive.length})</button>`:''}
  </div>
 </div>`;

 return `<div class="page-head">
  <div>
   <h2>⏳ Proses Request Sparepart (Monitoring Kedatangan)</h2>
   <p class="page-subtitle">Klik pada Nomor Form Request untuk melihat daftar sparepart. Barang yang datang sebagian langsung masuk stok, namun form tetap di sini sampai seluruh barang diterima lengkap. Setelah itu form otomatis berpindah ke <b>🗄️ Arsip PR</b>.</p>
  </div>
  <div class="page-actions">
   <button class="btn p" onclick="go('req')">＋ Buat Form Request Baru</button>
  </div>
 </div>
 <datalist id="pic_dl">${picsList().map(p=>`<option value="${esc(p)}">`).join('')}</datalist>
 ${subTabHtml}
 ${activeCards}`;
}

/** Buka/tutup detail satu Form PR berjalan. */
function toggleOpenForm(formId){
 openFormId=(openFormId===formId)?null:formId;
 render();
}

/** Buka/tutup detail satu arsip PR. */
function toggleOpenArch(formId){
 openArchId=(openArchId===formId)?null:formId;
 render();
}

/** Pencarian arsip PR; hanya menggambar ulang area arsip. */
function archSearch(v){
 archQ=v;
 const d=document.createElement('div');
 d.innerHTML=vProc();
 const l=$('#archList'),rs=$('#archReset');
 if(l)l.innerHTML=d.querySelector('#archList').innerHTML;
 if(rs)rs.innerHTML=d.querySelector('#archReset').innerHTML;
}

/**
 * Inti penerimaan barang (mendukung penerimaan PARSIAL). Jumlah yang datang (input rq_<id>) ditambahkan ke stok
 * dan dicatat sebagai transaksi masuk bertaut txId. Bila total diterima < jumlah dipesan, baris tetap terbuka
 * dengan sisa dan PR belum close. Bila semua baris lengkap, form dipindah ke arsip.
 * @param formId id Form PR, rowId id baris.
 */
function receiveReqItem(formId,rowId){
 const f=(S.reqForms||[]).find(x=>x.id===formId);
 if(!f)return;
 const row=(f.items||[]).find(x=>x.id===rowId);
 if(!row)return;
 let master=findById(row.itemId);
 if(!master)master=S.items.find(x=>x.sku===row.sku);
 if(!master){toast('Master barang ini sudah dihapus, penerimaan tidak dapat dicatat.');render();return}
 if(row.received){toast('Item ini sudah diterima lengkap.');render();return}
 const inp=document.getElementById('rq_'+rowId);
 const qty=r3(inp?parseDec(inp.value):(rcvDraft[rowId]!==undefined?parseDec(rcvDraft[rowId]):rowRemain(row)));
 if(!(qty>0)){toast('Isi jumlah yang diterima (lebih dari 0)');render();return}
 const ordered=Number(row.qty)||0;
 const before=rowRecv(row);
 const remain=rowRemain(row);
 const after=r3(before+qty);
 const overKey='ovr_'+rowId+'_'+qty;
 if(after>ordered&&pend!==overKey){
  rcvDraft[rowId]=inp?inp.value:String(qty);
  pend=overKey;
  toast(`Jumlah terima (${num(qty)} ${row.unit}) melebihi sisa pesanan (${num(remain)} ${row.unit}). Klik "Yakin Lebih?" sekali lagi untuk melanjutkan.`);
  render();
  setTimeout(()=>{if(pend===overKey){pend=null;if(V==='proc')render()}},4000);
  return;
 }
 if(pend===overKey)pend=null;
 delete rcvDraft[rowId];
 const picName=curPic()?curPic().name:(rcvPic.trim()||'Admin Gudang');
 const txId=uid();
 ensureParts(row);
 row.parts.push({id:uid(),qty:qty,date:today(),time:wibTime(),by:picName,txId:txId});
 syncRowReceipt(row);
 master.stock=r3((Number(master.stock)||0)+qty);
 let tag='';
 if(after<ordered)tag=` (sebagian: total ${num(after)} dari ${num(ordered)})`;
 else if(after>ordered)tag=` (dipesan ${num(ordered)}, lebih ${num(r3(after-ordered))})`;
 else if(before>0)tag=` (pelunasan: total ${num(after)} dari ${num(ordered)})`;
 S.tx.push({
  id:txId,
  date:today(),
  time:wibTime(),
  item:master.id,
  sku:master.sku,
  name:master.name,
  unit:master.unit,
  type:'in',
  qty:qty,
  pic:picName,
  by:currentUser,
  note:`Diterima dari Form ${f.docNo}`+tag
 });
 const allDone=f.items.every(x=>x.received);
 if(allDone){
  if(!Array.isArray(S.reqArchive))S.reqArchive=[];
  f.completedDate=today();
  f.completedTime=wibTime();
  S.reqArchive.unshift(f);
  S.reqForms=S.reqForms.filter(x=>x.id!==formId);
  openFormId=S.reqForms[0]?.id||null;
  openArchId=f.id;
  save();
  renderNav();
  render();
  toast(`Semua item ${f.docNo} diterima lengkap! Form selesai & dipindahkan ke Arsip PR.`);
  return;
 }
 save();
 renderNav();
 render();
 if(row.received)toast(`"${row.name}" lengkap (+${num(qty)} ${row.unit}) masuk ke Stok & Riwayat Barang Masuk`);
 else toast(`"${row.name}" +${num(qty)} ${row.unit} masuk ke Stok. Baru ${num(after)} dari ${num(ordered)}, sisa ${num(rowRemain(row))}. PR tetap terbuka.`);
}

/** Membatalkan SATU kedatangan pada baris PR (aktif maupun arsip): stok dikurangi & transaksi masuknya dihapus (ditolak bila stok sudah terpakai). */
function undoReceivePart(formId,rowId,partId){
 let f=(S.reqForms||[]).find(x=>x.id===formId),fromArch=false;
 if(!f){f=(S.reqArchive||[]).find(x=>x.id===formId);fromArch=Boolean(f)}
 if(!f)return;
 const row=(f.items||[]).find(x=>x.id===rowId);
 if(!row)return;
 const wasLegacy=!Array.isArray(row.parts)&&!(row.parts&&typeof row.parts==='object');
 let master=findById(row.itemId);
 if(!master)master=S.items.find(x=>x.sku===row.sku);
 if(!master){toast('Master barang ini sudah dihapus, pembatalan tidak dapat dilakukan.');render();return}
 const probe=rowParts(row);
 const pi=wasLegacy?0:probe.findIndex(p=>p.id===partId);
 if(pi<0)return;
 const qty=Number(probe[pi].qty)||0;
 if(master.stock<qty){toast('Gagal batal: stok barang saat ini sudah terpakai');render();return}
 const uKey='uarch_'+formId+'_'+rowId+'_'+partId;
 if(fromArch&&pend!==uKey){
  pend=uKey;
  toast('Klik "Yakin Batal?" sekali lagi untuk membatalkan penerimaan & mengembalikan PR ke Dalam Proses.');
  render();
  setTimeout(()=>{if(pend===uKey){pend=null;if(V==='proc')render()}},3500);
  return;
 }
 if(fromArch)pend=null;
 ensureParts(row);
 delete rcvDraft[rowId];
 const part=row.parts[pi];
 master.stock=r3(master.stock-qty);
 if(part.txId)S.tx=S.tx.filter(t=>t.id!==part.txId);
 row.parts.splice(pi,1);
 if(row.orderedQty!==undefined&&rowRecv(row)<Number(row.orderedQty)){
  row.qty=Number(row.orderedQty);
  delete row.orderedQty;
 }
 syncRowReceipt(row);
 if(fromArch&&!f.items.every(x=>x.received)){
  delete f.completedDate;
  delete f.completedTime;
  S.reqArchive=(S.reqArchive||[]).filter(x=>x.id!==formId);
  if(!Array.isArray(S.reqForms))S.reqForms=[];
  if(!S.reqForms.some(x=>x.id===f.id))S.reqForms.unshift(f);
  if(openArchId===formId)openArchId=S.reqArchive[0]?.id||null;
  openFormId=f.id;
  procTab='active';
  save();
  renderNav();
  render();
  toast(`Kedatangan "${row.name}" (${num(qty)} ${row.unit}) dibatalkan & Form ${f.docNo} dikembalikan ke Dalam Proses.`);
  return;
 }
 save();
 renderNav();
 render();
 toast(`Kedatangan "${row.name}" (${num(qty)} ${row.unit}) dibatalkan & stok dikembalikan`);
}

/** Mengembalikan Form PR (yang belum diproses / sisa item yang belum diterima) kembali ke draft Request Sparepart. Khusus User. */
function returnReqFormToDraft(formId, ev){
 if(ev)ev.stopPropagation();
 if(currentUser !== 'user') return toast('Akses ditolak! Hanya Authorities User yang dapat mengembalikan request ke draft.');
 
 const f = (S.reqForms || []).find(x => x.id === formId);
 if(!f) return toast('Form PR tidak ditemukan.');

 if(pend !== 'ret_' + formId){
  pend = 'ret_' + formId;
  render();
  setTimeout(() => { if(pend === 'ret_' + formId){ pend = null; if(V === 'proc') render(); } }, 3500);
  return;
 }
 pend = null;

 if(!Array.isArray(S.reqs)) S.reqs = [];
 let movedCount = 0;

 (f.items || []).forEach(x => {
  const remain = rowRemain(x);
  // Hanya pindahkan item yang belum diterima atau masih ada sisa
  if(remain > 0){
   const it = findById(x.itemId) || S.items.find(i => i.sku === x.sku);
   const curStock = it ? it.stock : (x.stockSnapshot ?? 0);
   const ex = S.reqs.find(r => r.itemId === x.itemId);
   
   if(ex){
    ex.qty = r3((Number(ex.qty) || 0) + remain);
    ex.stockSnapshot = curStock;
   } else {
    S.reqs.push({
     id: uid(),
     itemId: x.itemId,
     sku: x.sku,
     name: x.name,
     stockSnapshot: curStock,
     qty: remain,
     unit: x.unit || 'pcs',
     note: x.note ? (x.note + ` (Retur ${f.docNo})`) : `Retur dari ${f.docNo}`
    });
   }
   movedCount++;
  }
 });

 if(movedCount === 0){
  return toast('Tidak ada sisa sparepart yang dapat dikembalikan (semua item sudah diterima).');
 }

 // Cek apakah ada item yang sudah pernah diterima sebagian
 const hasReceivedParts = (f.items || []).some(x => rowRecv(x) > 0);

 if(hasReceivedParts){
  // Jika sudah ada yang diterima, arsipkan Form PR untuk sisa barang yang sudah masuk stok
  f.items = f.items.filter(x => rowRecv(x) > 0);
  f.items.forEach(x => {
   const rv = rowRecv(x);
   if(x.orderedQty === undefined && Number(x.qty) !== rv) x.orderedQty = Number(x.qty);
   x.qty = rv;
   x.received = true;
   syncRowReceipt(x);
  });
  f.completedDate = today();
  f.completedTime = wibTime();
  if(!Array.isArray(S.reqArchive)) S.reqArchive = [];
  S.reqArchive.unshift(f);
  S.reqForms = S.reqForms.filter(x => x.id !== formId);
  toast(`${movedCount} item sisa berhasil dipindahkan ke draft Request Sparepart. Form sebagian diarsipkan.`);
 } else {
  // Jika belum ada yang diterima sama sekali, hapus Form PR sepenuhnya
  S.reqForms = S.reqForms.filter(x => x.id !== formId);
  toast(`Form ${f.docNo} berhasil dibatalkan dan ${movedCount} item dikembalikan ke draft Request.`);
 }

 if(openFormId === formId) openFormId = S.reqForms[0]?.id || null;
 save();
 renderNav();
 go('req');
}

/** Menghapus Form PR berjalan dengan konfirmasi dua klik. Bila sudah ada barang diterima sebagian, barang yang masuk diarsipkan agar jejak audit terjaga. */
function delReqForm(formId,ev){
 if(ev)ev.stopPropagation();
 if(currentUser!=='user')return toast('Akses ditolak! Hanya User utama yang dapat menghapus Form Request.');
 const f=(S.reqForms||[]).find(x=>x.id===formId);
 if(!f)return;
 const hasReceivedParts=(f.items||[]).some(x=>rowRecv(x)>0);
 if(pend!=='prf_'+formId){
  pend='prf_'+formId;
  if(hasReceivedParts)toast('Sebagian barang pada PR ini sudah diterima. Klik sekali lagi untuk menutup sisa pesanan & mengarsipkan barang yang sudah masuk (atau klik ↩ Batal pada baris barang untuk mengembalikan stok).');
  render();
  setTimeout(()=>{if(pend==='prf_'+formId){pend=null;if(V==='proc')render()}},4000);
  return;
 }
 pend=null;
 if(hasReceivedParts){
  const kept=(f.items||[]).filter(x=>rowRecv(x)>0);
  const closedCnt=(f.items||[]).length-kept.length;
  kept.forEach(x=>{
   const rv=rowRecv(x);
   if(x.orderedQty===undefined&&Number(x.qty)!==rv)x.orderedQty=Number(x.qty);
   x.qty=rv;
   x.received=true;
   syncRowReceipt(x);
  });
  f.items=kept;
  f.completedDate=today();
  f.completedTime=wibTime();
  if(!Array.isArray(S.reqArchive))S.reqArchive=[];
  S.reqArchive.unshift(f);
  S.reqForms=(S.reqForms||[]).filter(x=>x.id!==formId);
  if(openFormId===formId)openFormId=S.reqForms[0]?.id||null;
  openArchId=f.id;
  save();
  renderNav();
  render();
  toast(`Form ${f.docNo}: ${closedCnt?closedCnt+' item sisa ditutup, ':''}${kept.length} item yang sudah diterima disimpan ke Arsip PR.`);
  return;
 }
 S.reqForms=(S.reqForms||[]).filter(x=>x.id!==formId);
 if(openFormId===formId)openFormId=S.reqForms[0]?.id||null;
 save();
 renderNav();
 render();
 toast('Form Request dihapus dari daftar proses');
}

/** Menghapus arsip PR dengan konfirmasi dua klik. Hanya user. */
function delArchForm(formId,ev){
 if(ev)ev.stopPropagation();
 if(currentUser!=='user')return toast('Akses ditolak! Hanya User utama yang dapat menghapus arsip.');
 if(pend!=='arf_'+formId){
  pend='arf_'+formId;
  render();
  setTimeout(()=>{if(pend==='arf_'+formId){pend=null;if(V==='proc')render()}},3000);
  return;
 }
 pend=null;
 S.reqArchive=(S.reqArchive||[]).filter(x=>x.id!==formId);
 if(openArchId===formId)openArchId=S.reqArchive[0]?.id||null;
 save();
 render();
 toast('Arsip Form Request berhasil dihapus');
}

/* ==========================================================================
   [17] FITUR: MASTER (hub) & MASTER PIC
   --------------------------------------------------------------------------
   Tujuan   : Menu Master berisi dua pintu: Master Barang Baru (bagian 12) dan Master PIC.
              Master PIC = daftar nama + jabatan orang yang boleh mengambil barang.
   Menu     : tab "masters" -> vMastersHome(); tab "pic" -> vPicMaster().
   Akses    : user & supervisor.
   Data     : S.pics. PIC nonaktif tidak bisa dipilih untuk barang keluar. Menghapus PIC
              tidak menghapus riwayat transaksi.
   Sinkron  : mengubah nama/jabatan PIC ikut memperbarui riwayat transaksi lama.
   PERHATIAN: lihat catatan temuan #1 (editPicId tidak direset setelah simpan).
   Cara ubah: Field baru PIC -> vPicMaster(), savePic(), expCSV('pics') & doImport() (bagian 19).
   ========================================================================== */

/** Halaman hub menu Master (kartu menuju Master PIC dan Master Barang Baru). */
function vMastersHome(){
 if(!['user','supervisor'].includes(currentUser))return `<div class="card">Akses Master hanya untuk User dan Supervisor.</div>`;
 return `<div class="page-head"><div><h2>📁 Master</h2><p class="page-subtitle">Pilih data master yang ingin dikelola.</p></div></div><div class="grid-2" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px">${currentUser==='user'?`<button class="card" style="text-align:left;padding:24px;cursor:pointer" onclick="go('pic')"><h3>👥 Master PIC</h3><p class="mt">Kelola akun, jabatan, dan hak akses PIC.</p><span class="btn p" style="display:inline-block;margin-top:12px">Buka Master PIC →</span></button>`:''}<button class="card" style="text-align:left;padding:24px;cursor:pointer" onclick="go('master')"><h3>🆕 Master Barang Baru</h3><p class="mt">Tambah data master sparepart atau barang baru.</p><span class="btn p" style="display:inline-block;margin-top:12px">Buka Master Barang Baru →</span></button></div>${dupCardHtml()}`;
}

/** Tampilan Master PIC: form tambah/edit dan tabel daftar PIC. */
function vPicMaster(){
 if(currentUser!=='user')return `<div class="card">Akses Master PIC hanya untuk User.</div>`;
 const rows=(S.pics||[]).map(p=>`<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.title||'-')}</td><td>${p.username&&p.passHash?esc(p.username):'<span class="mt">Belum ada akun</span>'}</td><td>${p.username&&p.passHash?(p.pw?`<code style="user-select:all">${picPwShown.has(p.id)?esc(p.pw):'••••••'}</code> <button class="btn s" title="Lihat / sembunyikan password" onclick="togglePicPw('${p.id}')">${picPwShown.has(p.id)?'🙈':'👁'}</button>`:'<span class="mt">Belum tersimpan (atur ulang)</span>'):'-'}</td><td>${p.username&&p.passHash?'<span class="b '+(picRole(p)==='user'?'er':picRole(p)==='supervisor'?'wa':'ok')+'">'+roleLabel(picRole(p))+'</span>':'-'}</td><td>${p.active===false?'<span class="b er">Nonaktif</span>':'<span class="b ok">Aktif</span>'}</td><td><button class="btn s" onclick="editPic('${p.id}')">Edit</button> <button class="btn s ${p.active===false?'p':'d'}" onclick="togglePic('${p.id}')">${p.active===false?'Aktifkan':'Nonaktifkan'}</button> <button class="btn s d" onclick="deletePic('${p.id}')">${pend==='picdel_'+p.id?'Yakin Hapus?':'Hapus'}</button></td></tr>`).join('')||'<tr><td colspan="7" class="mt">Belum ada PIC. Tambahkan PIC melalui form.</td></tr>';
 return `<div class="page-head"><div><h2>👥 Master PIC</h2><p class="page-subtitle">Kelola daftar nama dan jabatan PIC yang dapat dipilih saat transaksi barang keluar.</p></div></div><div class="card form-card"><h3 id="picFormTitle">Tambah PIC Baru</h3><div class="fm"><div><label>Nama PIC *</label><input id="pic_name" placeholder="Nama lengkap PIC"></div><div><label>Jabatan *</label><input id="pic_title" placeholder="Contoh: Teknisi Mekanik"></div><div><label>Username Login</label><input id="pic_user" placeholder="Contoh: andi" autocomplete="off"></div><div><label id="pic_pass_lbl">Password Login</label><input id="pic_pass" type="password" placeholder="Min. 3 karakter (awal: 123)" autocomplete="new-password"></div><div><label>Hak Akses (Authority)</label><select id="pic_role"><option value="admin">Admin (Operator Gudang)</option><option value="supervisor">Supervisor (Pengawas)</option><option value="user">User (Kendali Penuh)</option></select></div></div><p class="mt" style="margin-top:6px">Isi Username + Password agar PIC bisa login sendiri. Password dapat dilihat akun User pada tabel di bawah. Saat edit, kosongkan Password bila tidak ingin mengubahnya. Bila Password dikosongkan saat membuat akun baru, password awalnya otomatis 123. PIC yang login otomatis tercatat pada transaksi masuk/keluar dan stock opname.</p><div class="form-actions"><button class="btn p" onclick="savePic()">Simpan PIC</button><button class="btn" onclick="resetPicForm()">Batal / Reset</button></div><p class="mt">Menu ini hanya tersedia untuk akun User.</p></div><div class="card table-card" style="margin-top:14px"><h3>Daftar PIC</h3><div class="tw"><table><thead><tr><th>Nama PIC</th><th>Jabatan</th><th>Username</th><th>Password</th><th>Hak Akses</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

/** ID PIC yang sedang diedit di form (null = mode tambah). */
let editPicId=null;

/** Mengosongkan form PIC dan kembali ke mode tambah (tombol Batal). */
function resetPicForm(){
 editPicId=null;
 const n=$('#pic_name'),t=$('#pic_title');
 if($('#pic_user'))$('#pic_user').value='';if($('#pic_pass'))$('#pic_pass').value='';if($('#pic_role'))$('#pic_role').value='admin';
 if(n)n.value='';
 if(t)t.value='';
 const h=$('#picFormTitle');
 if(h)h.textContent='Tambah PIC Baru';
}

/** Mengisi form dengan data PIC untuk diedit. */
function editPic(id){
 if(currentUser!=='user')return toast('Akses ditolak! Hanya User yang dapat mengelola Master PIC.');
 const p=(S.pics||[]).find(x=>x.id===id);
 if(!p)return;
 editPicId=id;
 $('#pic_name').value=p.name;
 $('#pic_title').value=p.title||'';
 $('#pic_user').value=p.username||'';$('#pic_pass').value='';$('#pic_role').value=picRole(p);
 $('#picFormTitle').textContent='Edit Data PIC';
 scrollTo(0,0);
}

/** Validasi (nama & jabatan wajib, nama tidak boleh ganda) lalu tambah/ubah PIC. Saat ubah, riwayat transaksi lama ikut disinkronkan. */
async function savePic(){
 if(currentUser!=='user')return toast('Akses ditolak! Hanya User yang dapat mengelola Master PIC.');
 const name=$('#pic_name')?.value.trim(),title=$('#pic_title')?.value.trim();
 const uname=($('#pic_user')?.value||'').trim().toLowerCase();let pw=($('#pic_pass')?.value||'');
 if(!name||!title)return toast('Nama dan jabatan PIC wajib diisi.');
 if((S.pics||[]).some(p=>p.id!==editPicId&&p.name.toLowerCase()===name.toLowerCase()))return toast('Nama PIC sudah terdaftar.');
 const cur=editPicId?(S.pics||[]).find(x=>x.id===editPicId):null;
 if(uname){
  if(!/^[a-z0-9._-]{3,30}$/.test(uname))return toast('Username 3-30 karakter: huruf kecil, angka, titik, strip, atau underscore (tanpa spasi).');
  if(Object.hasOwn(ACCOUNTS,uname))return toast('Username itu dipakai akun sistem. Gunakan username lain.');
  if((S.pics||[]).some(p=>p.id!==editPicId&&p.username&&String(p.username).toLowerCase()===uname))return toast('Username sudah dipakai PIC lain.');
  if(!(cur&&cur.passHash)&&!pw)pw='123';   // Update 38: akun baru tanpa password -> 123
  const mn=pwMin({name,username:uname});
  if(!(cur&&cur.passHash)&&pw.length<mn)return toast('Password minimal '+mn+' karakter.');
  if(pw&&pw.length<mn)return toast('Password minimal '+mn+' karakter.');
 }else if(pw)return toast('Isi Username dulu bila ingin mengatur Password.');
 // Hak akses ditentukan akun User (fungsi ini hanya bisa dijalankan User)
 let role=cur?picRole(cur):'admin';
 {const rv=$('#pic_role')?.value;if(Object.hasOwn(ACCOUNTS,rv))role=rv}
 if(cur&&cur.id===currentPicId&&role!==picRole(cur))return toast('Tidak dapat mengubah hak akses akun yang sedang Anda pakai.');
 let cred=null;
 if(uname){
  if(pw){const salt=newSalt();cred={username:uname,salt,passHash:await hashPw(salt,pw),pw,pwV:1}}
  else cred={username:uname,salt:cur.salt,passHash:cur.passHash,pw:cur.pw};
 }
 if(editPicId){
  const p=S.pics.find(x=>x.id===editPicId);
  if(p){
   const old=p.name;
   p.name=name;
   p.title=title;
   if(cred){p.username=cred.username;p.salt=cred.salt;p.passHash=cred.passHash;p.role=role;if(cred.pw)p.pw=cred.pw;else delete p.pw}
   else{delete p.username;delete p.salt;delete p.passHash;delete p.role;delete p.pw}
   // Sinkronkan nama & jabatan PIC pada riwayat transaksi lama
   S.tx.forEach(t=>{if(t.pic===old){t.pic=name;t.picTitle=title;}});
  }
 }else S.pics.push({id:uid(),name,title,active:true,createdBy:currentUser,...(cred?{...cred,role}:{})});
 editPicId=null;
 save();
 toast('Master PIC berhasil disimpan.');
 render();
}

/** Mengaktifkan / menonaktifkan PIC. */
/** ID PIC yang passwordnya sedang ditampilkan di tabel Master PIC (hanya User). */
let picPwShown=new Set();
function togglePicPw(id){
 if(currentUser!=='user')return toast('Akses ditolak! Hanya User yang dapat melihat password PIC.');
 if(picPwShown.has(id))picPwShown.delete(id);else picPwShown.add(id);
 render();
}

function togglePic(id){
 if(currentUser!=='user')return toast('Akses ditolak! Hanya User yang dapat mengelola Master PIC.');
 const p=(S.pics||[]).find(x=>x.id===id);
 if(!p)return;
 p.active=p.active===false;
 save();
 toast(p.active?'PIC diaktifkan':'PIC dinonaktifkan');
 render();
}

/** Menghapus PIC dengan konfirmasi dua klik (riwayat transaksi tetap). */
function deletePic(id){
 if(currentUser!=='user')return toast('Akses ditolak! Hanya User yang dapat mengelola Master PIC.');
 const p=(S.pics||[]).find(x=>x.id===id);
 if(!p)return;
 if(pend!=='picdel_'+id){
  pend='picdel_'+id;render();
  const token=pend;
  setTimeout(()=>{if(pend===token){pend=null;if(V==='pic')render()}},3000);
  return;
 }
 S.pics=S.pics.filter(x=>x.id!==id);
 pend=null;
 save();
 toast('PIC berhasil dihapus dari Master PIC. Riwayat transaksi tetap tersimpan.');
 render();
}

/* ==========================================================================
   [18] FITUR: STOCK OPNAME
   --------------------------------------------------------------------------
   Tujuan   : Mencocokkan stok sistem dengan hitungan fisik menggunakan daftar pemeriksaan.
   Menu     : tab "opname" -> vOpname(). Akses: user & admin (supervisor tidak punya menu ini).
   Data     : OPQ (antrean pemeriksaan sementara), S.opnames (riwayat; dikelompokkan per batchId oleh opnameGroups()), S.items (stok), S.tx.
   Alur     : pilih barang -> stok sistem tampil otomatis -> isi stok fisik, PIC, keterangan
              -> klik Tambahkan ke Daftar Pemeriksaan (addOpnameToQueue / saveOpname)
              -> periksa seluruh baris di Daftar Pemeriksaan Stock Opname
              -> klik Konfirmasi & Simpan Semua Hasil Opname (commitOpnameQueue).
              Ada selisih: stok sistem diganti stok fisik + transaksi penyesuaian (isAdj, isOpname).
              Tanpa selisih: hanya tersimpan satu baris riwayat opname (selisih 0).
   Cetak    : printStockOpnameSheet() membuat lembar kerja kosong untuk dibawa ke gudang.
   Cara ubah: Field/validasi -> addOpnameToQueue() & commitOpnameQueue(). Tampilan -> vOpname().
   ========================================================================== */

/* ===== Update 35: Riwayat Stock Opname dikelompokkan per grup (Stock Opname 1, 2, 3, ...) =====
   Satu kali "Konfirmasi & Simpan Semua Hasil Opname" = satu grup. Setiap record opname diberi batchId + batchNo.
   Record lama (tanpa batchId) dikelompokkan per tanggal dan diberi nomor urut dari yang terlama. */
let openOpnId=null;   // id grup opname yang terbuka (null = grup terbaru, '' = semua tertutup)

/** Mengelompokkan S.opnames menjadi grup [{id,no,date,rows}] terurut dari nomor terbesar (terbaru). */
function opnameGroups(){
 const m=new Map();
 (S.opnames||[]).forEach(o=>{
  const id=o.batchId||('L'+(o.date||''));
  if(!m.has(id))m.set(id,{id,no:o.batchNo||0,date:o.date||'',rows:[]});
  m.get(id).rows.push(o);
 });
 const g=[...m.values()];
 let n=0;
 g.filter(x=>!x.no).sort((a,b)=>String(a.date).localeCompare(String(b.date))).forEach(x=>{x.no=++n});
 return g.sort((a,b)=>b.no-a.no);
}

/** Memberi batchId/batchNo permanen pada record lama agar nomor grup tidak bergeser. */
function stampLegacyOpnames(){
 opnameGroups().forEach(g=>g.rows.forEach(o=>{if(!o.batchId){o.batchId=g.id;o.batchNo=g.no}}));
}

/** HTML daftar grup riwayat opname (accordion, mengikuti gaya Proses Request). */
function opnameGroupsHtml(){
 const gs=opnameGroups();
 if(!gs.length)return '<div class="card mt" style="text-align:center;padding:20px">Belum ada riwayat stock opname.</div>';
 const canDel=currentUser==='user';
 const openId=openOpnId===null?gs[0].id:openOpnId;
 return gs.map(g=>{
  const isOpen=openId===g.id,diffN=g.rows.filter(o=>o.diff!==0).length;
  const pics=[...new Set(g.rows.map(o=>o.pic).filter(Boolean))].join(', ')||'-';
  const rows=isOpen?g.rows.map((o,i)=>`<tr>
   <td class="c">${i+1}</td>
   <td>${esc(o.sku)} · ${esc(o.name)}</td>
   <td class="r">${num(o.systemQty)}</td>
   <td class="r">${num(o.actualQty)}</td>
   <td class="r"><b style="color:${o.diff<0?'var(--er)':'var(--ok)'}">${o.diff>0?'+':''}${num(o.diff)}</b></td>
   <td>${esc(o.pic||'-')}${o.picTitle?`<small>${esc(o.picTitle)}</small>`:''}</td>
   <td>${esc(o.note||'-')}</td>
   ${canDel?`<td><button class="btn s d" onclick="delOpnameRecord('${o.id}')">${pend==='opn_'+o.id?'Yakin Hapus?':'Hapus'}</button></td>`:''}
  </tr>`).join(''):'';
  return `<div class="card pr-card ${isOpen?'open':''}">
   <div class="pr-head" onclick="toggleOpnameGroup('${esc(g.id)}')">
    <div>
     <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
      <b style="font-size:15px;color:var(--ac)">🧮 Stock Opname ${g.no}</b>
      <span class="b ok">${g.rows.length} Barang</span>${diffN?`<span class="b wa">${diffN} Selisih</span>`:'<span class="b ok">Tanpa Selisih</span>'}
     </div>
     <div class="mt" style="font-size:12px;margin-top:3px">Tanggal: ${esc(g.date)} &nbsp;|&nbsp; PIC: ${esc(pics)} &nbsp;|&nbsp; Klik untuk ${isOpen?'menyembunyikan':'melihat'} daftar sparepart</div>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
     ${canDel?`<button class="btn s d" onclick="delOpnameGroup('${esc(g.id)}',event)" title="Hapus seluruh riwayat grup ini (stok tidak berubah)">${pend==='opg_'+g.id?'Yakin Hapus Grup?':'Hapus Grup'}</button>`:''}
     <span style="font-size:14px;color:var(--mt);padding:0 4px">${isOpen?'▲':'▼'}</span>
    </div>
   </div>
   ${isOpen?`<div class="pr-body"><div class="tw" style="background:var(--sf);border:1px solid var(--bd)"><table><thead><tr><th class="c" style="width:42px">No</th><th>Barang</th><th class="r">Stok Sistem</th><th class="r">Stok Fisik</th><th class="r">Selisih</th><th>PIC</th><th>Keterangan</th>${canDel?'<th>Aksi</th>':''}</tr></thead><tbody>${rows}</tbody></table></div></div>`:''}
  </div>`;
 }).join('');
}

/** Buka/tutup satu grup riwayat opname. */
function toggleOpnameGroup(id){
 const cur=openOpnId===null?(opnameGroups()[0]||{}).id:openOpnId;
 openOpnId=(cur===id)?'':id;
 render();
}

/** Hapus seluruh riwayat satu grup opname (dua klik). Stok TIDAK dikembalikan, sama seperti hapus per baris. Khusus User. */
function delOpnameGroup(id,ev){
 if(ev)ev.stopPropagation();
 if(currentUser!=='user')return toast('Akses ditolak! Hanya User utama yang dapat menghapus riwayat Stock Opname.');
 if(pend!=='opg_'+id){
  pend='opg_'+id;
  render();
  setTimeout(()=>{if(pend==='opg_'+id){pend=null;if(V==='opname')render()}},3000);
  return;
 }
 pend=null;
 const ids=new Set(opnameGroups().filter(g=>g.id===id).flatMap(g=>g.rows.map(o=>o.id)));
 S.opnames=(S.opnames||[]).filter(o=>!ids.has(o.id));
 save();
 toast('Riwayat grup Stock Opname berhasil dihapus');
 render();
}

/** Daftar pemeriksaan stock opname sementara; stok belum berubah sampai tombol konfirmasi ditekan. */
let OPQ=[];

/** Tampilan form Stock Opname, Daftar Pemeriksaan Stock Opname, dan tabel riwayat opname (30 terbaru). */
function vOpname(){
 const history=opnameGroupsHtml();
 return `<div class="page-head"><div><h2>🧮 Stock Opname</h2><p class="page-subtitle">Tambahkan hasil hitung fisik beberapa sparepart ke daftar pemeriksaan, periksa kembali selisihnya, lalu konfirmasi untuk menyesuaikan stok sekaligus.</p></div><div class="page-actions"><button class="btn p" onclick="printStockOpnameSheet()">📄 Cetak Form Perbandingan PDF</button></div></div>
 <div class="card"><div class="fm">
  <div><label>Barang *</label><input id="op_item" list="op_dl" placeholder="Cari SKU / nama barang" autocomplete="off" onchange="opnameInfo()" oninput="opnameInfo()"><datalist id="op_dl">${S.items.map(i=>`<option value="${esc(i.sku+' · '+i.name)}">Stok Sistem: ${num(i.stock)} ${esc(i.unit)}</option>`).join('')}</datalist><div id="op_hint" class="mt" style="font-size:12px;margin-top:4px">Pilih barang untuk melihat stok sistem.</div></div>
  <div><label>Stok Sistem Saat Ini</label><input id="op_system" readonly placeholder="Otomatis"></div>
  <div><label>Stok Fisik (Hasil Hitung) *</label><input id="op_actual" type="text" inputmode="decimal" oninput="cleanDec(this)" placeholder="Ketik hasil hitung fisik…" onkeydown="if(event.key==='Enter')addOpnameToQueue()"></div>
  <div><label>PIC Opname${curPic()?'':' *'}</label>${picFieldHtml('op_pic')}</div>
  <div style="grid-column:1/-1"><label>Keterangan (Lokasi / Kondisi / Alasan Selisih)</label><input id="op_note" placeholder="Contoh: Rak A-01 sesuai fisik / 1 pcs rusak korosi" onkeydown="if(event.key==='Enter')addOpnameToQueue()"></div>
 </div>
 <div style="margin-top:16px"><button class="btn p" onclick="addOpnameToQueue()">＋ Tambahkan ke Daftar Pemeriksaan Opname</button></div></div>
 <div id="opQueue" style="margin-top:14px">${opnameQueueHtml()}</div>
 <div style="margin-top:14px"><h3 style="margin:0 0 8px">Riwayat Stock Opname per Grup</h3>${history}</div>`;
}

/** Membuat tampilan daftar pemeriksaan Stock Opname. Menambahkan barang ke daftar belum mengubah stok. */
function opnameQueueHtml(){
 const q=OPQ||[];
 const diffCount=q.filter(x=>{const it=findById(x.itemId);const sys=it?Number(it.stock)||0:x.systemQty;return r3(x.actualQty-sys)!==0}).length;
 const rows=q.map((x,n)=>{
  const it=findById(x.itemId);
  const sys=it?r3(Number(it.stock)||0):r3(x.systemQty);
  const actual=r3(x.actualQty);
  const diff=r3(actual-sys);
  const unit=it?it.unit:(x.unit||'pcs');
  return `<tr>
   <td>${n+1}</td>
   <td><b>${esc(it?it.sku:x.sku)}</b><small>${esc(it?it.name:x.name)}</small></td>
   <td class="r">${num(sys)} ${esc(unit)}</td>
   <td class="r" style="width:140px"><input type="text" inputmode="decimal" value="${esc(actual)}" oninput="cleanDec(this)" style="text-align:right;padding:5px 8px;max-width:95px" onchange="updOpnameQueueActual(${n},this.value)"> ${esc(unit)}</td>
   <td class="r"><b style="color:${diff===0?'var(--ok)':diff>0?'var(--ok)':'var(--er)'}">${diff>0?'+':''}${num(diff)}</b> ${esc(unit)}${diff===0?'<small>Sesuai</small>':`<small>${diff>0?'Lebih':'Kurang'}</small>`}</td>
   <td>${esc(x.pic||'-')}${x.picTitle?`<small>${esc(x.picTitle)}</small>`:''}<small>${esc(x.date||today())}</small></td>
   <td><input type="text" placeholder="Keterangan (opsional)" value="${esc(x.note||'')}" style="padding:5px 8px;min-width:140px" onchange="updOpnameQueueNote(${n},this.value)"></td>
   <td><button class="btn s d" onclick="removeOpnameQueueItem(${n})">Hapus</button></td>
  </tr>`;
 }).join('');
 return `<div class="card">
  <div class="row" style="justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
   <div><h3>📋 Daftar Pemeriksaan Barang Stock Opname</h3>
    <p class="mt">Periksa seluruh hasil hitung fisik terlebih dahulu. Stok gudang dan riwayat opname belum berubah sebelum konfirmasi akhir.</p></div>
   <span class="b ${diffCount>0?'wa':'ok'}">${q.length} barang · ${diffCount} selisih</span>
  </div>
  ${q.length?`<div class="tw" style="margin-top:10px"><table><thead><tr><th>No.</th><th>Barang</th><th class="r">Stok Sistem</th><th class="r">Stok Fisik</th><th class="r">Selisih</th><th>PIC & Tanggal</th><th>Keterangan</th><th>Aksi</th></tr></thead><tbody>${rows}</tbody></table></div>
   <div class="form-actions" style="margin-top:14px;justify-content:flex-end">
    <button class="btn" onclick="clearOpnameQueue()">Kosongkan Daftar</button>
    <button class="btn p" onclick="commitOpnameQueue()">✓ Konfirmasi & Simpan Semua Hasil Opname (${q.length} barang)</button>
   </div>`:`<div class="mt" style="padding:16px;text-align:center;border:1px dashed var(--bd);border-radius:10px;margin-top:10px">Belum ada barang dalam daftar pemeriksaan opname. Tambahkan barang dari formulir di atas.</div>`}
 </div>`;
}

/** Gambar ulang panel daftar pemeriksaan opname saja tanpa mengganggu isian form. */
function drawOpnameQueue(){
 qSave();
 const el=$('#opQueue');if(el)el.innerHTML=opnameQueueHtml();
}

/** Tambahkan satu baris hasil hitung fisik ke daftar pemeriksaan Stock Opname, tanpa mengubah stok. */
function addOpnameToQueue(){
 const i=findOpItem($('#op_item')?.value);
 const rawActual=String($('#op_actual')?.value??'').trim();
 const actual=r3(parseDec(rawActual));
 const pic=picValue('op_pic');
 const note=($('#op_note')?.value||'').trim();
 if(!i)return toast('Pilih barang yang valid dari daftar.');
 if(rawActual===''||!Number.isFinite(actual)||actual<0)return toast('Isi stok fisik dengan angka 0 atau lebih.');
 if(!pic)return toast('Pilih PIC Opname dari daftar.');
 if(!findPic(pic))return toast('PIC tidak valid. Pilih PIC yang terdaftar pada Master PIC.');
 const before=r3(Number(i.stock)||0);
 const exIdx=OPQ.findIndex(x=>x.itemId===i.id);
 if(exIdx>=0){
  OPQ[exIdx].systemQty=before;
  OPQ[exIdx].actualQty=actual;
  OPQ[exIdx].diff=r3(actual-before);
  OPQ[exIdx].pic=pic;
  OPQ[exIdx].picTitle=findPic(pic)?.title||'';
  if(note)OPQ[exIdx].note=note;
  OPQ[exIdx].date=today();
  toast(`Data opname "${i.name}" di daftar pemeriksaan diperbarui (Stok fisik: ${num(actual)} ${i.unit}).`);
 }else{
  OPQ.push({
   id:uid(),date:today(),itemId:i.id,sku:i.sku,name:i.name,unit:i.unit,
   systemQty:before,actualQty:actual,diff:r3(actual-before),pic,picTitle:findPic(pic)?.title||'',note,by:currentUser
  });
  qSave();toast('Barang ditambahkan ke daftar pemeriksaan opname. Stok belum berubah.');
 }
 if($('#op_item'))$('#op_item').value='';
 if($('#op_system'))$('#op_system').value='';
 if($('#op_actual'))$('#op_actual').value='';
 if($('#op_note'))$('#op_note').value='';
 if($('#op_hint'))$('#op_hint').textContent='Pilih barang untuk melihat stok sistem.';
 drawOpnameQueue();
 $('#op_item')?.focus();
}

/** Mengubah jumlah stok fisik langsung dari tabel daftar pemeriksaan opname. */
function updOpnameQueueActual(index,val){
 if(!OPQ||index<0||index>=OPQ.length)return;
 const raw=String(val??'').trim();
 const actual=r3(parseDec(raw));
 if(raw===''||!Number.isFinite(actual)||actual<0){
  toast('Stok fisik harus berupa angka 0 atau lebih.');
  drawOpnameQueue();
  return;
 }
 const row=OPQ[index];
 const it=findById(row.itemId);
 const sys=it?r3(Number(it.stock)||0):r3(row.systemQty);
 row.systemQty=sys;
 row.actualQty=actual;
 row.diff=r3(actual-sys);
 drawOpnameQueue();
}

/** Mengubah keterangan langsung dari tabel daftar pemeriksaan opname. */
function updOpnameQueueNote(index,val){
 if(!OPQ||index<0||index>=OPQ.length)return;
 OPQ[index].note=String(val||'').trim();
 qSave();
}

/** Hapus satu baris dari daftar pemeriksaan opname. */
function removeOpnameQueueItem(index){
 if(!OPQ||index<0||index>=OPQ.length)return;
 OPQ.splice(index,1);
 drawOpnameQueue();
}

/** Kosongkan seluruh daftar pemeriksaan opname tanpa mengubah stok. */
function clearOpnameQueue(){
 if(!OPQ||!OPQ.length)return;
 OPQ=[];
 drawOpnameQueue();
 toast('Daftar pemeriksaan opname dikosongkan. Stok tidak berubah.');
}

/** Validasi ulang seluruh daftar pemeriksaan opname lalu simpan sekaligus ke riwayat & sesuaikan stok. */
function commitOpnameQueue(){
 const q=OPQ||[];
 if(!q.length)return toast('Daftar pemeriksaan opname masih kosong.');
 for(const x of q){
  const it=findById(x.itemId);
  if(!it)return toast(`Barang "${x.name||x.sku}" tidak ditemukan di Master Barang. Hapus baris tersebut lalu periksa kembali.`);
  if(!Number.isFinite(x.actualQty)||x.actualQty<0)return toast(`Stok fisik untuk "${it.name}" tidak valid.`);
  if(!String(x.pic||'').trim())return toast(`PIC opname untuk "${it.name}" belum diisi.`);
 }
 S.opnames=S.opnames||[];
 stampLegacyOpnames();
 const batchId=uid(),batchNo=Math.max(0,...opnameGroups().map(g=>g.no))+1;
 let adjCount=0;
 q.forEach(x=>{
  const it=findById(x.itemId);
  const before=r3(Number(it.stock)||0);
  const actual=r3(Number(x.actualQty)||0);
  const diff=r3(actual-before);
  const rec={
   id:uid(),date:x.date||today(),itemId:it.id,sku:it.sku,name:it.name,
   systemQty:before,actualQty:actual,diff,batchId,batchNo,pic:x.pic.trim(),picTitle:x.picTitle||'',note:x.note||'',by:x.by||currentUser
  };
  S.opnames.push(rec);
  if(diff!==0){
   it.stock=actual;
   S.tx.push({
    id:uid(),date:x.date||today(),time:wibTime(),item:it.id,sku:it.sku,name:it.name,unit:it.unit,type:diff>0?'in':'out',
    qty:r3(Math.abs(diff)),pic:x.pic.trim(),by:x.by||currentUser,isAdj:true,isOpname:true,
    note:'Penyesuaian Stock Opname'+(rec.note?': '+rec.note:'')
   });
   adjCount++;
  }
 });
 const totalCount=q.length;
 OPQ=[];
 openOpnId=batchId;
 save();
 toast(`Stock Opname ${batchNo}: ${totalCount} barang berhasil disimpan (${adjCount} penyesuaian stok).`);
 go('opname');
}

/** Alias kompatibilitas: memanggil addOpnameToQueue(). */
function saveOpname(){
 addOpnameToQueue();
}

function delOpnameRecord(id){
 if(currentUser!=='user')return toast('Akses ditolak! Hanya User utama yang dapat menghapus riwayat Stock Opname.');
 if(pend!=='opn_'+id){
  pend='opn_'+id;
  render();
  setTimeout(()=>{if(pend==='opn_'+id){pend=null;if(V==='opname')render()}},3000);
  return;
 }
 pend=null;
 S.opnames=(S.opnames||[]).filter(x=>x.id!==id);
 save();
 toast('Riwayat Stock Opname berhasil dihapus');
 render();
}

/** Cetak lembar Form Perbandingan Stock Opname (daftar barang & stok sistem, kolom isian fisik kosong). Perlu izin pop-up. */
function printStockOpnameSheet(){
 const w=window.open('','_blank');
 if(!w)return toast('Izinkan pop-up browser untuk mengekspor PDF');
 const rows=(S.items||[]).slice().sort((a,b)=>skuCollator.compare(String(a.sku||''),String(b.sku||''))).map((it,idx)=>`<tr>
  <td class="c">${idx+1}</td><td>${esc(it.sku||'-')}</td><td><b>${esc(it.name||'-')}</b></td>
  <td>${esc(it.cat||'-')}</td><td>${esc(it.loc||'-')}</td><td class="c">${esc(it.unit||'pcs')}</td>
  <td class="num">${num(it.stock)}</td><td class="write"></td><td class="write"></td><td class="write"></td>
 </tr>`).join('');
 w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Form-Perbandingan-Stock-Opname-${today()}</title><style>
 @page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{font:10px/1.35 Arial,sans-serif;color:#172033;margin:0}
 h1{font-size:17px;margin:0 0 3px;text-transform:uppercase}.sub{font-size:10px;color:#475569;margin:0}
 .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #334155;padding-bottom:8px;margin-bottom:9px}
 .meta{display:grid;grid-template-columns:repeat(2,auto);gap:4px 18px;font-size:10px}.line{display:inline-block;border-bottom:1px solid #64748b;min-width:105px;height:13px;vertical-align:bottom}
 table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #94a3b8;padding:5px 5px;vertical-align:middle;overflow-wrap:anywhere}
 th{background:#e2e8f0;font-size:9px;text-align:center}td{height:25px}td.c{text-align:center}td.num{text-align:right;font-variant-numeric:tabular-nums}
 td.write{background:#fff;min-width:55px}.foot{margin-top:8px;font-size:9px;color:#475569}.sign{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:20px;page-break-inside:avoid}.sign div{text-align:center;border-top:1px solid #64748b;padding-top:5px;margin-top:35px}
 .no-print{margin:12px 0;padding:8px;background:#eff6ff;border:1px solid #bfdbfe}@media print{.no-print{display:none}}
 </style></head><body>
 <div class="no-print">Pilih printer <b>Save as PDF</b> untuk menyimpan form ini sebagai PDF.</div>
 <div class="head"><div><h1>Form Perbandingan Stock Opname</h1><p class="sub">Maintenance Inventory Management System (MIMS) · Daftar barang dan saldo sistem saat dicetak (Urut Berdasarkan Kode SKU)</p></div>
 <div class="meta"><span><b>Tanggal Opname:</b> <span class="line"></span></span><span><b>Lokasi / Gudang:</b> <span class="line"></span></span><span><b>Nama Admin:</b> <span class="line"></span></span><span><b>Departemen:</b> <span class="line"></span></span></div></div>
 <table><thead><tr><th style="width:30px">No</th><th style="width:78px">Kode SKU</th><th>Nama Barang</th><th style="width:75px">Kategori</th><th style="width:65px">Lokasi</th><th style="width:42px">Satuan</th><th style="width:72px">Stok di Dashboard</th><th style="width:75px">Stok Fisik</th><th style="width:65px">Selisih</th><th style="width:100px">Keterangan</th></tr></thead><tbody>${rows||'<tr><td colspan="10" style="text-align:center">Belum ada master barang</td></tr>'}</tbody></table>
 <p class="foot">Petunjuk: Isi kolom Stok Fisik berdasarkan hasil perhitungan aktual. Selisih = Stok Fisik − Stok di Dashboard. Beri keterangan untuk barang rusak, hilang, atau kondisi khusus.</p>
 <div class="sign"><div>Petugas Stock Opname</div><div>Admin Gudang</div><div>Mengetahui / Supervisor</div></div>
 <script>window.onload=()=>{window.focus();window.print()}<\/script></body></html>`);
 w.document.close();
}

/** Mencari barang dari teks pilihan opname (cocok SKU, nama, atau "SKU · Nama"). */
function findOpItem(v){
 return findItem(v);
}

/** Mengisi otomatis kolom stok sistem & petunjuk saat barang dipilih. */
function opnameInfo(){
 const i=findOpItem($('#op_item')?.value);
 if($('#op_system'))$('#op_system').value=i?`${num(i.stock)} ${i.unit}`:'';
 if($('#op_hint'))$('#op_hint').innerHTML=i?`Stok sistem saat ini: <b>${num(i.stock)} ${esc(i.unit)}</b> · Lokasi: Rak ${esc(i.loc||'-')} · ${badge(i)}`:'Pilih barang untuk melihat stok sistem.';
}

/* ==========================================================================
   [19] FITUR: EXPORT / IMPORT
   --------------------------------------------------------------------------
   Tujuan   : Cadangan data, laporan, dan pembaruan massal.
   Menu     : tab "data" -> vData(). Akses: user. Dialog laporan Daftar Suku Cadang dibuka dari
              halaman Daftar Suku Cadang (openExportDialog).
   Isi      :
     - Export JSON  : cadangan LENGKAP (seluruh S termasuk PIC) -> expJSON(); juga mencatat S.meta.lastBackupAt.
     - Export CSV   : barang (items), transaksi (tx), PIC (pics) -> expCSV(jenis). Pemisah titik koma, UTF-8 BOM.
     - Import JSON  : MENGGANTI seluruh data (konfirmasi dua klik) -> doImport().
     - Import CSV   : dikenali otomatis dari header: kolom "sku"+"nama" = barang (tambah/ubah per SKU,
                      selisih stok jadi transaksi isAdj); kolom "nama"+"jabatan" = PIC (tambah/ubah per nama).
     - Laporan Daftar Suku Cadang: PDF (printInventoryReport) dan Excel .xls (runExcelExport) dengan
                      rentang tanggal, preset, dan opsi sembunyikan barang tanpa mutasi.
   Cara ubah: Kolom CSV -> expCSV(), expSampleCSV(), doImport() (ubah ketiganya bersamaan).
              Struktur JSON mengikuti S, jadi koleksi baru wajib dipulihkan di cabang JSON doImport().
   ========================================================================== */

/** Tampilan halaman Export / Import (tombol export, upload import, contoh file, dan kartu Auto Backup). */
function vData(){
 if(currentUser!=='user')return `<div class="card" style="padding:24px;text-align:center"><h3 style="color:var(--er)">Akses Dibatasi</h3><p class="mt">Menu Export/Import database hanya dapat diakses oleh akun User utama.</p><button class="btn p" onclick="go('dash')">Kembali ke Dashboard</button></div>`;
 return `<div class="page-head"><div><h2>Export / Import Data</h2><p class="page-subtitle">Cadangkan seluruh database (manual atau otomatis ke folder pilihan) atau perbarui master suku cadang secara massal via Microsoft Excel (.csv).</p></div></div>
 <div class="grid two" style="margin-top:0">
  <div class="card">
   <h3>📤 Export Data</h3>
   <p class="mt">Unduh data sebagai cadangan penuh (.json, sudah termasuk Data PIC) atau laporan tabel untuk dibuka di Microsoft Excel (.csv).</p>
   <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
    <button class="btn p" onclick="expJSON()">💾 Cadangan Lengkap (.json)</button>
    <button class="btn" onclick="expCSV('items')">📋 Daftar Barang (.csv)</button>
    <button class="btn" onclick="expCSV('pics')">👥 Data PIC (.csv)</button>
    <button class="btn" onclick="expCSV('tx')">🕑 Riwayat Transaksi (.csv)</button>
   </div>
  </div>
  <div class="card">
   <h3>📥 Import Data</h3>
   <p class="mt">File <b>.json</b> menggantikan seluruh data (termasuk Data PIC). File <b>.csv</b> otomatis dikenali: berkolom <b>sku</b> memperbarui stok atau menambah SKU baru, berkolom <b>nama</b> dan <b>jabatan</b> memperbarui Data PIC berdasarkan nama.</p>
   <input id="imp" type="file" accept=".json,.csv" style="margin-bottom:10px">
   <div style="display:flex;gap:8px;flex-wrap:wrap">
    <button class="btn p" onclick="doImport()">⬆️ Proses Import</button>
    <button class="btn" onclick="expSampleCSV()">📄 Contoh Import Sparepart (.csv)</button>
    <button class="btn" onclick="expSamplePicCSV()">👥 Contoh Import PIC (.csv)</button>
   </div>
  </div>
 </div>
 ${abCardHtml()}
 <div class="card" style="margin-top:14px">
  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:8px">
   <h3 style="margin:0">📌 Panduan & Contoh Format CSV Suku Cadang</h3>
   <button class="btn s p" onclick="expSampleCSV()">⬇️ Unduh Template Contoh (.csv)</button>
  </div>
  <p class="mt" style="font-size:13px;margin:0 0 10px">Gunakan pemisah titik koma (<code>;</code>) atau koma (<code>,</code>). Kolom <b>sku</b> dan <b>nama</b> wajib diisi. Angka berformat Indonesia seperti <code>1.250</code> atau <code>1,5</code> dikenali otomatis. Berikut adalah contoh isi file CSV yang valid:</p>
  <pre style="background:var(--bg);border:1px solid var(--bd);padding:12px;border-radius:8px;overflow-x:auto;font-size:12px;margin:0">sku;nama;kategori;lokasi;satuan;stok;minimum;supplier
MEK-001;Bearing 6205 ZZ;Mekanikal;A-01;pcs;50;20;PT Sinar Bearing
ELK-004;Relay Omron MY2N 24VDC;Elektrikal;B-04;unit;15;5;PT Otomasi Nusantara
PLM-003;Chain Lube Spray 400ml;Pelumas;C-03;kaleng;24;10;PT Pelumas Utama</pre>
  <p class="mt" style="font-size:13px;margin:12px 0 8px">Format CSV <b>Data PIC</b> (kolom <b>nama</b> dan <b>jabatan</b> wajib, kolom <b>status</b> opsional berisi <code>aktif</code> atau <code>nonaktif</code>). PIC dengan nama yang sama akan diperbarui, nama baru akan ditambahkan:</p>
  <pre style="background:var(--bg);border:1px solid var(--bd);padding:12px;border-radius:8px;overflow-x:auto;font-size:12px;margin:0">nama;jabatan;status
Andi;Teknisi Mekanik;aktif
Budi;Teknisi Elektrik;aktif</pre>
 </div>`;
}

/** Melindungi satu nilai untuk CSV (tanda kutip bila memuat ; , " atau baris baru). */
const csvc=v=>{v=String(v==null?'':v);if(/^[=+@\t\r]|^-(?!\d)/.test(v))v="'"+v;return /[";,\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};

/** Mengunduh cadangan lengkap (.json) dan mencatat waktu backup terakhir. */
function expJSON(){S.meta=S.meta||{};S.meta.lastBackupAt=new Date().toISOString();save();dl('warehouse-backup-'+today()+'.json',JSON.stringify(S,null,2),'application/json');if(V==='dash')render()}

/** Mengunduh contoh file CSV Data PIC (kolom nama, jabatan, status). */
function expSamplePicCSV(){
 const sample=[['nama','jabatan','status'],['Andi','Teknisi Mekanik','aktif'],['Budi','Teknisi Elektrik','aktif'],['Rian','Welder','nonaktif']];
 dl('contoh-import-pic.csv','\ufeff'+sample.map(a=>a.map(csvc).join(';')).join('\r\n'),'text/csv');
}

/** Mengunduh contoh file CSV Data Sparepart. */
function expSampleCSV(){
 const sample=[
  ['sku','nama','kategori','lokasi','satuan','stok','minimum','supplier'],
  ['MEK-001','Bearing 6205 ZZ','Mekanikal','A-01','pcs',50,20,'PT Sinar Bearing'],
  ['ELK-004','Relay Omron MY2N 24VDC','Elektrikal','B-04','unit',15,5,'PT Otomasi Nusantara'],
  ['PLM-003','Chain Lube Spray 400ml','Pelumas','C-03','kaleng',24,10,'PT Pelumas Utama'],
  ['APD-002','Kacamata Safety Clear','APD','E-03','pcs',30,10,'PT Safety Pratama']
 ];
 dl('contoh-import-sparepart.csv','\ufeff'+sample.map(a=>a.map(csvc).join(';')).join('\r\n'),'text/csv');
}

/* --------------------------------------------------------------------------
   Dialog & laporan Daftar Suku Cadang (PDF / Excel)
   -------------------------------------------------------------------------- */

/** Format tanggal panjang Indonesia dari "YYYY-MM-DD", contoh "4 November 2026". */
const fmtD=s=>s?new Date(s+'T12:00:00Z').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Jakarta'}):'';

/** Teks periode laporan ("Semua periode" atau "dari s/d sampai"). */
const periodLabel=(f,t)=>(!f&&!t)?'Semua periode':(f?fmtD(f):'awal')+' s/d '+(t?fmtD(t):'sekarang');

/** Rentang tanggal [dari, sampai] untuk tombol preset: "all" (semua), "month" (bulan ini), "last" (bulan lalu), "30" (30 hari terakhir). */
function expPresetRange(p){
 const td=today(),m1=td.slice(0,8)+'01';
 if(p==='all')return['',''];
 if(p==='month')return[m1,td];
 if(p==='last'){const e=dateOffset(m1,-1);return[e.slice(0,8)+'01',e]}
 if(p==='30')return[dateOffset(td,-29),td];
 return[$('#exp_from').value,$('#exp_to').value];
}

/** Menandai tombol preset yang aktif di dialog. */
function markExpChip(p){document.querySelectorAll('#expDlg [data-p]').forEach(b=>b.classList.toggle('p',b.dataset.p===p))}

/** Memperbarui keterangan periode di dialog dan memberi peringatan bila tanggal terbalik. */
function updExpHint(){
 const f=$('#exp_from')?.value||'',t=$('#exp_to')?.value||'',h=$('#exp_hint');
 if(!h)return;
 if(f&&t&&f>t){h.style.color='var(--er)';h.textContent='Tanggal "Dari" tidak boleh setelah tanggal "Sampai".';return}
 h.style.color='var(--mt)';
 h.textContent='Periode laporan: '+periodLabel(f,t);
}

/** Menerapkan preset periode ke kolom tanggal dialog. */
function setExpPreset(p){
 const r=expPresetRange(p);
 $('#exp_from').value=r[0];$('#exp_to').value=r[1];
 markExpChip(p);updExpHint();
}

/** Dipanggil saat tanggal diubah manual: lepas penanda preset dan perbarui keterangan. */
function expManual(){markExpChip('');updExpHint()}

/** Menutup dialog export (#expDlg). */
function closeExportDialog(){const d=$('#expDlg');if(d)d.remove()}

/** Tombol Esc menutup dialog export. */
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeExportDialog()});

/** Membuka dialog laporan Daftar Suku Cadang (rentang tanggal, preset, opsi sembunyikan tanpa mutasi, tombol PDF/Excel). */
function openExportDialog(){
 closeExportDialog();
 const n=filteredInventoryItems().length;
 const el=document.createElement('div');
 el.id='expDlg';el.className='modal-bg';
 el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','expTitle');
 el.innerHTML=`<div class="modal-card">
  <h3 id="expTitle">🖨️ Export Laporan Daftar Suku Cadang (PDF)</h3>
  <p class="mt" style="margin:0;font-size:12px">Pilih rentang tanggal untuk laporan mutasi: stok awal, jumlah masuk, jumlah keluar, dan sisa stok pada periode tersebut.</p>
  <div class="chip-row">
   <button class="btn s" data-p="month" onclick="setExpPreset('month')">Bulan ini</button>
   <button class="btn s" data-p="last" onclick="setExpPreset('last')">Bulan lalu</button>
   <button class="btn s" data-p="30" onclick="setExpPreset('30')">30 hari terakhir</button>
   <button class="btn s" data-p="all" onclick="setExpPreset('all')">Semua periode</button>
  </div>
  <div class="date-row">
   <div><label for="exp_from">Dari tanggal</label><input id="exp_from" type="date" onchange="expManual()" oninput="expManual()"></div>
   <div><label for="exp_to">Sampai tanggal</label><input id="exp_to" type="date" onchange="expManual()" oninput="expManual()"></div>
  </div>
  <div id="exp_hint" style="font-size:12px;margin-top:10px"></div>
  <label class="chk-wrap" style="margin:14px 0 0;font-weight:500;color:var(--tx)"><input type="checkbox" id="exp_hide"> Sembunyikan barang tanpa pergerakan pada periode ini</label>
  <p class="mt" style="font-size:12px;margin:10px 0 0">Laporan mengikuti filter yang aktif di tabel (${n} item).</p>
  <div class="modal-actions"><button class="btn" onclick="closeExportDialog()">Batal</button><button class="btn" onclick="runExcelExport()">📊 Export Excel (.xlsx)</button><button class="btn p" onclick="runExport()">🖨️ Buat PDF</button></div>
 </div>`;
 el.addEventListener('click',e=>{if(e.target===el)closeExportDialog()});
 document.body.appendChild(el);
 setExpPreset('month');
 $('#exp_from').focus();
}

/** Validasi lalu membuat laporan PDF (membuka jendela cetak). */
function runExport(){
 const f=$('#exp_from').value,t=$('#exp_to').value,hide=$('#exp_hide').checked;
 if(f&&t&&f>t){updExpHint();return}
 const w=window.open('','_blank');
 if(!w)return toast('Izinkan pop-up browser untuk membuat PDF');
 closeExportDialog();
 printInventoryReport(w,f,t,hide);
}

/** Baris laporan mutasi (stok awal, masuk, keluar, sisa) per barang pada periode. Dipakai ekspor Excel (.xlsx) dan cetak PDF. */
function mutasiRows(from,to,hideIdle){
 const inRange=x=>(!from||x.date>=from)&&(!to||x.date<=to);
 const isInitTx=x=>Boolean(x.isInit||/^Stok awal\b/i.test(String(x.note||'')));
 const sum=(arr,ty)=>arr.filter(x=>x.type===ty).reduce((s,x)=>s+(Number(x.qty)||0),0);
 let rows=filteredInventoryItems().map(i=>{
  const tx=S.tx.filter(x=>x.item===i.id);
  const after=to?tx.filter(x=>x.date>to):[];
  // Bila tanggal mulai (from) ditentukan dan barang baru didaftarkan pada periode [from, to],
  // stok awalnya terjadi di dalam periode sehingga masuk ke Jumlah Masuk (dan Stok Awal sebelum periode = 0).
  const masuk=r3(sum(tx.filter(x=>inRange(x)&&(Boolean(from)||!isInitTx(x))),'in'));
  const keluar=r3(sum(tx.filter(inRange),'out'));
  const ending=Math.max(0,r3((Number(i.stock)||0)-sum(after,'in')+sum(after,'out')));
  const opening=Math.max(0,r3(ending-masuk+keluar));
  return {i,opening,masuk,keluar,ending};
 });
 if(hideIdle)rows=rows.filter(r=>r.masuk>0||r.keluar>0);
 return rows;
}

/** Hitung IEEE 802.3 CRC-32 untuk paket ZIP (.xlsx). */
let _crcTbl=null;
function crc32(u8){
 if(!_crcTbl){
  _crcTbl=new Uint32Array(256);
  for(let n=0;n<256;n++){
   let c=n;
   for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);
   _crcTbl[n]=c>>>0;
  }
 }
 let crc=0xffffffff;
 for(let i=0;i<u8.length;i++)crc=_crcTbl[(crc^u8[i])&0xff]^(crc>>>8);
 return (crc^0xffffffff)>>>0;
}

/** Membungkus daftar {name, data} menjadi arsip ZIP standar (STORE, UTF-8) tanpa library eksternal. */
function zipStore(entries){
 const enc=new TextEncoder();
 const p=wibParts();
 const yr=Math.max(1980,Number(p.year)||2026);
 const mo=Number(p.month)||1,dy=Number(p.day)||1;
 const hr=(p.hour==='24'?0:Number(p.hour))||0,mn=Number(p.minute)||0,sc=Number(p.second)||0;
 const dosDate=((yr-1980)<<9)|(mo<<5)|dy;
 const dosTime=(hr<<11)|(mn<<5)|(sc>>1);
 const locals=[],centrals=[];
 let offset=0,cdSize=0;
 entries.forEach(e=>{
  const nb=enc.encode(e.name),db=e.data instanceof Uint8Array?e.data:enc.encode(String(e.data??''));
  const crc=crc32(db),sz=db.length;
  const lh=new Uint8Array(30+nb.length),lv=new DataView(lh.buffer);
  lv.setUint32(0,0x04034b50,true);
  lv.setUint16(4,20,true);
  lv.setUint16(6,0x0800,true);
  lv.setUint16(8,0,true);
  lv.setUint16(10,dosTime,true);
  lv.setUint16(12,dosDate,true);
  lv.setUint32(14,crc,true);
  lv.setUint32(18,sz,true);
  lv.setUint32(22,sz,true);
  lv.setUint16(26,nb.length,true);
  lv.setUint16(28,0,true);
  lh.set(nb,30);
  const ch=new Uint8Array(46+nb.length),cv=new DataView(ch.buffer);
  cv.setUint32(0,0x02014b50,true);
  cv.setUint16(4,20,true);
  cv.setUint16(6,20,true);
  cv.setUint16(8,0x0800,true);
  cv.setUint16(10,0,true);
  cv.setUint16(12,dosTime,true);
  cv.setUint16(14,dosDate,true);
  cv.setUint32(16,crc,true);
  cv.setUint32(20,sz,true);
  cv.setUint32(24,sz,true);
  cv.setUint16(28,nb.length,true);
  cv.setUint16(30,0,true);
  cv.setUint16(32,0,true);
  cv.setUint16(34,0,true);
  cv.setUint16(36,0,true);
  cv.setUint32(38,0,true);
  cv.setUint32(42,offset,true);
  ch.set(nb,46);
  locals.push(lh,db);
  centrals.push(ch);
  offset+=lh.length+db.length;
  cdSize+=ch.length;
 });
 const eocd=new Uint8Array(22),ev=new DataView(eocd.buffer);
 ev.setUint32(0,0x06054b50,true);
 ev.setUint16(4,0,true);
 ev.setUint16(6,0,true);
 ev.setUint16(8,entries.length,true);
 ev.setUint16(10,entries.length,true);
 ev.setUint32(12,cdSize,true);
 ev.setUint32(16,offset,true);
 ev.setUint16(20,0,true);
 const out=new Uint8Array(offset+cdSize+22);
 let pos=0;
 locals.forEach(p=>{out.set(p,pos);pos+=p.length});
 centrals.forEach(p=>{out.set(p,pos);pos+=p.length});
 out.set(eocd,pos);
 return out;
}

/** Konversi indeks kolom 0-based ke huruf kolom Excel (A, B, ..., Z, AA, ...). */
function xlsxColName(idx){
 let n=idx+1,s='';
 while(n>0){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26)}
 return s;
}

/** Membangun file Excel asli (.xlsx / Office Open XML) siap unduh dari array baris + metadata judul & lebar kolom. */
function buildXlsx(sheetName,rows,opts={}){
 const escXml=v=>String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
 const cleanSheet=(String(sheetName||'Sheet1').replace(/[\\/?*\[\]:]/g,' ').trim().slice(0,31))||'Sheet1';
 const colCount=Math.max(1,...rows.map(r=>r.length));
 const lastCol=xlsxColName(colCount-1);
 const titles=Array.isArray(opts.titles)?opts.titles:[];
 const headerRowIdx=titles.length+1;
 const totalRows=titles.length+rows.length;
 const widths=Array.isArray(opts.colWidths)?opts.colWidths:[];
 const colsXml=Array.from({length:colCount},(_,i)=>{
  const w=Number(widths[i])||14;
  return `<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`;
 }).join('');
 const cellText=(ref,val,s)=>`<c r="${ref}" t="inlineStr" s="${s}"><is><t xml:space="preserve">${escXml(val)}</t></is></c>`;
 const cellNum=(ref,val,s)=>`<c r="${ref}" s="${s}"><v>${Number(val)}</v></c>`;
 const sheetRows=[];
 titles.forEach((txt,ti)=>{
  const rNum=ti+1,st=ti===0?1:2,ht=ti===0?22:17;
  sheetRows.push(`<row r="${rNum}" ht="${ht}" customHeight="1">${cellText('A'+rNum,txt,st)}</row>`);
 });
 rows.forEach((row,ri)=>{
  const rNum=titles.length+ri+1,isHdr=ri===0;
  const cells=row.map((v,ci)=>{
   const ref=xlsxColName(ci)+rNum;
   if(isHdr)return cellText(ref,v,3);
   const isNumeric=!isHdr&&typeof v==='number'&&Number.isFinite(v);
   return isNumeric?cellNum(ref,v,5):cellText(ref,v,4);
  }).join('');
  sheetRows.push(`<row r="${rNum}"${isHdr?' ht="24" customHeight="1"':''}>${cells}</row>`);
 });
 const mergesXml=titles.length&&colCount>1?`<mergeCells count="${titles.length}">${titles.map((_,ti)=>`<mergeCell ref="A${ti+1}:${lastCol}${ti+1}"/>`).join('')}</mergeCells>`:'';
 const freezeXml=rows.length?`<sheetViews><sheetView workbookViewId="0"><pane ySplit="${headerRowIdx}" topLeftCell="A${headerRowIdx+1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`:'<sheetViews><sheetView workbookViewId="0"/></sheetViews>';

 const contentTypes='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
  +'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
  +'<Default Extension="xml" ContentType="application/xml"/>'
  +'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
  +'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
  +'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
  +'</Types>';

 const rootRels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
  +'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
  +'</Relationships>';

 const workbook='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
  +`<sheets><sheet name="${escXml(cleanSheet)}" sheetId="1" r:id="rId1"/></sheets>`
  +'</workbook>';

 const wbRels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
  +'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
  +'<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
  +'</Relationships>';

 const styles='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  +'<fonts count="4">'
  +'<font><sz val="10"/><name val="Arial"/></font>'
  +'<font><b/><sz val="13"/><name val="Arial"/></font>'
  +'<font><sz val="10"/><color rgb="FF555555"/><name val="Arial"/></font>'
  +'<font><b/><sz val="10"/><name val="Arial"/></font>'
  +'</fonts>'
  +'<fills count="3">'
  +'<fill><patternFill patternType="none"/></fill>'
  +'<fill><patternFill patternType="gray125"/></fill>'
  +'<fill><patternFill patternType="solid"><fgColor rgb="FFD9E2F3"/><bgColor indexed="64"/></patternFill></fill>'
  +'</fills>'
  +'<borders count="2">'
  +'<border><left/><right/><top/><bottom/><diagonal/></border>'
  +'<border><left style="thin"><color rgb="FFCBD3DF"/></left><right style="thin"><color rgb="FFCBD3DF"/></right><top style="thin"><color rgb="FFCBD3DF"/></top><bottom style="thin"><color rgb="FFCBD3DF"/></bottom><diagonal/></border>'
  +'</borders>'
  +'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  +'<cellXfs count="6">'
  +'<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
  +'<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>'
  +'<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>'
  +'<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
  +'<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>'
  +'<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'
  +'</cellXfs>'
  +'<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
  +'</styleSheet>';

 const worksheet='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  +'<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'
  +`<dimension ref="A1:${lastCol}${Math.max(1,totalRows)}"/>`
  +freezeXml
  +'<sheetFormatPr defaultRowHeight="18"/>'
  +`<cols>${colsXml}</cols>`
  +`<sheetData>${sheetRows.join('')}</sheetData>`
  +mergesXml
  +'<pageMargins left="0.5" right="0.5" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>'
  +'<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>'
  +'</worksheet>';

 return zipStore([
  {name:'[Content_Types].xml',data:contentTypes},
  {name:'_rels/.rels',data:rootRels},
  {name:'xl/workbook.xml',data:workbook},
  {name:'xl/_rels/workbook.xml.rels',data:wbRels},
  {name:'xl/styles.xml',data:styles},
  {name:'xl/worksheets/sheet1.xml',data:worksheet}
 ]);
}

function runExcelExport(){
 const f=$('#exp_from').value,t=$('#exp_to').value,hide=$('#exp_hide').checked;
 if(f&&t&&f>t){updExpHint();return}
 const rows=mutasiRows(f,t,hide);
 const fl=[F.cat&&'Kategori: '+F.cat,F.st&&'Status: '+F.st,F.q&&'Pencarian: '+F.q].filter(Boolean).join(' | ');
 const data=[
  ['Kode','Nama Suku Cadang','Lokasi','Stok Awal','Jumlah Masuk','Jumlah Keluar','Sisa Stok','Satuan'],
  ...rows.map(r=>[r.i.sku||'',r.i.name||'',r.i.loc||'',Number(r.opening)||0,Number(r.masuk)||0,Number(r.keluar)||0,Number(r.ending)||0,r.i.unit||''])
 ];
 const xlsx=buildXlsx('Laporan Mutasi',data,{
  titles:[
   'Laporan Mutasi & Daftar Suku Cadang',
   'Periode: '+periodLabel(f,t),
   'Dicetak: '+today()+' '+wibTime()+' WIB | Filter: '+(fl||'Tidak ada')+(hide?' | Barang tanpa pergerakan disembunyikan':'')
  ],
  colWidths:[14,36,12,13,14,14,13,11]
 });
 closeExportDialog();
 dl('laporan-mutasi-sparepart-'+today()+'.xlsx',xlsx,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

/**
 * Menulis laporan "Mutasi & Daftar Suku Cadang" ke jendela cetak: Stock Awal, Masuk, Keluar, Sisa Stock per barang pada periode.
 * Template HTML + CSS cetak ada di dalam fungsi; @page margin 0 menghilangkan header/footer browser.
 */
function printInventoryReport(w,from,to,hideIdle){
 let rows=mutasiRows(from,to,hideIdle);
 const fl=[];
 if(F.cat)fl.push('Kategori: '+F.cat);
 if(F.st)fl.push('Status: '+F.st);
 if(F.q)fl.push('Pencarian: "'+F.q+'"');
 const headers=['No','Kode','Nama Suku Cadang','Lokasi','Stock Awal','Jumlah Masuk','Jumlah Keluar','Sisa Stock','Satuan'];
 const body=rows.map((r,n)=>'<tr><td class="c">'+(n+1)+'</td><td>'+esc(r.i.sku)+'</td><td>'+esc(r.i.name)+'</td><td>'+esc(r.i.loc)+'</td><td class="num">'+num(r.opening)+'</td><td class="num">'+num(r.masuk)+'</td><td class="num">'+num(r.keluar)+'</td><td class="num"><b>'+num(r.ending)+'</b></td><td>'+esc(r.i.unit)+'</td></tr>').join('');
 const pdfTitle='Laporan-Mutasi-Sparepart-'+((from||to)?((from||'awal')+'_sd_'+(to||'sekarang')):today());
 w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${esc(pdfTitle)}</title><style>
 @page{size:A4 landscape;margin:0}*{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#202938;margin:0;padding:14mm}
 h1{font-size:19px;margin:0 0 5px}p{font-size:10px;color:#5d6878;margin:0 0 6px}p.per{font-size:13px;color:#202938;font-weight:700;margin:0 0 6px}p.note{margin-bottom:14px;font-style:italic}
 table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd3df;padding:8px 10px;text-align:left}th{background:#eef2f7;font-weight:700}td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}td.c,th.c{text-align:center;width:38px}
 thead{display:table-header-group}tr{page-break-inside:avoid}
 tbody tr:nth-child(even){background:#f8fafc}.empty{text-align:center;color:#667085;padding:18px}
 
</style></head><body><h1>Laporan Mutasi & Daftar Suku Cadang</h1>
 <p class="per">Periode: ${esc(periodLabel(from,to))}</p>
 <p>Dicetak: ${today()} ${wibTime()} WIB &nbsp;|&nbsp; Total: ${rows.length} item${fl.length?' &nbsp;|&nbsp; Filter: '+esc(fl.join(' · ')):''}${hideIdle?' &nbsp;|&nbsp; Barang tanpa pergerakan disembunyikan':''}</p>
 <p class="note">Stock Awal = sisa stok sebelum tanggal mulai periode. Sisa Stock = posisi stok pada akhir periode.</p>
 <table><thead><tr>${headers.map((h,n)=>'<th'+(n===0?' class="c"':(n>=4&&n<=7?' class="num"':''))+'>'+h+'</th>').join('')}</tr></thead><tbody>${body||'<tr><td class="empty" colspan="9">Tidak ada data yang cocok</td></tr>'}</tbody></table>
 <script>window.onload=()=>{window.focus();window.print()}<\/script></body></html>`);
 w.document.close();
}

/* --------------------------------------------------------------------------
   Export CSV & Import
   -------------------------------------------------------------------------- */

/** Mengunduh CSV. @param w "items" (barang) | "pics" (PIC) | selain itu = riwayat transaksi. */
function expCSV(w){
 let h,r;
 if(w==='items'){
  h=['sku','nama','kategori','lokasi','satuan','stok','minimum','supplier'];
  r=S.items.map(i=>[i.sku,i.name,i.cat,i.loc,i.unit,i.stock,i.min,i.sup]);
 }else if(w==='pics'){
  h=['nama','jabatan','status'];
  r=(S.pics||[]).map(p=>[p.name,p.title||'',p.active===false?'nonaktif':'aktif']);
 }else{
  h=['tanggal','waktu_wib','sku','barang','jenis','jumlah','satuan','pic','jabatan_pic','diinput_oleh','catatan'];
  r=S.tx.map(t=>[t.date,t.time||'',txSku(t)==='-'?'':txSku(t),txName(t),t.type==='in'?'masuk':'keluar',t.qty,txUnit(t),t.pic||'',t.picTitle||'',t.by||'',t.note]);
 }
 dl((w==='items'?'master-barang-':w==='pics'?'master-pic-':'riwayat-transaksi-')+today()+'.csv','\ufeff'+[h,...r].map(a=>a.map(csvc).join(';')).join('\r\n'),'text/csv');
}

/** Mem-parse teks CSV (mendukung pemisah ; atau , dan tanda kutip) menjadi array baris. */
function parseCSV(t){
 t=t.replace(/^\ufeff/,'');const l=t.split(/\r?\n/)[0],d=(l.match(/;/g)||[]).length>(l.match(/,/g)||[]).length?';':',';
 const rows=[];let r=[],c='',q=false;
 for(let k=0;k<t.length;k++){const ch=t[k];
  if(q){if(ch==='"'){if(t[k+1]==='"'){c+='"';k++}else q=false}else c+=ch}
  else if(ch==='"')q=true;else if(ch===d){r.push(c);c=''}
  else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[k+1]==='\n')k++;r.push(c);c='';if(r.some(x=>x!==''))rows.push(r);r=[]}
  else c+=ch}
 r.push(c);if(r.some(x=>x!==''))rows.push(r);return rows;
}

/**
 * Import dari file terpilih (#imp). Hanya user.
 * JSON: ganti seluruh data (konfirmasi dua klik), pulihkan PIC; cadangan lama tanpa PIC -> PIC dibentuk dari riwayat.
 * CSV barang: tambah/perbarui per SKU. CSV PIC: tambah/perbarui per nama (kolom status opsional).
 */
/** Memeriksa dan membersihkan cadangan JSON sebelum dipakai: hanya objek yang valid, id hanya huruf/angka/-/_, angka dipastikan angka. */
function cleanImport(o){
 if(!o||typeof o!=='object'||!Array.isArray(o.items)||!Array.isArray(o.tx))throw new Error('Struktur cadangan tidak valid');
 const sid=v=>String(v??'').replace(/[^A-Za-z0-9_-]/g,'');
 const objs=a=>(Array.isArray(a)?a:[]).filter(x=>x&&typeof x==='object');
 const toN=v=>{const n=Number(v);return isFinite(n)?n:0};
 const nonNegative=(v,label)=>{const n=toN(v);if(n<0)throw new Error(label+' tidak boleh negatif.');return n};
 const lines=(f,scope)=>objs(f.items).map((x,index)=>{
  const where=scope+' item ke-'+(index+1),row={...x,id:sid(x.id)||uid(),itemId:sid(x.itemId),qty:nonNegative(x.qty,'Jumlah pesanan pada '+where)};
  if(x.stockSnapshot!==undefined)row.stockSnapshot=nonNegative(x.stockSnapshot,'Stok snapshot pada '+where);
  if(x.recvQty!==undefined)row.recvQty=nonNegative(x.recvQty,'Jumlah diterima pada '+where);
  if(Array.isArray(x.parts)||x.parts&&typeof x.parts==='object'){
   const parts=Array.isArray(x.parts)?x.parts:Object.keys(x.parts).sort((a,b)=>a-b).map(k=>x.parts[k]).filter(Boolean);
   row.parts=parts.map((part,partIndex)=>{
    if(!part||typeof part!=='object')throw new Error('Data penerimaan pada '+where+' tidak valid.');
    return {...part,qty:nonNegative(part.qty,'Jumlah penerimaan ke-'+(partIndex+1)+' pada '+where)};
   });
  }
  return row;
 });
 const items=objs(o.items).map((i,index)=>({...i,id:sid(i.id)||uid(),sku:String(i.sku??''),name:String(i.name??''),stock:nonNegative(i.stock,'Stok barang ke-'+(index+1)),min:nonNegative(i.min,'Stok minimum barang ke-'+(index+1))}));
 const tx=objs(o.tx).filter(t=>t.type==='in'||t.type==='out').map((t,index)=>({...t,id:sid(t.id)||uid(),item:sid(t.item),qty:nonNegative(t.qty,'Jumlah transaksi ke-'+(index+1))}));
 const reqForms=objs(o.reqForms).map((f,index)=>({...f,id:sid(f.id)||uid(),items:lines(f,'Form Request ke-'+(index+1))}));
 const reqArchive=objs(o.reqArchive).map((f,index)=>({...f,id:sid(f.id)||uid(),items:lines(f,'Arsip Request ke-'+(index+1))}));
 const reqs=objs(o.reqs).map((r,index)=>({...r,id:sid(r.id)||uid(),itemId:sid(r.itemId),qty:nonNegative(r.qty,'Jumlah draft Request ke-'+(index+1)),...(r.stockSnapshot!==undefined?{stockSnapshot:nonNegative(r.stockSnapshot,'Stok snapshot draft Request ke-'+(index+1))}:{})}));
 const opnames=objs(o.opnames).map((x,index)=>({...x,id:sid(x.id)||uid(),itemId:sid(x.itemId),systemQty:nonNegative(x.systemQty,'Stok sistem opname ke-'+(index+1)),actualQty:nonNegative(x.actualQty,'Stok fisik opname ke-'+(index+1)),diff:toN(x.diff)}));
 const pics=objs(o.pics).filter(p=>p.name).map(p=>({...p,id:sid(p.id)||uid()}));
 const images=objs(o.images).filter(x=>sid(x.id)&&IMG_RE.test(String(x.data||''))).map(x=>({...x,id:sid(x.id),data:String(x.data)}));
 return {...o,items,tx,reqs,reqForms,reqArchive,opnames,pics,images,meta:o.meta&&typeof o.meta==='object'?o.meta:{}};
}

function doImport(){
 if(currentUser!=='user')return toast('Akses ditolak! Hanya User utama yang dapat melakukan import data.');
 const f=$('#imp').files[0];if(!f)return toast('Pilih file .csv atau .json terlebih dahulu');
 const isJ=/\.json$/i.test(f.name);
 if(isJ&&pend!=='imp'){pend='imp';toast('Import .json menggantikan SEMUA data. Klik Proses Import lagi untuk lanjut');setTimeout(()=>{pend=null},5000);return}
 pend=null;const rd=new FileReader();rd.onerror=()=>toast('Gagal membaca file');
 rd.onload=()=>{try{
  if(isJ){const o=cleanImport(JSON.parse(rd.result));dl('cadangan-sebelum-impor-'+today()+'.json',JSON.stringify(S,null,2),'application/json');S={items:o.items,tx:o.tx,reqs:Array.isArray(o.reqs)?o.reqs:[],reqForms:Array.isArray(o.reqForms)?o.reqForms:[],reqArchive:Array.isArray(o.reqArchive)?o.reqArchive:[],opnames:Array.isArray(o.opnames)?o.opnames:[],images:Array.isArray(o.images)?o.images:[],pics:Array.isArray(o.pics)?o.pics.filter(p=>p&&p.name).map(p=>({...p,id:p.id||uid(),name:String(p.name).trim(),title:p.title||'',active:p.active!==false})):[],meta:o.meta&&typeof o.meta==='object'?o.meta:{}};
   // Cadangan lama (sebelum ada Master PIC): bentuk daftar PIC dari riwayat barang keluar.
   if(!S.pics.length){const old=[...new Set(S.tx.filter(t=>t.type==='out'&&t.pic).map(t=>t.pic))];S.pics=old.map((name,i)=>({id:'PIC-'+(i+1),name,title:'Jabatan belum diisi',active:true,createdBy:'migrasi'}));}
   // Bersihkan antrean pemeriksaan & state UI sementara agar tidak mengacu pada id data sebelum impor.
   TXQ.in=[];TXQ.out=[];OPQ=[];
   openFormId=S.reqForms[0]?.id||null;openArchId=null;openOpnId=null;
   rcvPic='';rcvDraft={};editId=null;editPicId=null;pend=null;
   preItem='';preReqItem='';preReqQty='';
   closeChangePw();closeItemDlg();
   save();
   // Validasi ulang sesi bila yang melakukan impor adalah akun PIC (bukan akun bawaan).
   if(currentPicId){
    const pic=(S.pics||[]).find(x=>x.id===currentPicId&&x.username&&x.passHash&&x.active!==false);
    if(!pic){
     toast('Cadangan dipulihkan ('+S.items.length+' barang, '+S.pics.length+' PIC). Akun PIC sesi ini tidak ditemukan/nonaktif di data baru — silakan login kembali.');
     doLogout();
     return;
    }
    currentUser=picRole(pic);currentUsername=pic.username;
    const lbl='PIC: '+pic.name+(pic.title?' ('+pic.title+')':'')+' · '+roleLabel(currentUser);
    $('#currentUserBadge').innerHTML=`<span>👤 ${esc(lbl)}</span>`;
    authUi();try{window.mimsPresenceSync&&window.mimsPresenceSync()}catch(e){}
   }
   renderNav();
   toast('Cadangan dipulihkan: '+S.items.length+' barang, '+S.pics.length+' PIC');go(homeTab())}
  else{const rows=parseCSV(rd.result),h=(rows.shift()||[]).map(x=>x.trim().toLowerCase());
   const ix=k=>h.indexOf(k);
   if(ix('sku')<0&&ix('nama')>=0&&ix('jabatan')>=0){
    if(!Array.isArray(S.pics))S.pics=[];let pa=0,pu=0;
    rows.forEach(a=>{const g=k=>ix(k)<0?'':(a[ix(k)]||'').trim();const name=g('nama'),title=g('jabatan');if(!name)return;
     const st=g('status').toLowerCase(),active=!/^(nonaktif|non-aktif|tidak aktif|inactive|false|0)$/.test(st);
     const e=S.pics.find(p=>String(p.name).toLowerCase()===name.toLowerCase());
     if(e){e.title=title||e.title||'';if(ix('status')>=0)e.active=active;pu++}
     else{S.pics.push({id:uid(),name,title:title||'Jabatan belum diisi',active,createdBy:currentUser});pa++}});
    save();toast(pa+' PIC baru ditambahkan, '+pu+' PIC diperbarui');go('pic');return}
   if(ix('sku')<0||ix('nama')<0)throw 0;let add=0,upd=0;
   rows.forEach(a=>{const g=k=>ix(k)<0?'':(a[ix(k)]||'').trim();const sku=g('sku');if(!sku||!g('nama'))return;
    const skuKey=sku.toLowerCase();
    const e=S.items.find(i=>String(i.sku||'').trim().toLowerCase()===skuKey);
    const o={sku:e?(e.sku||sku):sku,name:g('nama'),cat:g('kategori')||'Umum',loc:g('lokasi'),unit:g('satuan')||'pcs',stock:r3(Math.max(0,idNum(g('stok')))),min:r3(Math.max(0,idNum(g('minimum')))),sup:g('supplier')};
    if(e){
     const diff=r3(o.stock-(Number(e.stock)||0));
     Object.assign(e,o);delete e.price;
     syncActiveItemSnapshots(e);
     if(diff!==0)S.tx.push({id:uid(),date:today(),time:wibTime(),item:e.id,sku:e.sku,name:e.name,unit:e.unit,type:diff>0?'in':'out',qty:r3(Math.abs(diff)),pic:actor(),by:currentUser,isAdj:true,note:'Update stok via Import CSV'});
     upd++;
    }else{
     const n={id:uid(),...o,createdAt:new Date().toISOString()};
     S.items.push(n);
     if(n.stock>0)S.tx.push({id:uid(),date:today(),time:wibTime(),item:n.id,sku:n.sku,name:n.name,unit:n.unit,type:'in',qty:n.stock,pic:actor(),by:currentUser,note:'Stok awal (Import CSV)',isInit:true});
     add++;
    }});
   save();toast(add+' barang baru ditambahkan, '+upd+' barang diperbarui');go('list')}
 }catch(e){
  if(e instanceof Error&&e.message){console.error('[MIMS] Import gagal:',e);toast('Import gagal: '+e.message)}
  else toast('Format file tidak sesuai! Gunakan Contoh File Import (.csv)');
 }};
 rd.readAsText(f);
}

/* ==========================================================================
   [20] FITUR: AUTO BACKUP JSON KE FOLDER PILIHAN
   --------------------------------------------------------------------------
   Tujuan   : Menyimpan cadangan JSON otomatis ke folder yang dipilih pengguna.
   Teknologi: File System Access API (showDirectoryPicker). Hanya Chrome / Edge.
   Menu     : kartu di halaman Export/Import (abCardHtml) + spanduk izin di Dashboard (abBannerHtml).
   Penyimpanan: pengaturan di localStorage (mims_autobackup_cfg); handle folder di IndexedDB
              (mims_autobackup_db). Nama file: mims-autobackup-YYYY-MM-DD.json (satu per hari,
              ditimpa bila backup lagi di hari yang sama). File lama dipangkas sesuai abCfg.keep.
   Jadwal   : abCfg.mode = "change" (1 menit setelah perubahan terakhir), "hourly", atau "daily".
              save() memanggil abSchedule(); abInit() jalan saat boot.
   Izin     : setelah browser dibuka ulang, izin folder harus diberikan lagi oleh pengguna
              (tombol "Aktifkan Auto Backup") karena aturan keamanan browser.
   Cara ubah: Format nama file -> abRun(). Pilihan jadwal/jumlah file -> abCardHtml() + abSetMode/abSetKeep.
   Catatan  : Variabel di bagian ini sengaja memakai var (aman terhadap urutan inisialisasi).
   ========================================================================== */

/** Nama kunci pengaturan, nama database IndexedDB, dan awalan nama file backup. */
var AB_KEY='mims_autobackup_cfg',AB_DB='mims_autobackup_db',AB_PREFIX='mims-autobackup-';

/** Pengaturan Auto Backup: enabled, mode (change|hourly|daily), keep (jumlah file), folderName, lastAt, lastDay, lastName, lastErr. */
var abCfg={enabled:false,mode:'change',keep:14,folderName:'',lastAt:'',lastDay:'',lastName:'',lastErr:''};

/** Status runtime: handle folder, timer jadwal, penanda sedang berjalan, penanda lewati jadwal, status izin ("granted" | "prompt" | "denied" | "unknown"). */
var abHandle=null,abTimer=null,abBusy=false,abSkip=false,abPerm='unknown';

/** Memuat pengaturan tersimpan ke abCfg. */
try{Object.assign(abCfg,JSON.parse(localStorage.getItem(AB_KEY)||'{}'))}catch(e){}

/** Apakah browser mendukung pemilihan folder. */
function abSupported(){return typeof window.showDirectoryPicker==='function'}

/** Menyimpan abCfg ke localStorage. */
function abSaveCfg(){try{localStorage.setItem(AB_KEY,JSON.stringify(abCfg))}catch(e){}}

/** Jeda minimum antar backup menurut mode (0 / 1 jam / 1 hari) dalam milidetik. */
function abIntervalMs(){return abCfg.mode==='daily'?86400000:abCfg.mode==='hourly'?3600000:0}

/** Membuka database IndexedDB tempat handle folder disimpan. */
function abDb(){return new Promise((res,rej)=>{const r=indexedDB.open(AB_DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('h');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}

/** Menyimpan handle folder ke IndexedDB. */
async function abPutHandle(h){const db=await abDb();return new Promise((res,rej)=>{const t=db.transaction('h','readwrite');t.objectStore('h').put(h,'dir');t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}

/** Membaca handle folder dari IndexedDB. */
async function abGetHandle(){const db=await abDb();return new Promise((res,rej)=>{const q=db.transaction('h','readonly').objectStore('h').get('dir');q.onsuccess=()=>res(q.result||null);q.onerror=()=>rej(q.error)})}

/** Menghapus handle folder dari IndexedDB. */
async function abDelHandle(){const db=await abDb();return new Promise((res,rej)=>{const t=db.transaction('h','readwrite');t.objectStore('h').delete('dir');t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}

/** Memeriksa izin tulis ke folder; bila ask=true meminta izin (harus dari klik pengguna). */
async function abCheckPerm(ask){
 if(!abHandle)return false;
 try{let p=await abHandle.queryPermission({mode:'readwrite'});if(p!=='granted'&&ask)p=await abHandle.requestPermission({mode:'readwrite'});abPerm=p;return p==='granted'}
 catch(e){abPerm='denied';return false}
}

/** Menggambar ulang Dashboard / halaman Export bila sedang tampil agar status terbaru terlihat. */
function abRefresh(){
 // Backup berjalan di latar belakang. Jangan panggil render() di sini:
 // render() mengganti seluruh #app dan dapat menghapus isian form/fokus/klik
 // yang sedang digunakan. Status backup akan diperbarui saat halaman dibuka ulang.
 return;
}

/** Menghapus file backup otomatis paling lama melebihi abCfg.keep. */
async function abPrune(){
 try{
  const names=[];
  for await(const [n,h] of abHandle.entries()){if(h.kind==='file'&&n.startsWith(AB_PREFIX)&&n.endsWith('.json'))names.push(n)}
  names.sort().reverse();
  for(const n of names.slice(Math.max(1,Number(abCfg.keep)||14))){try{await abHandle.removeEntry(n)}catch(e){}}
 }catch(e){}
}

/** Menjalankan backup: cek izin, catat S.meta.lastBackupAt, tulis file harian, pangkas file lama. @param manual true bila dari klik pengguna. */
async function abRun(manual){
 if(abBusy||!abSupported()||!abHandle)return false;
 abBusy=true;let ok=false;
 try{
  if(!(await abCheckPerm(manual))){abCfg.lastErr='Izin akses folder belum diberikan.';abSaveCfg();return false}
  S.meta=S.meta||{};S.meta.lastBackupAt=new Date().toISOString();
  abSkip=true;save();abSkip=false;
  const name=AB_PREFIX+today()+'.json';
  const fh=await abHandle.getFileHandle(name,{create:true});
  const w=await fh.createWritable();
  await w.write(JSON.stringify(S,null,2));await w.close();
  abCfg.lastAt=new Date().toISOString();abCfg.lastDay=today();abCfg.lastName=name;abCfg.lastErr='';abSaveCfg();
  await abPrune();ok=true;return true;
 }catch(e){abCfg.lastErr='Gagal menyimpan: '+(e&&e.message?e.message:e);abSaveCfg();return false}
 finally{abSkip=false;abBusy=false;abRefresh()}
}

/** Menjadwalkan backup berikutnya sesuai mode (dipanggil oleh save()). */
function abSchedule(){
 if(abSkip||!abCfg.enabled||!abHandle||abPerm!=='granted')return;
 const last=abCfg.lastAt?new Date(abCfg.lastAt).getTime():0;
 const delay=Math.max(60000,last+abIntervalMs()-Date.now());
 clearTimeout(abTimer);abTimer=setTimeout(()=>abRun(false),delay);
}

/** Saat boot: muat handle folder, cek izin, jalankan backup bila sudah waktunya. */
async function abInit(){
 if(!abSupported()||!abCfg.enabled)return;
 try{abHandle=await abGetHandle()}catch(e){abHandle=null}
 if(!abHandle){abCfg.lastErr='Folder backup tidak ditemukan. Pilih folder kembali.';abSaveCfg();return}
 if(await abCheckPerm(false)){
  const last=abCfg.lastAt?new Date(abCfg.lastAt).getTime():0;
  if(!last||Date.now()-last>=abIntervalMs())await abRun(false);
 }
 abRefresh();
}

/** Dialog pilih folder, simpan handle, aktifkan, dan jalankan backup pertama. */
async function abChoose(){
 if(!abSupported())return toast('Browser tidak mendukung pilih folder. Gunakan Google Chrome atau Microsoft Edge.');
 try{
  const h=await window.showDirectoryPicker({id:'mims-backup',mode:'readwrite',startIn:'documents'});
  abHandle=h;abPerm='granted';
  try{await abPutHandle(h)}catch(e){}
  abCfg.enabled=true;abCfg.folderName=h.name;abSaveCfg();
  const ok=await abRun(true);
  toast(ok?'Auto Backup aktif. Backup pertama tersimpan di folder "'+h.name+'"':'Folder dipilih, tetapi backup gagal. Coba pilih folder lain.');
  abRefresh();
 }catch(e){
  if(e&&e.name==='AbortError')return;
  toast('Folder tidak bisa dipakai: '+(e&&e.message?e.message:e)+' Coba buat subfolder baru, mis. Documents\\Backup MIMS.');
 }
}

/** Tombol "Backup Sekarang". */
async function abBackupNow(){
 if(!abHandle){try{abHandle=await abGetHandle()}catch(e){}}
 if(!abHandle)return abChoose();
 const ok=await abRun(true);
 toast(ok?'Backup tersimpan di folder "'+abCfg.folderName+'"':(abCfg.lastErr||'Backup gagal'));
 abRefresh();
}

/** Meminta izin folder kembali (tombol "Aktifkan Auto Backup") lalu backup. */
async function abReauth(){
 if(!abHandle){try{abHandle=await abGetHandle()}catch(e){}}
 if(!abHandle)return abChoose();
 if(await abCheckPerm(true)){abCfg.enabled=true;abSaveCfg();const ok=await abRun(true);toast(ok?'Auto Backup aktif kembali':(abCfg.lastErr||'Backup gagal'))}
 else toast('Izin akses folder ditolak.');
 abRefresh();
}

/** Mengaktifkan / menonaktifkan Auto Backup tanpa melepas folder. */
async function abToggle(){
 if(abCfg.enabled){abCfg.enabled=false;clearTimeout(abTimer);abSaveCfg();toast('Auto Backup dinonaktifkan');abRefresh();return}
 await abReauth();
}

/** Melepas folder dan menonaktifkan Auto Backup. */
async function abForget(){
 abCfg.enabled=false;abCfg.folderName='';abCfg.lastErr='';abHandle=null;abPerm='unknown';clearTimeout(abTimer);abSaveCfg();
 try{await abDelHandle()}catch(e){}
 toast('Folder backup dilepas');abRefresh();
}

/** Mengubah jadwal Auto Backup. */
function abSetMode(v){abCfg.mode=['change','hourly','daily'].includes(v)?v:'change';abSaveCfg();abSchedule();toast('Jadwal Auto Backup diperbarui')}

/** Mengubah jumlah file backup yang disimpan. */
function abSetKeep(v){abCfg.keep=Math.max(1,Number(v)||14);abSaveCfg();toast('Jumlah file backup yang disimpan diperbarui')}

/** Spanduk di Dashboard saat izin folder perlu diberikan ulang. */
function abBannerHtml(){
 if(!abSupported()||!abCfg.enabled||abPerm==='granted')return '';
 if(abPerm==='unknown'&&!abCfg.lastErr)return '';
 return `<div class="card" style="margin:12px 0;border:1px solid var(--wa);background:color-mix(in srgb,var(--wa) 8%,var(--sf))"><b style="color:var(--wa)">🗂️ Auto Backup menunggu izin</b><p class="mt" style="margin:6px 0 10px">Browser meminta izin akses ulang ke folder backup${abCfg.folderName?' <b>'+esc(abCfg.folderName)+'</b>':''} setiap kali dibuka. Klik tombol di bawah agar backup otomatis berjalan.</p><button class="btn p s" onclick="abReauth()">✅ Aktifkan Auto Backup</button></div>`;
}

/** Kartu pengaturan Auto Backup di halaman Export / Import. */
function abCardHtml(){
 const fmt=d=>d?new Date(d).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'})+' WIB':'Belum pernah';
 if(!abSupported())return `<div class="card" style="margin-top:14px"><h3>🗂️ Auto Backup JSON ke Folder</h3><p class="mt" style="margin:0">Fitur ini membutuhkan <b>Google Chrome</b> atau <b>Microsoft Edge</b> (versi terbaru). Browser yang sedang dipakai belum mendukung pemilihan folder penyimpanan.</p></div>`;
 const hasFolder=!!abCfg.folderName;
 const stat=!hasFolder?'<span class="b wa">Belum diatur</span>':!abCfg.enabled?'<span class="b er">Nonaktif</span>':abPerm==='granted'?'<span class="b ok">Aktif</span>':'<span class="b wa">Perlu izin</span>';
 const sel=(id,fn,val,opts)=>`<select id="${id}" onchange="${fn}(this.value)" style="width:auto;min-width:170px">${opts.map(([v,l])=>`<option value="${v}"${String(val)===String(v)?' selected':''}>${l}</option>`).join('')}</select>`;
 return `<div class="card" style="margin-top:14px">
  <h3>🗂️ Auto Backup JSON ke Folder</h3>
  <p class="mt" style="margin:0 0 12px">Cadangan lengkap (.json) disimpan otomatis ke folder yang Anda pilih, tanpa perlu klik Export manual. Satu file per hari (<code>${AB_PREFIX}TANGGAL.json</code>); backup di hari yang sama menimpa file hari itu.</p>
  <div style="display:grid;gap:8px;font-size:13px;margin-bottom:14px">
   <div>Status: ${stat}</div>
   <div>Folder: <b>${hasFolder?esc(abCfg.folderName):'-'}</b></div>
   <div>Backup terakhir: <b>${fmt(abCfg.lastAt)}</b>${abCfg.lastName?' · '+esc(abCfg.lastName):''}</div>
   ${abCfg.lastErr?`<div style="color:var(--er)">⚠️ ${esc(abCfg.lastErr)}</div>`:''}
  </div>
  <div style="display:flex;gap:10px 16px;flex-wrap:wrap;margin-bottom:14px">
   <label style="display:grid;gap:4px;font-size:12px;color:var(--mt)">Jadwal${sel('ab_mode','abSetMode',abCfg.mode,[['change','Setiap ada perubahan data'],['hourly','Maksimal 1x per jam'],['daily','Maksimal 1x per hari']])}</label>
   <label style="display:grid;gap:4px;font-size:12px;color:var(--mt)">Simpan file terakhir${sel('ab_keep','abSetKeep',abCfg.keep,[[7,'7 hari'],[14,'14 hari'],[30,'30 hari'],[90,'90 hari']])}</label>
  </div>
  <div style="display:flex;gap:8px;flex-wrap:wrap">
   <button class="btn p" onclick="abChoose()">📁 ${hasFolder?'Ganti Folder':'Pilih Folder Backup'}</button>
   ${hasFolder?`<button class="btn" onclick="abBackupNow()">💾 Backup Sekarang</button><button class="btn" onclick="abToggle()">${abCfg.enabled?'⏸️ Nonaktifkan':'▶️ Aktifkan'}</button><button class="btn d" onclick="abForget()">Lepas Folder</button>`:''}
  </div>
  <p class="mt" style="font-size:12px;margin:12px 0 0">Catatan: setelah browser ditutup lalu dibuka lagi, Chrome/Edge meminta izin akses folder ulang; tombol <b>Aktifkan Auto Backup</b> akan muncul di Dashboard. Pilih subfolder khusus (mis. <code>Documents\\Backup MIMS</code>); folder sistem seperti Desktop atau Downloads biasanya ditolak browser.</p>
 </div>`;
}

/* ==========================================================================
   [22] ANIMASI GRAFIK DASHBOARD
   --------------------------------------------------------------------------
   Tujuan   : Grafik batang (penerimaan vs pemakaian), batang horizontal (Stok per Kategori),
              dan donut (Kondisi Stok, Status Request) bergerak HANYA saat terlihat di layar.
   Cara kerja: MutationObserver mendeteksi grafik yang baru dirender -> prepare() menaruhnya
              di keadaan awal (nol) -> IntersectionObserver memanggil play() saat grafik terlihat.
   Catatan  : Tidak ada data yang diubah. Dimatikan otomatis bila sistem meminta
              pengurangan gerak (prefers-reduced-motion).
   Cara ubah: Durasi & kurva ada di play(). Matikan satu jenis: hapus selectornya di scan().
   ========================================================================== */
(function chartAnim(){
 if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const ease=t=>1-Math.pow(1-t,3);

 /** Menaruh grafik pada keadaan awal (nol) sebelum terlihat. */
 function prepare(el){
  if(el.classList.contains('chart-area')){
   el.querySelectorAll('.chart-bars span').forEach(s=>{
    s.dataset.h=s.style.height;
    s.style.transition='none';
    s.style.height='0%';
   });
  }else if(el.classList.contains('br')){
   const b=el.querySelector('i b');
   if(b){b.dataset.w=b.style.width;b.style.transition='none';b.style.width='0%'}
  }else if(el.classList.contains('status-donut-wrap')){
   el.querySelectorAll('circle.seg').forEach(c=>{
    c.dataset.len=parseFloat(String(c.getAttribute('stroke-dasharray')||'0').split(/\s+/)[0])||0;
    c.setAttribute('stroke-dasharray','0 100');
   });
  }
 }

 /** Menjalankan animasi grafik yang sudah terlihat. */
 function play(el){
  if(el.classList.contains('chart-area')){
   el.querySelectorAll('.chart-col').forEach((col,ci)=>{
    col.querySelectorAll('.chart-bars span').forEach((s,si)=>{
     s.style.transition=`height .9s cubic-bezier(.2,.8,.2,1) ${ci*45+si*90}ms`;
     s.style.height=s.dataset.h||'0%';
    });
   });
  }else if(el.classList.contains('br')){
   const b=el.querySelector('i b');
   if(b){b.style.transition='width 1s cubic-bezier(.2,.8,.2,1)';b.style.width=b.dataset.w||'0%'}
  }else if(el.classList.contains('status-donut-wrap')){
   el.querySelectorAll('circle.seg').forEach((c,i)=>{
    const target=parseFloat(c.dataset.len)||0;
    const start=performance.now()+i*150,dur=1000;
    const step=now=>{
     const t=Math.min(1,Math.max(0,(now-start)/dur));
     const v=target*ease(t);
     c.setAttribute('stroke-dasharray',`${v.toFixed(3)} ${(100-v).toFixed(3)}`);
     if(t<1)requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
   });
  }
 }

 const io=('IntersectionObserver' in window)?new IntersectionObserver(entries=>{
  entries.forEach(en=>{
   if(en.isIntersecting){io.unobserve(en.target);play(en.target)}
  });
 },{threshold:0.25}):null;

 /** Mencari grafik baru di #app yang belum disiapkan, lalu menyiapkannya. */
 function scan(){
  document.querySelectorAll('.chart-area:not([data-anim]),.br:not([data-anim]),.status-donut-wrap:not([data-anim])').forEach(el=>{
   el.dataset.anim='1';
   prepare(el);
   if(io)io.observe(el);else play(el);
  });
 }

 const app=document.getElementById('app');
 if(app)new MutationObserver(scan).observe(app,{childList:true,subtree:true});
 scan();
})();

/* ==========================================================================
   [21] INISIALISASI APLIKASI (urutan boot)
   --------------------------------------------------------------------------
   Tujuan   : Menjalankan aplikasi setelah semua definisi di atas siap. Harus PALING BAWAH.
   ========================================================================== */

/* Urutan boot (JANGAN diubah urutannya):
   1) tema -> 2) muat data (atau seed contoh) -> 3) siapkan Auto Backup ->
   4) cek sesi login tersimpan -> 5) jika sudah login langsung buka Dashboard. */
initTheme();
startFancyControls();
const loginBtn=document.getElementById('loginSubmit');
if(loginBtn)loginBtn.disabled=true;   // login baru aktif setelah data selesai dimuat
load().catch(e=>console.error('[MIMS] Gagal memuat data:',e)).then(()=>{
 if(loginBtn)loginBtn.disabled=false;
 qLoad();
 try{abInit()}catch(e){}
 checkSession();
 if(currentUser){renderNav();go(homeTab());}
 authUi();try{window.mimsPresenceSync&&window.mimsPresenceSync()}catch(e){}
 window.__mimsDataReady=true;   // data lokal siap -> mulai sinkronisasi Firebase ([22])
 try{window.mimsFbStart&&window.mimsFbStart()}catch(e){console.error('[MIMS] Firebase:',e)}
});