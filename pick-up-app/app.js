/***********************
 * Minimal DOM helpers
 ***********************/
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/***********************
 * Global App State
 ***********************/
const AppState = {
  user: null,       // { email, role }
  tab: "status",    // staff tabs: status | scan | manage
  students: [],     // array of student records
  users: []         // auth users
};

const STORAGE_KEYS = {
  users: "pickup_users",
  students: "pickup_students"
};

/***********************
 * Local Storage API
 ***********************/
function seedUsersIfEmpty(existing) {
  let data = existing;
  if (!data || !Array.isArray(data) || data.length === 0) {
    data = [
      { email: "parent@example.com", password: "parent", role: "parent" },
      { email: "staff@example.com",  password: "staff",  role: "staff"  }
    ];
  } else {
    // ensure demo users exist (non-destructive)
    const haveParent = data.some(u => u.email.toLowerCase() === "parent@example.com");
    const haveStaff  = data.some(u => u.email.toLowerCase() === "staff@example.com");
    if (!haveParent) data.push({ email: "parent@example.com", password: "parent", role: "parent" });
    if (!haveStaff)  data.push({ email: "staff@example.com",  password: "staff",  role: "staff"  });
  }
  return data;
}

function loadUsers() {
  const raw = localStorage.getItem(STORAGE_KEYS.users);
  let data = raw ? JSON.parse(raw) : null;
  data = seedUsersIfEmpty(data);
  localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(data));
  return data;
}
function saveUsers(next){ localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(next)); }

function loadStudents(){
  const raw = localStorage.getItem(STORAGE_KEYS.students);
  return raw ? JSON.parse(raw) : [];
}
function saveStudents(next){
  AppState.students = next;
  localStorage.setItem(STORAGE_KEYS.students, JSON.stringify(next));
}

function resetDemoData() {
  const users = seedUsersIfEmpty([]);
  const students = []; // clean slate
  localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
  localStorage.setItem(STORAGE_KEYS.students, JSON.stringify(students));
  AppState.users = users;
  AppState.students = students;
}

/***********************
 * Auth (improved)
 ***********************/
// IMPORTANT CHANGE: if email/password match a user, we sign in with that user’s actual role,
// even if the UI chip picked the wrong role. This removes the “This is a staff account” trap.
async function signIn(email, password /* roleGuess not used to block */){
  const found = AppState.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!found || found.password !== password) throw new Error("Invalid credentials");
  AppState.user = { email: found.email, role: found.role };
}
function signOut(){ AppState.user = null; }
async function createAccount(email, password, role){
  if (!email || !password) throw new Error("Email and password are required");
  if (AppState.users.some(u => u.email.toLowerCase() === email.toLowerCase()))
    throw new Error("Account already exists");
  const next = [...AppState.users, { email, password, role }];
  AppState.users = next; saveUsers(next);
}
async function changePassword(email, oldPw, newPw){
  const idx = AppState.users.findIndex(u => u.email.toLowerCase() === email.toLowerCase());
  if (idx < 0) throw new Error("Account not found");
  if (AppState.users[idx].password !== oldPw) throw new Error("Old password incorrect");
  const next = [...AppState.users]; next[idx] = { ...next[idx], password: newPw };
  AppState.users = next; saveUsers(next);
}
async function resetPassword(email){
  const idx = AppState.users.findIndex(u => u.email.toLowerCase() === email.toLowerCase());
  if (idx < 0) throw new Error("Account not found");
  const temp = Math.random().toString(36).slice(2, 8);
  const next = [...AppState.users]; next[idx] = { ...next[idx], password: temp };
  AppState.users = next; saveUsers(next);
  return temp;
}

/***********************
 * Small UI helpers
 ***********************/
function wrapNarrow(child, maxWidth = 520) {
  const outer = document.createElement("div");
  outer.style.width = "100%";
  outer.style.display = "grid";
  outer.style.placeItems = "center";
  const inner = document.createElement("div");
  inner.style.width = "100%";
  inner.style.maxWidth = maxWidth + "px";
  inner.appendChild(child);
  outer.appendChild(inner);
  return outer;
}
function wrapWide(child, maxWidth = 880) {
  return wrapNarrow(child, maxWidth);
}

