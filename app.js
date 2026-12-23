const ALLOWED_DOMAIN = '@munawaraschool.com';
let pendingTab = 'teacher';

let subs = JSON.parse(localStorage.getItem('tm_subs')) || [];
let brand = JSON.parse(localStorage.getItem('tm_brand')) || {
  name: "The Munawara",
  sub: "Senior Secondary CBSE School | Pudukkottai",
  title: "Principal",
  logo: "logo.png",
  sig: "signature.png"
};

function getStaffEmail() {
  return sessionStorage.getItem('tm_staff_email') || '';
}

function init() {
  document.getElementById('navTitle').textContent = brand.name;
  document.getElementById('navSub').textContent = brand.sub;
  document.getElementById('bName').value = brand.name;
  document.getElementById('bSub').value = brand.sub;
  document.getElementById('bTitle').value = brand.title;
  updateStaffUI();
  render();
}

function updateStaffUI() {
  const email = getStaffEmail();
  const label = document.getElementById('loggedUser');
  if (label) label.textContent = email;
}

function tab(id, btn) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  document.getElementById('cert-box').style.display = 'none';

  // Protect Teacher Dashboard & School Branding tabs
  if ((id === 'teacher' || id === 'brand') && !getStaffEmail()) {
    pendingTab = id;
    document.getElementById('auth-gate').classList.add('active');
    return;
  }

  document.getElementById(id).classList.add('active');
}

// Organization Email Verification (@munawaraschool.com)
document.getElementById('loginForm').onsubmit = function (e) {
  e.preventDefault();
  const email = document.getElementById('staffEmail').value.trim().toLowerCase();
  const errBox = document.getElementById('authError');

  if (!email.endsWith(ALLOWED_DOMAIN) || email.length <= ALLOWED_DOMAIN.length) {
    errBox.textContent = `Access Denied: Only official ${ALLOWED_DOMAIN} emails are permitted.`;
    errBox.style.display = 'block';
    return;
  }

  errBox.style.display = 'none';
  sessionStorage.setItem('tm_staff_email', email);
  updateStaffUI();
  this.reset();

  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(pendingTab).classList.add('active');
};

function logoutStaff() {
  sessionStorage.removeItem('tm_staff_email');
  const studentBtn = document.querySelector('.nav-btn');
  tab('student', studentBtn);
}

document.getElementById('sFile').onchange = function () {
  document.getElementById('fLabel').textContent = this.files.length
    ? 'Selected: ' + this.files[0].name
    : 'No file selected';
};

const toB64 = f => new Promise((res, rej) => {
  const r = new FileReader();
  r.readAsDataURL(f);
  r.onload = () => res(r.result);
  r.onerror = rej;
});

document.getElementById('sForm').onsubmit = async function (e) {
  e.preventDefault();
  const f = document.getElementById('sFile').files[0];
  if (!f || f.size > 2.5 * 1024 * 1024) return alert('Select a file under 2.5 MB.');

  subs.unshift({
    id: Date.now(),
    name: document.getElementById('sName').value.trim(),
    roll: document.getElementById('sRoll').value.trim(),
    cls: document.getElementById('sClass').value.trim(),
    type: document.getElementById('sType').value,
    sub: document.getElementById('sSub').value.trim(),
    fname: f.name,
    fdata: await toB64(f),
    date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    status: 'Pending',
    approvedBy: ''
  });

  save();
  this.reset();
  document.getElementById('fLabel').textContent = 'No file selected';
  alert('Submitted! A teacher with an @munawaraschool.com email can now approve it.');
};

function save() {
  localStorage.setItem('tm_subs', JSON.stringify(subs));
  render();
}

