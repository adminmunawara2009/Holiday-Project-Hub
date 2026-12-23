const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxSwz_L-Bl0ogNsKfWrCqwD5wExFv2X6XvLQ7g8wOIpDqYr0_oiN_Gd1BBY72a9z7xdbQ/exec';
const ALLOWED_DOMAIN = '@munawaraschool.com';
let pendingTab = 'teacher';

let assignments = [];
let subs = [];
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

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

async function loadData() {
  const tL = document.getElementById('tList');
  const aL = document.getElementById('aList');
  tL.innerHTML = '<tr><td colspan="7">Loading...</td></tr>';
  aL.innerHTML = '<tr><td colspan="6">Loading...</td></tr>';

  try {
    const res = await fetch(SCRIPT_URL);
    const data = await res.json();
    if (data.ok) {
      assignments = data.assignments || [];
      subs = data.subs || [];
      populateClassDropdowns();
      render();
    }
  } catch (err) {
    console.error(err);
    tL.innerHTML = '<tr><td colspan="7">Failed to load data. Check SCRIPT_URL.</td></tr>';
    aL.innerHTML = '<tr><td colspan="6">Failed to load assignments.</td></tr>';
  }
}

function init() {
  document.getElementById('navTitle').textContent = brand.name;
  document.getElementById('navSub').textContent = brand.sub;
  document.getElementById('bName').value = brand.name;
  document.getElementById('bSub').value = brand.sub;
  document.getElementById('bTitle').value = brand.title;
  updateStaffUI();
  loadData();
}

function updateStaffUI() {
  const label = document.getElementById('loggedUser');
  if (label) label.textContent = getStaffEmail();
}

function tab(id, btn) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  document.getElementById('cert-box').style.display = 'none';

  if ((id === 'teacher' || id === 'brand') && !getStaffEmail()) {
    pendingTab = id;
    document.getElementById('auth-gate').classList.add('active');
    return;
  }

  document.getElementById(id).classList.add('active');
}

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
  tab('student', document.querySelector('.nav-btn'));
}

function populateClassDropdowns() {
  const classes = [...new Set(assignments.map(a => a.cls.trim()).filter(Boolean))].sort();
  ['sClass', 'pClass'].forEach(id => {
    const sel = document.getElementById(id);
    const prev = sel.value;
    sel.innerHTML = `<option value="">-- Select Class --</option>` +
      classes.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    if (classes.includes(prev)) sel.value = prev;
  });
  updateAssignmentDropdown();
}

function updateAssignmentDropdown() {
  const cls = document.getElementById('sClass').value;
  const sel = document.getElementById('sAssign');
  if (!cls) {
    sel.innerHTML = '<option value="">-- Select Class First --</option>';
    return;
  }
  const filtered = assignments.filter(a => a.cls.trim().toLowerCase() === cls.trim().toLowerCase());
  if (!filtered.length) {
    sel.innerHTML = '<option value="">No assignments for this class</option>';
    return;
  }
  sel.innerHTML = `<option value="">-- Pick Assignment --</option>` +
    filtered.map(a => `<option value="${esc(a.assignId)}">${esc(a.subject)} — ${esc(a.title)} (${esc(a.type)})</option>`).join('');
}

document.getElementById('sClass').onchange = updateAssignmentDropdown;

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

// Teacher: Assign New Work
document.getElementById('aForm').onsubmit = async function (e) {
  e.preventDefault();
  const payload = {
    action: 'assign',
    assignId: 'A-' + Date.now().toString().slice(-5),
    dateGiven: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    cls: document.getElementById('aClass').value.trim(),
    subject: document.getElementById('aSub').value.trim(),
    title: document.getElementById('aTitle').value.trim(),
    type: document.getElementById('aType').value,
    givenBy: getStaffEmail(),
    dueDate: document.getElementById('aDue').value,
    totalStudents: document.getElementById('aTotal').value || ''
  };

  await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });

  this.reset();
  alert('Assignment posted!');
  await loadData();
};