function showModal(title, node){
  const modal = $("#modal");
  if (!modal) return alert(title);
  $("#modalTitle").textContent = title;
  const content = $("#modalContent");
  content.innerHTML = "";
  if (node) content.appendChild(node);
  modal.classList.remove("hidden");
}
function closeModal(){ const m = $("#modal"); if (m) m.classList.add("hidden"); }

function toast(msg){
  const n = document.createElement("div");
  n.style.position="fixed"; n.style.bottom="16px"; n.style.left="50%"; n.style.transform="translateX(-50%)";
  n.style.background="#0f2533"; n.style.color="#e7eef7"; n.style.padding="10px 14px"; n.style.borderRadius="12px";
  n.style.border="1px solid #2a4c60"; n.style.zIndex="9999"; n.textContent = msg;
  document.body.appendChild(n);
  setTimeout(()=>n.remove(), 1600);
}

/***********************
 * Root Renderer
 ***********************/
function render(){
  // header tabs for staff
  const topNav = $("#topNav");
  if (AppState.user?.role === "staff") {
    if (topNav) {
      topNav.hidden = false;
      $$(".nav-link").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.tab === AppState.tab);
      });
    }
  } else if (topNav) {
    topNav.hidden = true;
  }

  const root = $("#app");
  if (!root) return;
  root.innerHTML = "";

  if (!AppState.user) { root.appendChild(wrapNarrow(LoginScreen(), 420)); return; }
  if (AppState.user.role === "parent") { root.appendChild(wrapNarrow(ParentScreen(), 520)); return; }

  // staff
  const holder = document.createElement("div");
  const info = document.createElement("div");
  info.style.color = "#cfe6f8";
  info.style.margin = "8px 0 12px";
  info.textContent = "Staff: use the header tabs to switch screens.";
  holder.appendChild(info);

  if (AppState.tab === "status") holder.appendChild(StatusScreen());
  if (AppState.tab === "scan")   holder.appendChild(ScanScreen());
  if (AppState.tab === "manage") holder.appendChild(ManageScreen());

  root.appendChild(wrapWide(holder, 880));
}

/***********************
 * Screens
 ***********************/

