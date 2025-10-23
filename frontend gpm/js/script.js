
// script.js - MONEV GPM (multi-page) - handles auth, projects, dashboards, notifications, charts
const LS_USERS = 'monev_users_v1';
const LS_PROJECTS = 'monev_projects_v1';
const LS_NOTIFS = 'monev_notifs_v1';
const LS_NOTES = 'monev_notes_v1';
const LS_SESSION = 'monev_session_v1';

function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,6); }
function now(){ return new Date().toISOString(); }
function loadJSON(k,def=[]){ try{ return JSON.parse(localStorage.getItem(k)) || def }catch(e){ return def } }
function saveJSON(k,v){ localStorage.setItem(k, JSON.stringify(v)); }
function getSession(){ return loadJSON(LS_SESSION, null); }
function setSession(u){ saveJSON(LS_SESSION, u); }
function clearSession(){ localStorage.removeItem(LS_SESSION); }

// initialize sample users & projects if not exist
(function initSeed(){
  let users = loadJSON(LS_USERS, []);
  if(!users.length){
    users = [
      {username:'admin_ft',password:'admin',role:'Admin'},
      {username:'upm_ft',password:'upm',role:'UPM'},
      {username:'kaprodi_informatika',password:'kaprodi',role:'Kaprodi',prodi:'Informatika'},
      {username:'gpm_ft',password:'gpm',role:'GPM'}
    ];
    saveJSON(LS_USERS, users);
  }
  let projects = loadJSON(LS_PROJECTS, []);
  if(!projects.length){
    projects = [
      {id:uid(),name:'Evaluasi Kurikulum 2025',deadline:'2025-11-15',note:'Audit kurikulum',status:'Draft',created:now(),dokumen:null,verifikasi:false,prodi:'Informatika',log:[]},
      {id:uid(),name:'Audit Internal Laboratorium',deadline:'2025-10-30',note:'Cek SOP lab',status:'Draft',created:now(),dokumen:null,verifikasi:false,prodi:'Teknik Mesin',log:[]}
    ];
    saveJSON(LS_PROJECTS, projects);
  }
})();

// ---------- AUTH PAGE (login.html) helpers ----------
function initAuthPage(){
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const showRegister = document.getElementById('showRegister');
  const showLogin = document.getElementById('showLogin');
  const regRole = document.getElementById('regRole');
  const regProdi = document.getElementById('regProdi');
  const prodiWrapper = document.getElementById('prodiWrapper');
  const btnRegister = document.getElementById('btnRegister');
  if(showRegister) showRegister.onclick = e=>{ e.preventDefault(); loginForm.classList.add('hidden'); registerForm.classList.remove('hidden'); };
  if(showLogin) showLogin.onclick = e=>{ e.preventDefault(); registerForm.classList.add('hidden'); loginForm.classList.remove('hidden'); };
  if(regRole) regRole.onchange = ()=>{ if(regRole.value==='Kaprodi'){ prodiWrapper.classList.remove('hidden'); regProdi.required=true; } else { prodiWrapper.classList.add('hidden'); regProdi.required=false; } validateRegister(); };
  function validateRegister(){
    if(!btnRegister) return;
    const u=document.getElementById('regUsername').value.trim(); const p=document.getElementById('regPassword').value.trim(); const r=regRole.value;
    if(!u||!p||!r) { btnRegister.disabled=true; return; }
    if(r==='Kaprodi' && !regProdi.value){ btnRegister.disabled=true; return; }
    const us = loadJSON(LS_USERS,[]); if(us.find(x=>x.username===u)){ btnRegister.disabled=true; return; }
    btnRegister.disabled=false;
  }
  ['regUsername','regPassword'].forEach(id=>{ const el=document.getElementById(id); if(el) el.oninput=validateRegister; });
  if(registerForm) registerForm.onsubmit = e=>{ e.preventDefault(); const u=document.getElementById('regUsername').value.trim(); const p=document.getElementById('regPassword').value.trim(); const r=regRole.value; const prodi = r==='Kaprodi' ? document.getElementById('regProdi').value : null; const us = loadJSON(LS_USERS,[]); us.push({username:u,password:p,role:r,prodi}); saveJSON(LS_USERS,us); alert('Pendaftaran berhasil. Silakan login.'); registerForm.reset(); registerForm.classList.add('hidden'); loginForm.classList.remove('hidden'); };
  if(loginForm) loginForm.onsubmit = e=>{ e.preventDefault(); const u=document.getElementById('loginUsername').value.trim(); const p=document.getElementById('loginPassword').value.trim(); const us=loadJSON(LS_USERS,[]); const f=us.find(x=>x.username===u&&x.password===p); if(!f) return alert('Username atau password salah'); setSession(f); // redirect to dashboard page
    window.location.href='dashboard.html';
  };
}

