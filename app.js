const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxSwz_L-Bl0ogNsKfWrCqwD5wExFv2X6XvLQ7g8wOIpDqYr0_oiN_Gd1BBY72a9z7xdbQ/exec';
const ALLOWED_DOMAIN = '@munawaraschool.com';
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTS = ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png', 'webp'];
const DEFAULT_BRAND = {
  name: 'The Munawara',
  sub: 'Senior Secondary CBSE School | Pudukkottai',
  title: 'Principal',
  logo: 'logo.png',
  sig: 'signature.png'
};

let pendingTab = 'teacher';
let assignments = [];
let subs = [];
let loadSeq = 0;

function loadBrand() {
  try {
    const saved = JSON.parse(localStorage.getItem('tm_brand'));
    if (saved && typeof saved === 'object') {
      return { ...DEFAULT_BRAND, ...saved };
    }
  } catch (err) {
    console.warn('Ignoring corrupted local branding:', err);
  }
  return { ...DEFAULT_BRAND };
}

let brand = loadBrand();

function getStaffEmail() {
  return sessionStorage.getItem('tm_staff_email') || '';
}

function str(val) {
  return String(val ?? '').trim();
}

function esc(val) {
  return String(val ?? '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

function safeUrl(url) {
  const s = str(url);
  if (!s) return '';
  try {
    const parsed = new URL(s, window.location.href);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '';
  } catch {
    return '';
  }
}

function makeId(prefix) {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return prefix + window.crypto.randomUUID().slice(0, 8).toUpperCase();
  }
  return prefix + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
}

function isAllowedFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  return ALLOWED_EXTS.includes(ext);
}

async function postAction(payload) {
  const res = await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error(`Server returned HTTP ${res.status}`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function loadData() {
  const seq = ++loadSeq;
  const tL = document.getElementById('tList');
  const aL = document.getElementById('aList');
  tL.innerHTML = '<tr><td colspan="7">Loading...</td></tr>';
  aL.innerHTML = '<tr><td colspan="6">Loading...</td></tr>';

  try {
    const res = await fetch(SCRIPT_URL);
    if (!res.ok) throw new Error(`Server returned HTTP ${res.status}`);
    const data = await res.json();
    if (seq !== loadSeq) return false;
    if (!data.ok) throw new Error(data.error || 'Unable to load records');

    assignments = Array.isArray(data.assignments) ? data.assignments : [];
    subs = Array.isArray(data.subs) ? data.subs : [];
    populateClassDropdowns();
    render();
    return true;
  } catch (err) {
    if (seq !== loadSeq) return false;
    console.error(err);
    tL.innerHTML = '<tr><td colspan="7">Failed to load submissions. Please try again later.</td></tr>';
    aL.innerHTML = '<tr><td colspan="6">Failed to load assignments. Please try again later.</td></tr>';
    return false;
  }
}

function applyBrandUI() {
  document.getElementById('navTitle').textContent = brand.name;
  document.getElementById('navSub').textContent = brand.sub;
  document.getElementById('bName').value = brand.name;
  document.getElementById('bSub').value = brand.sub;
  document.getElementById('bTitle').value = brand.title;

  document.getElementById('cSName').textContent = brand.name;
  document.getElementById('cSSub').textContent = brand.sub;
  document.getElementById('cPTitle').textContent = brand.title;
}

function init() {
  applyBrandUI();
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
  const email = str(document.getElementById('staffEmail').value).toLowerCase();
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
  loadData();
};

function logoutStaff() {
  sessionStorage.removeItem('tm_staff_email');
  tab('student', document.querySelector('.nav-btn'));
}

function populateClassDropdowns() {
  const seen = new Map();
  assignments.forEach(a => {
    const cls = str(a.cls);
    const key = cls.toLowerCase();
    if (cls && !seen.has(key)) seen.set(key, cls);
  });
  const classes = [...seen.values()].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );

  ['sClass', 'pClass'].forEach(id => {
    const sel = document.getElementById(id);
    const prev = sel.value;
    sel.innerHTML = `<option value="">-- Select Class --</option>` +
      classes.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    const match = classes.find(c => c.toLowerCase() === prev.toLowerCase());
    if (match) sel.value = match;
  });
  updateAssignmentDropdown();
}

function updateAssignmentDropdown() {
  const cls = str(document.getElementById('sClass').value);
  const sel = document.getElementById('sAssign');
  const prev = sel.value;
  if (!cls) {
    sel.innerHTML = '<option value="">-- Select Class First --</option>';
    return;
  }
  const filtered = assignments.filter(a => str(a.cls).toLowerCase() === cls.toLowerCase());
  if (!filtered.length) {
    sel.innerHTML = '<option value="">No assignments for this class</option>';
    return;
  }
  sel.innerHTML = `<option value="">-- Pick Assignment --</option>` +
    filtered.map(a => {
      const due = str(a.dueDate) ? ` — Due: ${esc(a.dueDate)}` : '';
      return `<option value="${esc(a.assignId)}">${esc(a.subject)} — ${esc(a.title)} (${esc(a.type)})${due}</option>`;
    }).join('');
  if (filtered.some(a => String(a.assignId) === prev)) sel.value = prev;
}

document.getElementById('sClass').onchange = updateAssignmentDropdown;

function updateFileLabel(file) {
  const label = document.getElementById('fLabel');
  if (!file) {
    label.textContent = 'No file selected';
    label.classList.remove('err');
    return;
  }
  if (!isAllowedFile(file)) {
    label.textContent = `Unsupported file type: ${file.name}`;
    label.classList.add('err');
    return;
  }
  if (file.size === 0) {
    label.textContent = `File is empty: ${file.name}`;
    label.classList.add('err');
    return;
  }
  if (file.size > MAX_FILE_BYTES) {
    label.textContent = `Too large (max 5 MB): ${file.name}`;
    label.classList.add('err');
    return;
  }
  label.textContent = `Selected: ${file.name}`;
  label.classList.remove('err');
}

document.getElementById('sFile').onchange = function () {
  updateFileLabel(this.files[0]);
};

const dropZone = document.getElementById('dropZone');
if (dropZone) {
  ['dragenter', 'dragover'].forEach(evt => {
    dropZone.addEventListener(evt, e => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
  });
  ['dragleave', 'drop'].forEach(evt => {
    dropZone.addEventListener(evt, e => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
    });
  });
  dropZone.addEventListener('drop', e => {
    const files = e.dataTransfer?.files;
    if (files && files.length) {
      const input = document.getElementById('sFile');
      input.files = files;
      updateFileLabel(files[0]);
    }
  });
}

const toB64 = f => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result);
  r.onerror = () => rej(new Error('Could not read the selected file.'));
  r.readAsDataURL(f);
});