/*** Login ***/
function LoginScreen(){
  const wrap = document.createElement("div");

  const hero = document.createElement("div");
  hero.style.textAlign = "center";
  hero.style.color = "#e7eef7";
  hero.innerHTML = `<h2 style="margin:8px 0 0">pickup</h2><div>sign in</div>`;
  wrap.appendChild(hero);

  // role + inputs
  let role = "parent";
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <div class="row mt-6 role-row">
      <button class="chip active" data-role="parent">Parent</button>
      <button class="chip" data-role="staff">Staff</button>
    </div>
    <div class="mt-8">
      <input id="loginEmail" class="input" type="email" placeholder="email..." autocomplete="username" />
      <div class="mt-6"></div>
      <input id="loginPw" class="input" type="password" placeholder="password..." autocomplete="current-password" />
    </div>
    <div class="row mt-12">
      <button id="loginBtn" class="btn">continue</button>
      <button id="forgotBtn" class="btn link">forgot password?</button>
    </div>
    <div class="row mt-12">
      <button id="resetBtn" class="btn ghost">Reset demo data</button>
    </div>
  `;
  wrap.appendChild(card);

  // Collapsible: Create account
  const cre = document.createElement("div");
  cre.className = "section";
  cre.innerHTML = `
    <button class="collapsible-header" id="creHead">
      <span>Create account</span><span>▼</span>
    </button>
    <div id="crePanel" class="collapsible-panel" hidden>
      <input id="creEmail" class="input" type="email" placeholder="new email..." />
      <div class="mt-6"></div>
      <input id="crePw" class="input" type="password" placeholder="new password..." />
      <div class="mt-8"></div>
      <button id="creBtn" class="btn ghost">create</button>
    </div>
  `;
  wrap.appendChild(cre);

  // Collapsible: Change password
  const chg = document.createElement("div");
  chg.className = "section";
  chg.innerHTML = `
    <button class="collapsible-header" id="chgHead">
      <span>Change password</span><span>▼</span>
    </button>
    <div id="chgPanel" class="collapsible-panel" hidden>
      <input id="cpEmail" class="input" type="email" placeholder="email..." />
      <div class="mt-6"></div>
      <input id="cpOld" class="input" type="password" placeholder="old password..." />
      <div class="mt-6"></div>
      <input id="cpNew" class="input" type="password" placeholder="new password..." />
      <div class="mt-8"></div>
      <button id="cpBtn" class="btn ghost">update</button>
    </div>
  `;
  wrap.appendChild(chg);

  // Demo hint
  const demo = document.createElement("div");
  demo.style.color = "#cfe6f8";
  demo.style.textAlign = "center";
  demo.style.marginTop = "12px";
  demo.innerHTML = `
    <div>Demo accounts:</div>
    <div>Parent: parent@example.com / parent</div>
    <div>Staff: staff@example.com / staff</div>
  `;
  wrap.appendChild(demo);

  // role buttons
  $$(".chip", card).forEach(btn=>{
    btn.addEventListener("click", ()=>{
      role = btn.dataset.role;
      $$(".chip", card).forEach(b=>b.classList.toggle("active", b===btn));
    });
  });

  // actions
  $("#loginBtn", card).addEventListener("click", async ()=>{
    const email = $("#loginEmail", card).value.trim();
    const pw = $("#loginPw", card).value;
    try {
      await signIn(email, pw, role); // role guess ignored if creds match
      render();
    } catch(e){
      alert(`Sign in failed: ${e.message}`);
    }
  });

  $("#forgotBtn", card).addEventListener("click", async ()=>{
    const email = $("#loginEmail", card).value.trim();
    if (!email) { alert("Enter your email in the sign-in box first."); return; }
    try{
      const temp = await resetPassword(email);
      alert(`Temporary password set. Use this to sign in: ${temp}`);
    }catch(e){ alert(`Forgot password: ${e.message}`); }
  });

  $("#resetBtn", card).addEventListener("click", ()=>{
    if (confirm("Reset demo data? This clears all students and restores demo accounts.")) {
      resetDemoData();
      render();
    }
  });

  // collapsibles
  $("#creHead", cre).addEventListener("click", ()=>{
    const p = $("#crePanel", cre); p.hidden = !p.hidden;
  });
  $("#chgHead", chg).addEventListener("click", ()=>{
    const p = $("#chgPanel", chg); p.hidden = !p.hidden;
  });

  $("#creBtn", cre).addEventListener("click", async ()=>{
    const email = $("#creEmail", cre).value.trim();
    const pw = $("#crePw", cre).value;
    try{ await createAccount(email, pw, role); alert("Created. You can sign in now."); $("#creEmail",cre).value=""; $("#crePw",cre).value=""; }
    catch(e){ alert(`Create account: ${e.message}`); }
  });

  $("#cpBtn", chg).addEventListener("click", async ()=>{
    const email = $("#cpEmail", chg).value.trim();
    const oldPw = $("#cpOld", chg).value;
    const newPw = $("#cpNew", chg).value;
    try{ await changePassword(email, oldPw, newPw); alert("Password updated."); $("#cpEmail",chg).value=""; $("#cpOld",chg).value=""; $("#cpNew",chg).value=""; }
    catch(e){ alert(`Change password: ${e.message}`); }
  });

  return wrap;
}

/*** Parent ***/
function ParentScreen(){
  const me = AppState.user.email.toLowerCase();
  const mine = AppState.students.filter(s => s.parentEmail.toLowerCase() === me);

  const wrap = document.createElement("div");

  const hi = document.createElement("div");
  hi.className = "card";
  hi.innerHTML = `<div class="meta" style="color:#0f2533">Welcome, ${AppState.user.email}</div>`;
  wrap.appendChild(hi);

  if (mine.length === 0) {
    const empty = document.createElement("div");
    empty.className = "card";
    empty.innerHTML = `<div class="meta">No students linked.</div>`;
    wrap.appendChild(empty);
  }

  mine.forEach(item=>{
    const c = document.createElement("div");
    c.className = "card";
    c.innerHTML = `
      <div class="title">${item.name}</div>
      <div class="meta">ID: ${item.studentId} • Class: ${item.className}</div>
      <div class="meta mt-6">pickup method</div>
      <div class="row mt-6"></div>
    `;
    const row = $(".row", c);
    ["car","walk","bike","bus"].forEach(m=>{
      const chip = document.createElement("button");
      chip.className = "chip" + (item.method===m ? " active":"");
      chip.textContent = m;
      chip.addEventListener("click", ()=>{
        updateMethod(item.id, m);
        $$(".chip", row).forEach(b=>b.classList.remove("active"));
        chip.classList.add("active");
      });
      row.appendChild(chip);
    });
    wrap.appendChild(c);
  });

  const footer = document.createElement("div");
  footer.className = "row";
  footer.style.padding = "16px 0";
  const showQR = document.createElement("button");
  showQR.className = "btn";
  showQR.textContent = "show QR";
  showQR.addEventListener("click", ()=>openQRModal(mine));
  const signout = document.createElement("button");
  signout.className = "btn ghost";
  signout.textContent = "sign out";
  signout.addEventListener("click", ()=>{ signOut(); render(); });
  footer.append(showQR, signout);
  wrap.appendChild(footer);

  return wrap;
}

async function updateMethod(id, method){
  const idx = AppState.students.findIndex(s=>s.id===id);
  if (idx >= 0) {
    const next = [...AppState.students];
    next[idx] = { ...next[idx], method, updated:new Date().toISOString() };
    saveStudents(next);
    toast("Updated");
  }
}

// Parent QR modal
function openQRModal(mine){
  const payload = JSON.stringify({
    type:"pickup",
    email: AppState.user.email,
    students: mine.map(s=>({ id:s.id, studentId:s.studentId, className:s.className, name:s.name, method:s.method })),
    ts: new Date().toISOString(),
    ver: 4
  });
  const box = document.createElement("div");
  box.className = "qr-wrap";
  const container = document.createElement("div");
  container.id = "qrBox";
  box.appendChild(container);
  const hint = document.createElement("div");
  hint.className = "meta mt-12";
  hint.textContent = "Show this to staff to scan.";
  box.appendChild(hint);
  showModal("QR Code is Ready To Scan", box);
  if (typeof QRCode === "function") {
    new QRCode(container, { text: payload, width: 240, height: 240 });
  } else {
    container.textContent = "(QRCode library not loaded)";
  }
}

/*** Staff: Status ***/
function StatusScreen(){
  const holder = document.createElement("div");
  AppState.students.forEach(item=>{
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div class="row-between">
        <div>
          <div class="title">${item.name}</div>
          <div class="meta">ID: ${item.studentId} • Class: ${item.className}</div>
          <div class="meta">Parent: ${item.parentEmail}</div>
        </div>
        <div style="text-align:right">
          <div class="badge">method: ${item.method}</div>
          <div class="badge" style="margin-top:6px">status: ${item.status}</div>
        </div>
      </div>
      <div class="row mt-8"></div>
    `;
    const row = $(".row", card);
    ["car","walk","bike","bus"].forEach(m=>{
      const chip = document.createElement("button");
      chip.className = "chip" + (item.method===m ? " active": "");
      chip.textContent = m;
      chip.addEventListener("click", async ()=>{
        await setMethod(item.id, m);
        render();
      });
      row.appendChild(chip);
    });
    const mark = document.createElement("button");
    mark.className = "btn";
    mark.style.marginLeft = "auto";
    mark.textContent = "mark picked";
    mark.addEventListener("click", async ()=>{
      await markPicked(item.id);
      render();
    });
    row.appendChild(mark);
    holder.appendChild(card);
  });
  return holder;
}
async function setMethod(id, method){
  const next = AppState.students.map(s => s.id===id ? ({ ...s, method, updated:new Date().toISOString() }) : s);
  saveStudents(next);
}
async function markPicked(id){
  const next = AppState.students.map(s => s.id===id ? ({ ...s, status:"picked", updated:new Date().toISOString() }) : s);
  saveStudents(next);
}