// ---------- COMMON HELPERS ----------
function addNotif(to,msg,meta={}){
  const all = loadJSON(LS_NOTIFS,[]); all.unshift({id:uid(),to,message:msg,at:now(),read:false,meta}); saveJSON(LS_NOTIFS,all);
}
function getProjects(){ return loadJSON(LS_PROJECTS,[]); }
function saveProjects(arr){ saveJSON(LS_PROJECTS,arr); }
function saveProject(proj){ const arr=getProjects().map(p=>p.id===proj.id?proj:p); saveProjects(arr); }
function getProject(id){ return getProjects().find(p=>p.id===id); }
function addNote(projectId, from, message){ const arr=loadJSON(LS_NOTES,[]); arr.push({id:uid(),projectId,from,message,at:now()}); saveJSON(LS_NOTES,arr); }

function statusBadge(s){
  if(!s) s='Draft';
  if(s.includes('Revisi') || s==='Perlu Revisi UPM') return '<span class="badge bg-warning text-dark">'+s+'</span>';
  if(s.includes('Diverifikasi')) return '<span class="badge bg-info text-white">'+s+'</span>';
  if(s.includes('Disetujui')) return '<span class="badge bg-success">'+s+'</span>';
  if(s.includes('Draft')||s==='Menunggu Verifikasi') return '<span class="badge bg-secondary text-white">'+s+'</span>';
  return '<span class="badge bg-secondary">'+s+'</span>';
}

// ---------- DASHBOARD PAGE ENTRY (dashboard.html) ----------
function afterLoginPage(){
  const session = getSession();
  if(!session){ alert('Silakan login terlebih dahulu.'); window.location.href='login.html'; return; }
  renderNavbarSession(session);
  renderSidebar(session);
  renderDashboardForRole(session);
  document.getElementById('btnLogout').onclick = ()=>{ if(confirm('Keluar akun?')){ clearSession(); window.location.href='login.html'; } };
}

function renderNavbarSession(user){
  const el = document.getElementById('currentRoleDisplay');
  if(el) el.textContent = user.role + (user.prodi ? ' / ' + user.prodi : '');
}

function renderSidebar(user){
  const side = document.getElementById('leftSidebar');
  if(!side) return;
  side.innerHTML = '<div class="card p-3"><h6>Menu</h6><div class="list-group" id="sideMenu"></div></div>';
  const menu = document.getElementById('sideMenu');
  menu.innerHTML='';
  const role = user.role;
  const items = [];
  if(role==='Admin') items.push({k:'admin',t:'Dashboard Admin'});
  if(role==='UPM') items.push({k:'upm',t:'Dashboard UPM'});
  if(role==='Kaprodi') items.push({k:'kaprodi',t:'Dashboard Kaprodi'});
  if(role==='GPM') items.push({k:'gpm',t:'Dashboard GPM'});
  items.push({k:'all',t:'Semua Kegiatan'});
  items.forEach(it=>{ const a=document.createElement('a'); a.href='#'; a.className='list-group-item list-group-item-action'; a.textContent=it.t; a.onclick=e=>{ e.preventDefault(); selectMenu(it.k); }; menu.appendChild(a); });
}

function selectMenu(key){ const menu = document.getElementById('sideMenu'); if(menu) Array.from(menu.children).forEach(x=>x.classList.remove('active')); const el = Array.from((menu||{children:[]}).children).find(x=>x.textContent.includes(key) || x.dataset?.key===key); if(el) el.classList.add('active'); renderDashboardForRole(getSession(), key); }