// Teacher: Assign New Work
document.getElementById('aForm').onsubmit = async function (e) {
  e.preventDefault();
  const cls = str(document.getElementById('aClass').value);
  const subject = str(document.getElementById('aSub').value);
  const title = str(document.getElementById('aTitle').value);
  if (!cls || !subject || !title) {
    return alert('Please fill in Class, Subject, and Work Title.');
  }

  const submitBtn = this.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  const origText = submitBtn.textContent;
  submitBtn.textContent = 'Posting...';

  const payload = {
    action: 'assign',
    assignId: makeId('A-'),
    dateGiven: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    cls,
    subject,
    title,
    type: document.getElementById('aType').value,
    givenBy: getStaffEmail(),
    dueDate: document.getElementById('aDue').value,
    totalStudents: document.getElementById('aTotal').value || ''
  };

  try {
    await postAction(payload);
    this.reset();
    alert('Assignment posted!');
    await loadData();
  } catch (err) {
    alert('Failed to post assignment: ' + err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = origText;
  }
};

// Student: Submit Work
document.getElementById('sForm').onsubmit = async function (e) {
  e.preventDefault();
  const f = document.getElementById('sFile').files[0];
  if (!f) return alert('Please select a file to upload.');
  if (!isAllowedFile(f)) return alert('Unsupported file type. Allowed: ' + ALLOWED_EXTS.join(', '));
  if (f.size === 0) return alert('The selected file is empty.');
  if (f.size > MAX_FILE_BYTES) return alert('Select a file under 5 MB.');

  const assignId = str(document.getElementById('sAssign').value);
  const assignObj = assignments.find(a => String(a.assignId) === assignId);
  if (!assignObj) return alert('Please select a valid assignment.');

  const name = str(document.getElementById('sName').value);
  const roll = str(document.getElementById('sRoll').value);
  const cls = str(document.getElementById('sClass').value);
  if (!name || !roll || !cls) return alert('Please enter your name, roll number, and class.');

  const submitBtn = this.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Uploading...';

  try {
    const fdata = await toB64(f);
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
      fdata,
      date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    };

    await postAction(payload);

    document.getElementById('pClass').value = cls;
    document.getElementById('pRoll').value = roll;
    document.getElementById('sFile').value = '';
    updateFileLabel(null);

    alert('Submitted! Check your progress below.');
    const loaded = await loadData();
    if (loaded) checkProgress();
  } catch (err) {
    alert('Submission failed: ' + err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Submit Work for Review';
  }
};

function getStudentProgress(roll, cls) {
  const normRoll = str(roll).toLowerCase();
  const normCls = str(cls).toLowerCase();
  const classAssignments = assignments.filter(a => str(a.cls).toLowerCase() === normCls);
  const studentSubs = subs.filter(
    s => str(s.roll).toLowerCase() === normRoll && str(s.cls).toLowerCase() === normCls
  );

  const details = classAssignments.map(a => {
    const matches = studentSubs.filter(s => String(s.assignId) === String(a.assignId));
    // Prefer an approved submission if resubmitted; otherwise use the most recent entry.
    const match = matches.find(s => s.status === 'Approved') || matches[matches.length - 1];
    return {
      assignId: a.assignId,
      subject: a.subject,
      title: a.title,
      type: a.type,
      dueDate: a.dueDate || '',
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
  const cls = str(document.getElementById('pClass').value);
  const roll = str(document.getElementById('pRoll').value);
  const box = document.getElementById('certStatusBox');
  document.getElementById('cert-box').style.display = 'none';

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
      <td><strong>${esc(d.subject)}</strong><br><small>${esc(d.title)}${d.dueDate ? ` · Due: ${esc(d.dueDate)}` : ''}</small></td>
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
        ? `<button type="button" class="btn btn-ok" data-action="cert" data-roll="${esc(roll)}" data-cls="${esc(cls)}">Unlock &amp; View Master Certificate</button>`
        : `<button type="button" class="btn btn-sec" disabled style="opacity:0.6; cursor:not-allowed;">Certificate Locked (${prog.totalCount - prog.approvedCount} remaining)</button>`}
    </div>
  `;
}

function openMasterCert(roll, cls) {
  const prog = getStudentProgress(roll, cls);
  if (!prog.allApproved) {
    alert(`Certificate locked: ${prog.approvedCount} / ${prog.totalCount} assignments approved.`);
    return;
  }

  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('student').classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.nav-btn').classList.add('active');

  const uniqueSubjects = [...new Set(prog.details.map(d => str(d.subject)).filter(Boolean))];
  document.getElementById('cSName').textContent = brand.name;
  document.getElementById('cSSub').textContent = brand.sub;
  document.getElementById('cPTitle').textContent = brand.title;
  document.getElementById('cName').textContent = prog.name;
  document.getElementById('cRoll').textContent = roll;
  document.getElementById('cClass').textContent = cls;
  document.getElementById('cSub').textContent = uniqueSubjects.join(', ');
  document.getElementById('cDate').textContent = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  const lg = document.getElementById('cLogo');
  if (brand.logo) {
    lg.onerror = () => { lg.style.display = 'none'; };
    lg.src = brand.logo;
    lg.style.display = 'block';
  } else {
    lg.style.display = 'none';
  }

  const si = document.getElementById('cSigImg');
  const st = document.getElementById('cSigTxt');
  if (brand.sig) {
    si.onerror = () => { si.style.display = 'none'; st.style.display = 'block'; };
    si.src = brand.sig;
    si.style.display = 'block';
    st.style.display = 'none';
  } else {
    si.style.display = 'none';
    st.style.display = 'block';
  }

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
      const aSubs = subs.filter(s => String(s.assignId) === String(a.assignId));
      const uniqueSubmitted = new Set(aSubs.map(s => str(s.roll).toLowerCase())).size;
      const uniqueApproved = new Set(
        aSubs.filter(s => s.status === 'Approved').map(s => str(s.roll).toLowerCase())
      ).size;
      const total = str(a.totalStudents) ? ` / ${esc(a.totalStudents)}` : '';
      const due = str(a.dueDate) ? ` · Due: ${esc(a.dueDate)}` : '';
      return `
        <tr>
          <td>${esc(a.assignId)}</td>
          <td>${esc(a.cls)}</td>
          <td><strong>${esc(a.subject)}</strong><br><small>${esc(a.title)}${due}</small></td>
          <td><small>${esc(a.givenBy)}</small></td>
          <td>${uniqueSubmitted}${total} submitted<br><small>${uniqueApproved} approved</small></td>
          <td><button type="button" class="btn btn-sm btn-del" data-action="delAssign" data-id="${esc(a.assignId)}">Del</button></td>
        </tr>
      `;
    }).join('');
  }

  if (!subs.length) {
    tL.innerHTML = '<tr><td colspan="7">No submissions to review.</td></tr>';
    return;
  }

  tL.innerHTML = subs.map(x => {
    const href = safeUrl(x.fileUrl);
    const fileCell = href
      ? `<a href="${esc(href)}" target="_blank" rel="noopener" class="olive" style="font-weight:600;">${esc(x.fname || 'View File')}</a>`
      : esc(x.fname || '—');
    return `
      <tr>
        <td>${esc(x.date)}</td>
        <td><strong>${esc(x.name)}</strong><br><small>${esc(x.roll)}</small></td>
        <td>${esc(x.cls)}</td>
        <td>${esc(x.type)}<br><small>${esc(x.sub)}</small></td>
        <td>${fileCell}</td>
        <td>
          <span class="badge ${x.status === 'Approved' ? 'appr' : x.status === 'Pending' ? 'pend' : ''}">${esc(x.status)}</span>
          ${x.approvedBy ? `<br><small style="color:#64748b;">by ${esc(x.approvedBy)}</small>` : ''}
        </td>
        <td>
          ${x.status === 'Pending'
            ? `<button type="button" class="btn btn-sm btn-ok" data-action="approve" data-id="${esc(x.id)}">Approve</button>`
            : `<button type="button" class="btn btn-sm btn-sec" data-action="cert" data-roll="${esc(x.roll)}" data-cls="${esc(x.cls)}">Check Cert</button>`}
          <button type="button" class="btn btn-sm btn-del" data-action="del" data-id="${esc(x.id)}">Del</button>
        </td>
      </tr>
    `;
  }).join('');
}

// Event delegation for dynamically rendered buttons (prevents inline JS injection)
document.addEventListener('click', e => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  if (action === 'cert') openMasterCert(btn.dataset.roll, btn.dataset.cls);
  else if (action === 'approve') approve(btn.dataset.id, btn);
  else if (action === 'del') del(btn.dataset.id, btn);
  else if (action === 'delAssign') delAssign(btn.dataset.id, btn);
});

async function approve(id, btn) {
  if (btn) btn.disabled = true;
  try {
    await postAction({ action: 'approve', id, approvedBy: getStaffEmail() });
    await loadData();
  } catch (err) {
    alert('Failed to approve submission: ' + err.message);
    if (btn) btn.disabled = false;
  }
}

async function del(id, btn) {
  if (!confirm('Delete this submission?')) return;
  if (btn) btn.disabled = true;
  try {
    await postAction({ action: 'delete', id, deletedBy: getStaffEmail() });
    await loadData();
  } catch (err) {
    alert('Failed to delete submission: ' + err.message);
    if (btn) btn.disabled = false;
  }
}

async function delAssign(assignId, btn) {
  const count = subs.filter(s => String(s.assignId) === String(assignId)).length;
  const warn = count
    ? `Delete this assignment? (${count} linked submission(s) will remain in the review table.)`
    : 'Delete this assignment?';
  if (!confirm(warn)) return;
  if (btn) btn.disabled = true;
  try {
    await postAction({ action: 'deleteAssign', assignId, deletedBy: getStaffEmail() });
    await loadData();
  } catch (err) {
    alert('Failed to delete assignment: ' + err.message);
    if (btn) btn.disabled = false;
  }
}

async function clearAll() {
  if (!confirm('Clear all submission records? This cannot be undone.')) return;
  try {
    await postAction({ action: 'clear', clearedBy: getStaffEmail() });
    await loadData();
  } catch (err) {
    alert('Failed to clear submissions: ' + err.message);
  }
}

document.getElementById('bForm').onsubmit = async function (e) {
  e.preventDefault();
  const nextBrand = {
    ...brand,
    name: str(document.getElementById('bName').value) || DEFAULT_BRAND.name,
    sub: str(document.getElementById('bSub').value) || DEFAULT_BRAND.sub,
    title: str(document.getElementById('bTitle').value) || DEFAULT_BRAND.title
  };

  try {
    const lf = document.getElementById('bLogo').files[0];
    const sf = document.getElementById('bSig').files[0];
    if (lf) {
      if (lf.size > 2 * 1024 * 1024) return alert('Logo image must be under 2 MB.');
      nextBrand.logo = await toB64(lf);
    }
    if (sf) {
      if (sf.size > 2 * 1024 * 1024) return alert('Signature image must be under 2 MB.');
      nextBrand.sig = await toB64(sf);
    }
    localStorage.setItem('tm_brand', JSON.stringify(nextBrand));
    brand = nextBrand;
    applyBrandUI();
    document.getElementById('bLogo').value = '';
    document.getElementById('bSig').value = '';
    alert('Branding saved in this browser!');
  } catch (err) {
    alert('Could not save branding: ' + err.message);
  }
};

init();