/*** Staff: Manage ***/
function ManageScreen(){
  const holder = document.createElement("div");

  const addCard = document.createElement("div");
  addCard.className = "card";
  addCard.innerHTML = `
    <div class="title">Add student</div>
    <div class="mt-6"><input id="stId" class="input" placeholder="student ID" /></div>
    <div class="mt-6"><input id="className" class="input" placeholder="class name" /></div>
    <div class="mt-6"><input id="stName" class="input" placeholder="student name" /></div>
    <div class="mt-6"><input id="pEmail" class="input" placeholder="parent email" /></div>
    <div class="row mt-8" id="mRow"></div>
    <div class="mt-8">
      <button id="addBtn" class="btn outline">add</button>
    </div>
  `;
  let method = "car";
  const mRow = $("#mRow", addCard);
  ["car","walk","bike","bus"].forEach(m=>{
    const chip = document.createElement("button");
    chip.className = "chip" + (m===method ? " active":"");
    chip.textContent = m;
    chip.addEventListener("click", ()=>{
      method = m;
      $$(".chip", mRow).forEach(b=>b.classList.remove("active"));
      chip.classList.add("active");
    });
    mRow.appendChild(chip);
  });

  $("#addBtn", addCard).addEventListener("click", ()=>{
    const studentId = $("#stId", addCard).value.trim();
    const className  = $("#className", addCard).value.trim();
    const name       = $("#stName", addCard).value.trim();
    const email      = $("#pEmail", addCard).value.trim();
    if(!studentId || !className || !name || !email){ toast("Fill all fields"); return; }
    const s = { id: crypto.randomUUID ? crypto.randomUUID() : String(Math.random()),
      studentId, className, name, parentEmail:email, method, status:"waiting", updated:new Date().toISOString() };
    const next = [s, ...AppState.students];
    saveStudents(next);
    $("#stId", addCard).value=""; $("#className", addCard).value=""; $("#stName", addCard).value=""; $("#pEmail", addCard).value="";
    method="car"; $$(".chip", mRow).forEach((b,i)=>b.classList.toggle("active", i===0));
    render();
  });

  holder.appendChild(addCard);

  // list
  AppState.students.forEach(item=>{
    const c = document.createElement("div");
    c.className = "card";
    c.innerHTML = `
      <div class="title">${item.name}</div>
      <div class="meta">ID: ${item.studentId} • Class: ${item.className}</div>
      <div class="meta">${item.parentEmail}</div>
      <div class="mt-8">
        <button class="btn ghost" data-id="${item.id}">delete</button>
      </div>
    `;
    $("button", c).addEventListener("click", ()=>{
      const next = AppState.students.filter(s=>s.id!==item.id);
      saveStudents(next); render();
    });
    c.style.maxWidth = "100%";
    holder.appendChild(c);
  });

  return holder;
}