function renderDashboardForRole(user, key){
  const root = document.getElementById('dashboardContent'); if(!root) return;
  const role = user.role;
  const page = key || (role==='Admin'?'admin': role==='UPM'?'upm': role==='Kaprodi'?'kaprodi':'gpm');
  root.innerHTML='';
  if(page==='admin') renderAdmin(root);
  else if(page==='upm') renderUPM(root);
  else if(page==='kaprodi') renderKaprodi(root);
  else if(page==='gpm') renderGPM(root);
  else renderAllProjects(root);
}

// ---------- ADMIN ----------
function renderAdmin(root){
  root.innerHTML = `<h4>Pilih Program Studi</h4><div id="prodiGrid" class="prodi-grid"></div>`;
  const prodis = ["Informatika","Teknik Mesin","Teknik Elektro","Teknik Sipil","Teknik Perkapalan","Arsitektur","Teknik Industri"];
  const grid = document.getElementById('prodiGrid');
  prodis.forEach(p=>{
    const card = document.createElement('div');
    card.className='prodi-card';
    card.innerHTML = `<h6>${p}</h6><button class="btn btn-primary">Pilih</button>`;
    card.querySelector('button').onclick = ()=> renderAdminTable(p);
    grid.appendChild(card);
  });
}

function renderAdminTable(prodiNama) {
  const root = document.getElementById('dashboardContent');
  root.innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h5>Kegiatan Prodi ${prodiNama}</h5>
      <button class="btn btn-outline-secondary btn-sm" id="btnBack">← Kembali</button>
    </div>
    <div class="card p-3">
      <div class="d-flex justify-content-between mb-3">
        <button class="btn btn-primary" id="btnAddProject">+ Tambah Kegiatan</button>
      </div>
      <div id="formContainer" class="mb-3"></div>
      <div class="table-responsive">
        <table class="table table-striped" id="tblAdmin">
          <thead>
            <tr>
              <th>No</th>
              <th>Nama</th>
              <th>Deadline</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>
    </div>`;

  const tbody = root.querySelector('#tblAdmin tbody');

  // 🔁 Fungsi untuk render tabel
  function renderTable() {
    const data = getProjects().filter(p => p.prodi === prodiNama);
    tbody.innerHTML = '';
    if (!data.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted">Belum ada kegiatan</td></tr>`;
      return;
    }

    data.forEach((p, i) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${i + 1}</td>
        <td>${p.name}</td>
        <td>${p.deadline}</td>
        <td>${p.sentToUPM ? '📤 Terkirim ke UPM' : statusBadge(p.status)}</td>
        <td></td>
      `;
      const td = tr.querySelector('td:last-child');

      // 🟡 Tombol Edit
      const bEdit = document.createElement('button');
      bEdit.className = 'btn btn-sm btn-warning me-1';
      bEdit.textContent = 'Edit';
      bEdit.onclick = () => {
        const name = prompt('Nama kegiatan baru:', p.name);
        if (!name) return;
        const deadline = prompt('Deadline baru (YYYY-MM-DD):', p.deadline);
        if (!deadline) return;
        const arr = getProjects().map(x => x.id === p.id ? { ...x, name, deadline } : x);
        saveProjects(arr);
        alert('Kegiatan berhasil diperbarui.');
        renderTable();
      };

      // 🟢 Tombol Kirim ke UPM
      const bSend = document.createElement('button');
      bSend.className = 'btn btn-sm btn-success me-1';
      bSend.textContent = 'Selesai';
      bSend.disabled = p.sentToUPM; // disable jika sudah dikirim
      bSend.onclick = () => {
        if (!confirm('Kirim kegiatan ini ke UPM dan Kaprodi terkait?')) return;
        const arr = getProjects().map(x =>
          x.id === p.id
            ? { ...x, status: 'Menunggu Verifikasi', sentToUPM: true, log: [...(x.log || []), { at: now(), by: 'Admin', msg: 'Kegiatan dikirim ke UPM' }] }
            : x
        );
        saveProjects(arr);
        addNotif('UPM', `Kegiatan "${p.name}" dari Prodi ${prodiNama} telah dikirim untuk diverifikasi.`);
        addNotif('Kaprodi-' + prodiNama, `Kegiatan "${p.name}" dari prodi Anda telah dikirim ke UPM.`);
        alert('Kegiatan berhasil dikirim ke UPM.');
        renderTable();
      };

      // 🔴 Tombol Hapus
      const bDel = document.createElement('button');
      bDel.className = 'btn btn-sm btn-outline-danger';
      bDel.textContent = 'Hapus';
      bDel.onclick = () => {
        if (!confirm('Yakin ingin menghapus kegiatan ini?')) return;
        const arr = getProjects().filter(x => x.id !== p.id);
        saveProjects(arr);
        alert('Kegiatan berhasil dihapus.');
        renderTable();
      };

      td.append(bEdit, bSend, bDel);
      tbody.appendChild(tr);
    });
  }

  // Jalankan pertama kali
  renderTable();

  // 🔙 Tombol kembali
  document.getElementById('btnBack').onclick = () => renderDashboardForRole(getSession());

  // ➕ Tombol tambah kegiatan
  document.getElementById('btnAddProject').onclick = () => {
    const formContainer = document.getElementById('formContainer');
    formContainer.innerHTML = `
      <div class="card p-3 mb-3">
        <h6>Tambah Kegiatan Baru</h6>
        <div class="row g-2 align-items-end">
          <div class="col-md-5">
            <label class="form-label">Nama Kegiatan</label>
            <input type="text" id="newName" class="form-control" placeholder="Nama kegiatan" required>
          </div>
          <div class="col-md-4">
            <label class="form-label">Deadline</label>
            <input type="date" id="newDeadline" class="form-control" required>
          </div>
          <div class="col-md-3 d-flex">
            <button class="btn btn-success me-2 flex-fill" id="btnSaveProject">Simpan</button>
            <button class="btn btn-secondary flex-fill" id="btnCancelProject">Batal</button>
          </div>
        </div>
      </div>`;

    document.getElementById('btnCancelProject').onclick = () => (formContainer.innerHTML = '');

    document.getElementById('btnSaveProject').onclick = () => {
      const name = document.getElementById('newName').value.trim();
      const deadline = document.getElementById('newDeadline').value;
      if (!name || !deadline) {
        alert('Harap isi semua field.');
        return;
      }


      const arr = getProjects();
      const newProject = {
        id: uid(),
        name,
        deadline,
        prodi: prodiNama,
        status: 'Draft',
        created: now(),
        dokumen: null,
        verifikasi: false,
        sentToUPM: false,
        log: []
      };
      arr.push(newProject);
      saveProjects(arr);
      console.log('✅ Project ditambahkan:', newProject);

      alert('✅ Kegiatan berhasil ditambahkan.');
      formContainer.innerHTML = ''; // sembunyikan form
      renderTable(); // langsung tampilkan di tabel
    };
  };
}



// ---------- UPM ----------
function renderUPM(root) {
  root.innerHTML = `
    <div class='card p-3'>
      <h5 class="mb-3">Daftar Kegiatan (UPM)</h5>
      <div class="table-responsive table-fixed">
        <table class="table table-striped align-middle">
          <thead>
            <tr>
              <th>No</th>
              <th>Nama</th>
              <th>Deadline</th>
              <th>Dokumen</th>
              <th>Verifikasi</th>
              <th>Prodi</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody id="tblUPMBody"></tbody>
        </table>
      </div>
    </div>`;

  const tb = document.getElementById('tblUPMBody');
  tb.innerHTML = '';
  const ps = getProjects();
  const notes = loadJSON(LS_NOTES, []);

  if (!ps.length) {
    tb.innerHTML = `<tr><td colspan="8" class="text-center text-muted">Belum ada kegiatan.</td></tr>`;
    return;
  }

  ps.forEach((p, i) => {
    const tr = document.createElement('tr');
    const noteCount = notes.filter(n => n.projectId === p.id).length;
    tr.innerHTML = `
      <td>${i + 1}</td>
      <td>${p.name}</td>
      <td>${p.deadline}</td>
      <td>${p.dokumen || '-'}</td>
      <td>${p.verifikasi ? '✅' : '-'}</td>
      <td>${p.prodi || '-'}</td>
      <td>${statusBadge(p.status)}</td>
      <td></td>
    `;
    const td = tr.querySelector('td:last-child');

    // 🟢 Upload Dokumen
    const bUpload = document.createElement('button');
    bUpload.className = 'btn btn-outline-primary btn-sm me-1';
    bUpload.textContent = 'Upload Dokumen';
    bUpload.onclick = () => selectAndUploadFile(p.id, false);
    td.appendChild(bUpload);

    // ✅ Submit Verifikasi
    if (p.dokumen && !p.verifikasi && p.status !== 'Perlu Revisi UPM') {
      const bVer = document.createElement('button');
      bVer.className = 'btn btn-success btn-sm me-1';
      bVer.textContent = 'Submit Verifikasi';
      bVer.onclick = () => {
        if (!confirm('Submit verifikasi?')) return;
        p.verifikasi = true;
        p.status = 'Diverifikasi oleh UPM';
        saveProject(p);
        addNotif('Kaprodi-' + (p.prodi || ''), `Dokumen "${p.name}" telah diverifikasi oleh UPM.`);
        addNotif('GPM', `Dokumen "${p.name}" telah diverifikasi oleh UPM.`);
        alert('Dokumen diverifikasi.');
        renderUPM(root);
      };
      td.appendChild(bVer);
    }

    // 🟡 Upload Revisi
    if (p.status === 'Perlu Revisi UPM') {
      const bRev = document.createElement('button');
      bRev.className = 'btn btn-warning btn-sm me-1';
      bRev.textContent = 'Upload Revisi';
      bRev.onclick = () => selectAndUploadFile(p.id, true);
      td.appendChild(bRev);
    }


    // 📝 Catatan
    if (noteCount) {
      const bNote = document.createElement('button');
      bNote.className = 'btn btn-sm btn-outline-info ms-1';
      bNote.textContent = `Catatan (${noteCount})`;
      bNote.onclick = () => {
        const ns = loadJSON(LS_NOTES, []).filter(n => n.projectId === p.id);
        alert(ns.map(n => `${n.from}: ${n.message} (${new Date(n.at).toLocaleString()})`).join('\n\n'));
      };
      td.appendChild(bNote);
    }

    tb.appendChild(tr);
  });
}

/* ===================================================================
   📁 Fungsi upload via file explorer
   modeRevisi = false → Upload dokumen baru
   modeRevisi = true  → Upload revisi
=================================================================== */
function selectAndUploadFile(projectId, modeRevisi = false) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.pdf,.doc,.docx,.xls,.xlsx,.zip,.rar';
  input.onchange = () => {
    const file = input.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('projectId', projectId);

    fetch('upload.php', { method: 'POST', body: formData })
      .then(res => res.text())
      .then(filename => {
        const p = getProject(projectId);
        p.dokumen = filename;

        if (modeRevisi) {
          p.status = 'Diverifikasi Ulang oleh UPM';
          p.verifikasi = true;
          addNotif('Kaprodi-' + (p.prodi || ''), `Kegiatan "${p.name}" telah direvisi oleh UPM.`);
          alert(`Revisi "${filename}" berhasil diupload.`);
        } else {
          p.status = 'Menunggu Verifikasi';
          p.verifikasi = false;
          addNotif('Kaprodi-' + (p.prodi || ''), `Dokumen "${p.name}" telah diunggah dan menunggu verifikasi.`);
          alert(`Dokumen "${filename}" berhasil diupload.`);
        }

        saveProject(p);
        renderUPM(document.getElementById('dashboardContent'));
      })
      .catch(err => alert('Gagal upload: ' + err));
  };
  input.click();
}



// ---------- KAPRODI ----------
function renderKaprodi(root) {
  const session = getSession();
  root.innerHTML = `
    <div class='card p-3 mb-3'>
      <h5 class='mb-3'>Dashboard Kaprodi (${session.prodi})</h5>
      <p class='small text-muted'>
        Daftar kegiatan untuk Prodi <strong>${session.prodi}</strong>. 
        Anda dapat memantau status dan mengirim catatan ke UPM.
      </p>
      <div class="table-responsive">
        <table class='table table-striped'>
          <thead>
            <tr>
              <th>No</th><th>Nama</th><th>Deadline</th><th>Dokumen</th><th>Status</th><th>Aksi</th>
            </tr>
          </thead>
          <tbody id='kaprodiTableBody'></tbody>
        </table>
      </div>
    </div>`;

  const tb = document.getElementById('kaprodiTableBody');
  const ps = getProjects().filter(p => p.prodi === session.prodi);
  if (!ps.length) {
    tb.innerHTML = `<tr><td colspan="6" class="text-center text-muted">Belum ada kegiatan untuk prodi ini.</td></tr>`;
    return;
  }

  tb.innerHTML = '';
  ps.forEach((p, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${i + 1}</td>
      <td>${p.name}</td>
      <td>${p.deadline}</td>
      <td>${p.dokumen ? `<a href="uploads/${p.dokumen}" target="_blank">${p.dokumen}</a>` : '-'}</td>
      <td>${statusBadge(p.status)}</td>
      <td></td>`;
    
    const td = tr.querySelector('td:last-child');

    // 🔍 Tombol lihat (buka file di tab baru)
    if (p.dokumen) {
      const bView = document.createElement('button');
      bView.className = 'btn btn-sm btn-outline-primary me-1';
      bView.textContent = 'Lihat';
      bView.onclick = () => {
        window.open('uploads/' + p.dokumen, '_blank');
      };
      td.appendChild(bView);
    }

    // 📝 Kirim catatan
    const bNote = document.createElement('button');
    bNote.className = 'btn btn-sm btn-outline-secondary me-1';
    bNote.textContent = 'Revisi';
    bNote.onclick = () => {
      const note = prompt('Masukkan catatan untuk UPM:');
      if (!note) return;
      addNote(p.id, session.prodi, note);
      p.status = 'Perlu Revisi UPM';
      p.verifikasi = false;
      saveProject(p);
      addNotif('UPM', `Catatan dari Kaprodi ${session.prodi}: ${note}`);
      alert('Catatan dikirim ke UPM.');
      renderKaprodi(document.getElementById('dashboardContent'));
    };
    td.appendChild(bNote);

    // ✅ Setujui
    if (p.status && p.status.includes('Diverifikasi')) {
      const bApp = document.createElement('button');
      bApp.className = 'btn btn-sm btn-success';
      bApp.textContent = 'Setujui';
      bApp.onclick = () => {
        if (!confirm('Setujui kegiatan ini?')) return;
        p.status = 'Disetujui oleh Kaprodi';
        saveProject(p);
        addNotif('UPM', `Kegiatan "${p.name}" telah disetujui oleh Kaprodi ${session.prodi}.`);
        addNotif('GPM', `Kegiatan "${p.name}" disetujui Kaprodi ${session.prodi}.`);
        alert('Kegiatan disetujui.');
        renderKaprodi(document.getElementById('dashboardContent'));
      };
      td.appendChild(bApp);
    }

    tb.appendChild(tr);
  });
}


