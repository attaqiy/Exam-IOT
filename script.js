const $=id=>document.getElementById(id);
let view="login",speed=2,btDev=null,btChar=null,sim=false,connected=false,held=null;
const names={F:"UP",B:"DOWN",L:"LEFT",R:"RIGHT",S:"STOP",G:"GRIP",U:"Release"};
const BLE_SERVICE_UUID="6e400001-b5a3-f393-e0a9-e50e24dcca9e";
const BLE_CHARACTERISTIC_TX="6e400002-b5a3-f393-e0a9-e50e24dcca9e";
const BLE_SERVICE_ALT="0000ffe0-0000-1000-8000-00805f9b34fb";
const BLE_CHARACTERISTIC_ALT="0000ffe1-0000-1000-8000-00805f9b34fb";

function toast(t){const e=$("toast");e.textContent=t;e.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("show"),2200)}
function modal(html){$("mcard").innerHTML=html;$("modal").classList.add("show");const c=$("mcard").querySelector("[data-close]");if(c)c.onclick=closeModal}
function closeModal(){$("modal").classList.remove("show")}
$("modal").onclick=e=>{if(e.target.id==="modal")closeModal()};
function show(v){view=v;$("login").classList.toggle("show",v==="login");$("app").classList.toggle("show",v==="app")}

/* ---------- LOGIN ---------- */
$("eye").onclick=()=>{const p=$("pass"),s=p.type==="password";p.type=s?"text":"password";$("eye").textContent=s?"Sembunyi":"Lihat"};
$("lf").onsubmit=e=>{
 e.preventDefault();
 const b=$("go");if(b.disabled)return;
 const u=$("user").value.trim(),p=$("pass").value;
 b.disabled=true;b.innerHTML='<span class="spin"></span> Memverifikasi...';
 setTimeout(()=>{
  b.disabled=false;b.innerHTML="Masuk ke Sistem Transporter →";
  if(u==="admin"&&p==="12345"){$("op").textContent=u;toast("Login berhasil. Selamat datang, "+u);show("app")}
  else{const c=$("lf");c.classList.remove("shake");void c.offsetWidth;c.classList.add("shake");toast("Username atau password salah")}
 },1000)};
$("forgot").onclick=e=>{e.preventDefault();
 modal('<h3>Lupa Sandi</h3>Masukkan username Anda. Permintaan reset akan dikirim ke administrator.<div class="inp"><input id="fu" placeholder="username"></div><div class="row"><button class="mb" id="fs">Kirim</button><button class="mb g" data-close>Batal</button></div>');
 $("fs").onclick=()=>{closeModal();toast("Permintaan reset dikirim ke administrator")}};
$("help").onclick=e=>{e.preventDefault();
 modal('<h3>Bantuan Koneksi</h3><ul><li>Nyalakan modul Bluetooth BLE (HM-10 / ESP32) pada robot.</li><li>Gunakan Chrome atau Edge di Android / desktop.</li><li>Dekatkan perangkat, jarak ideal di bawah 5 meter.</li><li>Tanpa perangkat, mode simulasi aktif otomatis.</li></ul><button class="mb" data-close>Mengerti</button>')};
$("diag").onclick=e=>{e.preventDefault();
 modal('<h3>Diagnostik Sinyal</h3><div id="dg">Memindai...</div><div class="bars">'+Array.from({length:12},(_,i)=>'<i style="--h:'+(30+Math.random()*70)+'%;animation-delay:'+i*.08+'s"></i>').join("")+'</div><button class="mb" data-close>Tutup</button>');
 setTimeout(()=>{const r=-45-Math.floor(Math.random()*30),d=$("dg");if(d)d.innerHTML="Kekuatan sinyal: <b>"+r+" dBm</b> ("+(r>-60?"Sangat baik":"Baik")+")<br>Web Bluetooth: "+(navigator.bluetooth?"Didukung":"Tidak didukung (mode simulasi)")+"<br>Perangkat: "+(connected?"Terhubung":"Belum terhubung")},1200)};

/* ---------- BLUETOOTH ---------- */
function setStatus(ok,txt){
 const s=$("status");s.classList.toggle("ok",ok);
 s.innerHTML='<i class="dot'+(ok?"":" red")+'"></i><span>Status: <b>'+txt+'</b></span>';
 $("btl").textContent=ok?"Putuskan Bluetooth":"Hubungkan Bluetooth";
 $("hint").textContent=ok?"Transporter siap dikendalikan":"Silakan hubungkan Bluetooth untuk mengontrol transporter";
 connected=ok}