/*** Staff: Scan ***/
let videoStream = null;
let _scanning = false;

function ScanScreen(){
  const holder = document.createElement("div");

  const frame = document.createElement("div");
  frame.className = "scanner";
  frame.style.maxWidth = "880px";
  frame.style.margin = "0 auto";
  frame.innerHTML = `
    <video id="video" playsinline></video>
    <canvas id="canvas" style="display:none"></canvas>
    <div id="stub" class="scanner-stub">Scanner stopped</div>
  `;
  holder.appendChild(frame);

  const row = document.createElement("div");
  row.className = "row mt-12";
  row.style.justifyContent = "center";
  const startBtn = document.createElement("button");
  startBtn.className = "btn";
  startBtn.textContent = "start camera";
  const stopBtn = document.createElement("button");
  stopBtn.className = "btn ghost";
  stopBtn.textContent = "stop";
  row.append(startBtn, stopBtn);
  holder.appendChild(row);

  startBtn.addEventListener("click", startCamera);
  stopBtn.addEventListener("click", stopCamera);

  return holder;
}

async function startCamera(){
  try{
    const video = $("#video");
    const stub  = $("#stub");
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera not supported in this browser.");
    videoStream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:"environment" } });
    video.srcObject = videoStream;
    await video.play();
    stub.style.display = "none";
    _scanning = true;
    scanLoop();
  }catch(e){
    alert(`Camera error: ${e.message}`);
  }
}
function stopCamera(){
  const video = $("#video");
  const stub  = $("#stub");
  _scanning = false;
  if (videoStream) {
    videoStream.getTracks().forEach(t=>t.stop());
    videoStream = null;
  }
  if (video) { video.pause(); video.srcObject = null; }
  if (stub) stub.style.display = "grid";
}