// Student: Submit Work
document.getElementById('sForm').onsubmit = async function (e) {
  e.preventDefault();
  const f = document.getElementById('sFile').files[0];
  if (!f || f.size > 5 * 1024 * 1024) return alert('Select a file under 5 MB.');

  const assignId = document.getElementById('sAssign').value;
  const assignObj = assignments.find(a => a.assignId === assignId);
  if (!assignObj) return alert('Please select a valid assignment.');

  const name = document.getElementById('sName').value.trim();
  const roll = document.getElementById('sRoll').value.trim();
  const cls = document.getElementById('sClass').value.trim();

  const submitBtn = this.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Uploading...';

  const payload = {
    action: 'submit',
    id: Date.now(),
    name,
    roll,
    cls,
    assignId,
    type: assignObj.type,
    sub: `${assignObj.subject} - ${assignObj.title}`,
    fname: f.name,
    fdata: await toB64(f),
    date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  };

  try {
    const res = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Upload failed');

    document.getElementById('pClass').value = cls;
    document.getElementById('pRoll').value = roll;
    document.getElementById('sFile').value = '';
    document.getElementById('fLabel').textContent = 'No file selected';

    alert('Submitted! Check your progress below.');
    await loadData();
    checkProgress();
  } catch (err) {
    alert('Submission failed: ' + err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Submit Work for Review';
  }
};

function getStudentProgress(roll, cls) {
  const classAssignments = assignments.filter(
    a => a.cls.trim().toLowerCase() === cls.trim().toLowerCase()
  );
  const studentSubs = subs.filter(
    s => s.roll.trim().toLowerCase() === roll.trim().toLowerCase() &&
         s.cls.trim().toLowerCase() === cls.trim().toLowerCase()
  );

  const details = classAssignments.map(a => {
    const match = studentSubs.find(s => s.assignId === a.assignId);
    return {
      assignId: a.assignId,
      subject: a.subject,
      title: a.title,
      type: a.type,
      givenBy: a.givenBy,
      status: match ? match.status : 'Not Submitted',
      studentName: match ? match.name : ''
    };
  });

  const approvedCount = details.filter(d => d.status === 'Approved').length;
  const submittedCount = details.filter(d => d.status !== 'Not Submitted').length;
  const totalCount = details.length;
  const foundName = details.find(d => d.studentName)?.studentName || `Roll ${roll}`;

  return {
    name: foundName,
    totalCount,
    submittedCount,
    approvedCount,
    allApproved: totalCount > 0 && approvedCount === totalCount,
    details
  };
}

function checkProgress() {
  const cls = document.getElementById('pClass').value.trim();
  const roll = document.getElementById('pRoll').value.trim();
  const box = document.getElementById('certStatusBox');

  if (!cls || !roll) {
    box.innerHTML = '<p class="sub">Please select your Class and enter your Roll No.</p>';
    return;
  }

  const prog = getStudentProgress(roll, cls);
  if (prog.totalCount === 0) {
    box.innerHTML = `<p class="sub">No assignments posted yet for <strong>${esc(cls)}</strong>.</p>`;
    return;
  }

  const rows = prog.details.map(d => `
    <tr>
      <td><strong>${esc(d.subject)}</strong><br><small>${esc(d.title)}</small></td>
      <td>${esc(d.type)}</td>
      <td><span class="badge ${d.status === 'Approved' ? 'appr' : d.status === 'Pending' ? 'pend' : ''}">${esc(d.status)}</span></td>
    </tr>
  `).join('');

  box.innerHTML = `
    <p class="sub">
      Progress for <strong>${esc(prog.name)}</strong> (${esc(cls)}):
      <strong>${prog.approvedCount} / ${prog.totalCount} Approved</strong> (${prog.submittedCount} uploaded)
    </p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Assignment</th><th>Category</th><th>Status</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div style="margin-top:1rem;">
      ${prog.allApproved
        ? `<button class="btn btn-ok" onclick="openMasterCert('${esc(roll)}', '${esc(cls)}')">Unlock & View Master Certificate</button>`
        : `<button class="btn btn-sec" disabled style="opacity:0.6; cursor:not-allowed;">Certificate Locked (${prog.totalCount - prog.approvedCount} remaining)</button>`}
    </div>
  `;
}

function openMasterCert(roll, cls) {
  const prog = getStudentProgress(roll, cls);
  if (!prog.allApproved) return;

  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('student').classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.nav-btn').classList.add('active');

  document.getElementById('cSName').textContent = brand.name;
  document.getElementById('cSSub').textContent = brand.sub;
  document.getElementById('cPTitle').textContent = brand.title;
  document.getElementById('cName').textContent = prog.name;
  document.getElementById('cRoll').textContent = roll;
  document.getElementById('cClass').textContent = cls;
  document.getElementById('cSub').textContent = prog.details.map(d => d.subject).join(', ');
  document.getElementById('cDate').textContent = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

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

function render() {
  const aL = document.getElementById('aList');
  const tL = document.getElementById('tList');

  if (!assignments.length) {
    aL.innerHTML = '<tr><td colspan="6">No assignments posted yet.</td></tr>';
  } else {
    aL.innerHTML = assignments.map(a => {
      const aSubs = subs.filter(s => s.assignId === a.assignId);
      const appr = aSubs.filter(s => s.status === 'Approved').length;
      const total = a.totalStudents ? ` / ${a.totalStudents}` : '';
      return `
        <tr>
          <td>${esc(a.assignId)}</td>
          <td>${esc(a.cls)}</td>
          <td><strong>${esc(a.subject)}</strong><br><small>${esc(a.title)}</small></td>
          <td><small>${esc(a.givenBy)}</small></td>
          <td>${aSubs.length}${total} submitted<br><small>${appr} approved</small></td>
          <td><button class="btn btn-sm btn-del" onclick="delAssign('${esc(a.assignId)}')">Del</button></td>
        </tr>
      `;
    }).join('');
  }

  if (!subs.length) {
    tL.innerHTML = '<tr><td colspan="7">No submissions to review.</td></tr>';
    return;
  }

  tL.innerHTML = subs.map(x => `
    <tr>
      <td>${esc(x.date)}</td>
      <td><strong>${esc(x.name)}</strong><br><small>${esc(x.roll)}</small></td>
      <td>${esc(x.cls)}</td>
      <td>${esc(x.type)}<br><small>${esc(x.sub)}</small></td>
      <td><a href="${esc(x.fileUrl)}" target="_blank" rel="noopener" class="olive" style="font-weight:600;">${esc(x.fname)}</a></td>
      <td>
        <span class="badge ${x.status === 'Approved' ? 'appr' : 'pend'}">${esc(x.status)}</span>
        ${x.approvedBy ? `<br><small style="color:#64748b;">by ${esc(x.approvedBy)}</small>` : ''}
      </td>
      <td>
        ${x.status === 'Pending'
          ? `<button class="btn btn-sm btn-ok" onclick="approve('${esc(x.id)}')">Approve</button>`
          : `<button class="btn btn-sm btn-sec" onclick="openMasterCert('${esc(x.roll)}', '${esc(x.cls)}')">Check Cert</button>`}
        <button class="btn btn-sm btn-del" onclick="del('${esc(x.id)}')">Del</button>
      </td>
    </tr>
  `).join('');
}

async function approve(id) {
  await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'approve', id, approvedBy: getStaffEmail() })
  });
  await loadData();
}

async function del(id) {
  if (!confirm('Delete this submission?')) return;
  await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'delete', id })
  });
  await loadData();
}

async function delAssign(assignId) {
  if (!confirm('Delete this assignment?')) return;
  await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'deleteAssign', assignId })
  });
  await loadData();
}

async function clearAll() {
  if (!confirm('Clear all submission records?')) return;
  await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'clear' })
  });
  await loadData();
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