// ---------- GPM ----------
let gpmChartInstances = [];
function renderGPM(root){
  root.innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h5>Dashboard GPM</h5>
      <div>
        <button class="btn btn-outline-primary btn-sm me-2" onclick="showGpmProjects()">📁 Daftar Kegiatan</button>
        <button class="btn btn-primary btn-sm" onclick="showGpmCharts()">📊 Lihat Grafik</button>
      </div>
    </div>
    <div id="gpmContent"></div>`;
  showGpmProjects();
}

function showGpmProjects(){
  const content = document.getElementById('gpmContent'); const data = getProjects();
  let html = `<h5 class="mb-3">📁 Daftar Seluruh Kegiatan</h5>`;
  html += `<div class="table-responsive"><table class="table table-striped"><thead><tr><th>No</th><th>Nama</th><th>Prodi</th><th>Status</th><th>Deadline</th></tr></thead><tbody>`;
  data.forEach((p,i)=> html += `<tr><td>${i+1}</td><td>${p.name}</td><td>${p.prodi||'-'}</td><td>${statusBadge(p.status)}</td><td>${p.deadline}</td></tr>`);
  html += `</tbody></table></div>`;
  content.innerHTML = html;
}

function showGpmCharts(){
  const content = document.getElementById('gpmContent'); content.innerHTML = `
    <h5 class="mb-3">📊 Grafik Capaian Mutu</h5>
    <div class="row">
      <div class="col-md-6 mb-4"><canvas id="chartProdi"></canvas></div>
      <div class="col-md-6 mb-4"><canvas id="chartStatus"></canvas></div>
      <div class="col-md-12"><canvas id="chartVerifikasi"></canvas></div>
    </div>`;
  renderGpmCharts();
}

function renderGpmCharts(){
  // destroy previous
  gpmChartInstances.forEach(c=>{ try{ c.destroy(); }catch(e){} }); gpmChartInstances = [];
  const data = getProjects();
  const prodiList = [...new Set(data.map(d=>d.prodi).filter(Boolean))];
  const totalByProdi = prodiList.map(p => data.filter(d=>d.prodi===p).length);
  const verifiedByProdi = prodiList.map(p => data.filter(d=>d.prodi===p && d.verifikasi).length);
  // bar chart jumlah
  const ctx1 = document.getElementById('chartProdi').getContext('2d');
  const c1 = new Chart(ctx1, { type:'bar', data:{ labels:prodiList, datasets:[{ label:'Jumlah Kegiatan', data:totalByProdi, backgroundColor:'rgba(0,64,128,0.6)' }] }, options:{ plugins:{ legend:{display:false}, title:{display:true,text:'Jumlah Kegiatan per Prodi'} }, responsive:true } });
  gpmChartInstances.push(c1);
  // pie status
  const statusList = ['Draft','Menunggu Verifikasi','Diverifikasi oleh UPM','Perlu Revisi UPM','Diverifikasi Ulang oleh UPM','Disetujui oleh Kaprodi'];
  const statusCount = statusList.map(s => data.filter(d => d.status === s).length);
  const ctx2 = document.getElementById('chartStatus').getContext('2d');
  const c2 = new Chart(ctx2, { type:'pie', data:{ labels:statusList, datasets:[{ data:statusCount, backgroundColor:['#6c9bd1','#a3c4f3','#00a896','#f4a261','#e9c46a','#2a9d8f'] }] }, options:{ plugins:{ title:{display:true,text:'Distribusi Status Kegiatan'} } } });
  gpmChartInstances.push(c2);
  // verifikasi per prodi
  const ctx3 = document.getElementById('chartVerifikasi').getContext('2d');
  const c3 = new Chart(ctx3, { type:'bar', data:{ labels:prodiList, datasets:[ { label:'Total', data:totalByProdi, backgroundColor:'rgba(0,64,128,0.4)' }, { label:'Diverifikasi', data:verifiedByProdi, backgroundColor:'rgba(0,200,100,0.6)' } ] }, options:{ plugins:{ title:{display:true,text:'Capaian Verifikasi per Prodi'} }, responsive:true } });
  gpmChartInstances.push(c3);
}

// ---------- ALL PROJECTS ----------
function renderAllProjects(root){
  const ps = getProjects();
  root.innerHTML = `<div class='card p-3'><h6>Semua Kegiatan</h6><table class='table table-striped'><thead><tr><th>No</th><th>Nama</th><th>Prodi</th><th>Deadline</th><th>Status</th></tr></thead><tbody>${ps.map((p,i)=>`<tr><td>${i+1}</td><td>${p.name}</td><td>${p.prodi||'-'}</td><td>${p.deadline}</td><td>${statusBadge(p.status)}</td></tr>`).join('')}</tbody></table></div>`;
}

// export small helpers for console dev (optional)
window._monev = { getProjects, saveProjects, getProject, addNotif, addNote };

// ---------- END ----------