function render() {
  const sL = document.getElementById('sList');
  const tL = document.getElementById('tList');

  if (!subs.length) {
    sL.innerHTML = '<tr><td colspan="5">No submissions yet.</td></tr>';
    tL.innerHTML = '<tr><td colspan="7">No submissions to review.</td></tr>';
    return;
  }

  sL.innerHTML = subs.map(x => `
    <tr>
      <td><strong>${x.name}</strong><br><small>Roll: ${x.roll}</small></td>
      <td>${x.cls}</td>
      <td>${x.type}<br><small>${x.sub}</small></td>
      <td><span class="badge ${x.status === 'Approved' ? 'appr' : 'pend'}">${x.status}</span></td>
      <td>${x.status === 'Approved'
        ? `<button class="btn btn-sm btn-ok" onclick="openCert(${x.id})">View Certificate</button>`
        : '<small>Pending Approval</small>'}</td>
    </tr>
  `).join('');

  tL.innerHTML = subs.map(x => `
    <tr>
      <td>${x.date}</td>
      <td><strong>${x.name}</strong><br><small>${x.roll}</small></td>
      <td>${x.cls}</td>
      <td>${x.type}<br><small>${x.sub}</small></td>
      <td><a href="${x.fdata}" download="${x.fname}" class="olive" style="font-weight:600;">${x.fname}</a></td>
      <td>
        <span class="badge ${x.status === 'Approved' ? 'appr' : 'pend'}">${x.status}</span>
        ${x.approvedBy ? `<br><small style="color:#64748b;">by ${x.approvedBy}</small>` : ''}
      </td>
      <td>
        ${x.status === 'Pending'
          ? `<button class="btn btn-sm btn-ok" onclick="approve(${x.id})">Approve</button>`
          : `<button class="btn btn-sm btn-sec" onclick="openCert(${x.id})">Cert</button>`}
        <button class="btn btn-sm btn-del" onclick="del(${x.id})">Del</button>
      </td>
    </tr>
  `).join('');
}

function approve(id) {
  const item = subs.find(x => x.id === id);
  item.status = 'Approved';
  item.approvedBy = getStaffEmail();
  save();
}

function del(id) {
  subs = subs.filter(x => x.id !== id);
  save();
}

function clearAll() {
  if (confirm('Clear all records?')) {
    subs = [];
    save();
  }
}

function openCert(id) {
  const x = subs.find(i => i.id === id);
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('student').classList.add('active');

  document.getElementById('cSName').textContent = brand.name;
  document.getElementById('cSSub').textContent = brand.sub;
  document.getElementById('cPTitle').textContent = brand.title;
  document.getElementById('cName').textContent = x.name;
  document.getElementById('cRoll').textContent = x.roll;
  document.getElementById('cClass').textContent = x.cls;
  document.getElementById('cType').textContent = x.type;
  document.getElementById('cSub').textContent = x.sub;
  document.getElementById('cDate').textContent = x.date;

  const lg = document.getElementById('cLogo');
  if (brand.logo) { lg.src = brand.logo; lg.style.display = 'block'; }
  else { lg.style.display = 'none'; }

  const si = document.getElementById('cSigImg');
  const st = document.getElementById('cSigTxt');
  if (brand.sig) { si.src = brand.sig; si.style.display = 'block'; st.style.display = 'none'; }
  else { si.style.display = 'none'; st.style.display = 'block'; }

  const box = document.getElementById('cert-box');
  box.style.display = 'block';
  box.scrollIntoView({ behavior: 'smooth' });
}

document.getElementById('bForm').onsubmit = async function (e) {
  e.preventDefault();
  brand.name = document.getElementById('bName').value.trim() || brand.name;
  brand.sub = document.getElementById('bSub').value.trim() || brand.sub;
  brand.title = document.getElementById('bTitle').value.trim() || brand.title;

  const lf = document.getElementById('bLogo').files[0];
  const sf = document.getElementById('bSig').files[0];
  if (lf) brand.logo = await toB64(lf);
  if (sf) brand.sig = await toB64(sf);

  localStorage.setItem('tm_brand', JSON.stringify(brand));
  init();
  alert('Branding saved!');
};

init();