function scanLoop(){
  const video = $("#video");
  const canvas = $("#canvas");
  if (!video || !canvas) return;
  const ctx = canvas.getContext("2d");

  (function loop(){
    if (!_scanning || !videoStream) return;
    const w = video.videoWidth || 640;
    const h = video.videoHeight || 480;
    canvas.width = w; canvas.height = h;
    ctx.drawImage(video, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);

    const code = (typeof jsQR === "function") ? jsQR(img.data, img.width, img.height) : null;
    if (code && code.data) {
      handleQR(code.data);
      _scanning = false;
      stopCamera();
      return;
    }
    requestAnimationFrame(loop);
  })();
}

function handleQR(data){
  try{
    const obj = JSON.parse(data);
    if (obj.type !== "pickup") throw new Error("unknown QR");
    const email = String(obj.email || "").toLowerCase();
    const list = AppState.students.filter(s=>s.parentEmail.toLowerCase() === email);
    if (list.length === 0) throw new Error("No students linked");

    const suggested = new Map((obj.students||[]).map(s=>[s.id, s.method]));

    const box = document.createElement("div");
    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = `Parent: ${email}`;
    box.appendChild(meta);

    // choose student
    let chosenId = list[0].id;
    let method = suggested.get(chosenId) || list[0].method || "car";

    const choices = document.createElement("div");
    choices.className = "row mt-12";
    list.forEach(s=>{
      const chip = document.createElement("button");
      chip.className = "chip" + (s.id===chosenId ? " active":"");
      chip.textContent = `${s.name} • ${s.studentId} • ${s.className}`;
      chip.addEventListener("click", ()=>{
        chosenId = s.id;
        method = suggested.get(s.id) || s.method || "car";
        $$(".chip", choices).forEach(b=>b.classList.remove("active"));
        chip.classList.add("active");
        $$(".chip", methodRow).forEach(b=>{
          b.classList.toggle("active", b.textContent===method);
        });
      });
      choices.appendChild(chip);
    });
    box.appendChild(choices);

    // choose method
    const methodRow = document.createElement("div");
    methodRow.className = "row mt-12";
    ["car","walk","bike","bus"].forEach(m=>{
      const chip = document.createElement("button");
      chip.className = "chip" + (method===m ? " active":"");
      chip.textContent = m;
      chip.addEventListener("click", ()=> {
        method = m;
        $$(".chip", methodRow).forEach(b=>b.classList.remove("active"));
        chip.classList.add("active");
      });
      methodRow.appendChild(chip);
    });
    box.appendChild(methodRow);

    // actions
    const actions = document.createElement("div");
    actions.className = "row mt-12";
    const confirm = document.createElement("button");
    confirm.className = "btn";
    confirm.textContent = "confirm";
    confirm.addEventListener("click", ()=>{
      const idx = AppState.students.findIndex(s=>s.id===chosenId);
      if (idx >= 0) {
        const next = [...AppState.students];
        next[idx] = { ...next[idx], status:"picked", method, updated:new Date().toISOString() };
        saveStudents(next);
      }
      closeModal();
      render();
    });
    const cancel = document.createElement("button");
    cancel.className = "btn ghost";
    cancel.textContent = "cancel";
    cancel.addEventListener("click", ()=>{ closeModal(); });
    actions.append(confirm, cancel);
    box.appendChild(actions);

    showModal("Confirm pickup", box);
  }catch(e){
    alert(`Scan error: ${e.message}`);
  }
}

/***********************
 * App Init
 ***********************/
function init(){
  AppState.users = loadUsers();
  AppState.students = loadStudents();

  // header tab handlers (for staff)
  $$(".nav-link").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      AppState.tab = btn.dataset.tab;
      render();
    });
  });

  const mc = $("#modalClose");
  if (mc) mc.addEventListener("click", closeModal);

  render();
}

document.addEventListener("DOMContentLoaded", init);