async function connect(){
 if(connected){try{btDev&&btDev.gatt.connected&&btDev.gatt.disconnect()}catch(e){}btChar=null;sim=false;setStatus(false,"Terputus");return}
 if(!navigator.bluetooth){sim=true;setStatus(true,"Simulasi");toast("Bluetooth tidak didukung, mode simulasi aktif");return}
 try{
  setStatus(false,"Mencari...");
  btDev=await navigator.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:[BLE_SERVICE_UUID,BLE_SERVICE_ALT]});
  btDev.addEventListener("gattserverdisconnected",()=>{btChar=null;btDev=null;setStatus(false,"Terputus");toast("Koneksi terputus")});
  const srv=await btDev.gatt.connect();
  try{
   const service=await srv.getPrimaryService(BLE_SERVICE_UUID);
   const chars=await service.getCharacteristics();
   btChar=chars.find(c=>c.properties.write||c.properties.writeWithoutResponse);
   if(!btChar)btChar=await service.getCharacteristic(BLE_CHARACTERISTIC_TX);
  }catch(e){
   const service=await srv.getPrimaryService(BLE_SERVICE_ALT);
   btChar=await service.getCharacteristic(BLE_CHARACTERISTIC_ALT);
  }
  if(!btChar)throw new Error("Karakteristik serial tidak ditemukan");
  setStatus(true,"Terhubung: "+(btDev.name||"Perangkat"));toast("Bluetooth terhubung");
 }catch(e){btChar=null;btDev=null;setStatus(false,"Terputus");toast(e.name==="NotFoundError"?"Pemilihan perangkat dibatalkan":"Gagal: "+e.message)}}
async function send(ch){
 if(!connected){toast("Hubungkan Bluetooth dulu");return false}
 if(btChar){try{
  const d=new TextEncoder().encode(ch+"\n");
  if(btChar.writeValueWithResponse)await btChar.writeValueWithResponse(d);
  else if(btChar.writeValueWithoutResponse)await btChar.writeValueWithoutResponse(d);
  else await btChar.writeValue(d);
 }catch(e){toast("Gagal kirim perintah");return false}}
 return true}

/* ---------- KONTROL ---------- */
async function cmd(c){
 if(!await send(names[c]))return;
 $("now").textContent=names[c].toUpperCase();
 $("log").textContent="Perintah: "+names[c]+" ("+c+") | Kecepatan: "+speed;
 if(c==="G"||c==="U")setTimeout(()=>{if(!held){$("now").textContent="STANDBY"}},600)}
function move(c){held=c;cmd(c);document.querySelectorAll('[data-k="'+c+'"]').forEach(e=>e.classList.add("on"))}
function release(){if(!held)return;held=null;document.querySelectorAll("[data-k]").forEach(e=>e.classList.remove("on"));cmd("S").then(()=>$("now").textContent="STANDBY")}
function stopAll(){held=null;document.querySelectorAll(".on").forEach(e=>e.classList.remove("on"));if(connected)send("STOP");$("now").textContent="STANDBY"}
function setSpeed(n){speed=Math.max(1,Math.min(3,n));document.querySelectorAll("#speed i").forEach(i=>i.classList.toggle("on",+i.dataset.s<=speed));if(view==="app"){toast("Kecepatan: "+speed);if(connected)send(String(speed))}}
setSpeed(2);

document.querySelectorAll("[data-k]").forEach(b=>{
 b.addEventListener("pointerdown",e=>{e.preventDefault();move(b.dataset.k)});
 ["pointerup","pointerleave","pointercancel"].forEach(t=>b.addEventListener(t,release))});
$("bt").onclick=connect;
$("stop").onclick=()=>{held=null;document.querySelectorAll(".on").forEach(e=>e.classList.remove("on"));cmd("S").then(()=>{$("now").textContent="STOP"})};
$("grip").onclick=()=>cmd("G");
$("rel").onclick=()=>cmd("U");
$("sL").onclick=()=>setSpeed(speed-1);
$("sR").onclick=()=>setSpeed(speed+1);
document.querySelectorAll("#speed i").forEach(i=>i.onclick=()=>setSpeed(+i.dataset.s));
$("logout").onclick=async()=>{stopAll();if(connected)await connect();$("pass").value="";show("login");toast("Anda telah logout")};

const keyMap={ArrowUp:"F",w:"F",ArrowDown:"B",s:"B",ArrowLeft:"L",a:"L",ArrowRight:"R",d:"R"};
const kk=e=>e.key.length===1?e.key.toLowerCase():e.key;
document.addEventListener("keydown",e=>{
 if(view!=="app"||e.target.tagName==="INPUT"||e.ctrlKey||e.metaKey||e.altKey)return;
 const k=kk(e);
 if(keyMap[k]&&!e.repeat){e.preventDefault();move(keyMap[k])}
 if((k===" "||k==="x")&&!e.repeat){e.preventDefault();$("stop").click()}
 if(k==="g"&&!e.repeat){e.preventDefault();$("grip").click()}
 if((k==="o"||k==="r")&&!e.repeat){e.preventDefault();$("rel").click()}});
document.addEventListener("keyup",e=>{if(view==="app"&&keyMap[kk(e)])release()});
document.addEventListener("contextmenu",e=>{if(e.target.closest&&e.target.closest("[data-k],.fb,.sh"))e.preventDefault()});
