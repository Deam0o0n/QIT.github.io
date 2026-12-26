let adminUser = null;

const els = {
  login: document.getElementById('adminLogin'),
  dashboard: document.getElementById('adminDashboard'),
  loginForm: document.getElementById('loginForm'),
  loginMsg: document.getElementById('loginMsg'),
  pendingTable: document.getElementById('pendingTable'),
  allTable: document.getElementById('allTable'),
  codesTable: document.getElementById('codesTable'),
  statPending: document.getElementById('adminStatPending'),
  statApproved: document.getElementById('adminStatApproved'),
  statRejected: document.getElementById('adminStatRejected'),
  genForm: document.getElementById('generateCodeForm'),
  genMsg: document.getElementById('genMsg'),
};

function showAdminTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');
  document.getElementById('tabPending').style.display = tab === 'pending' ? 'block' : 'none';
  document.getElementById('tabAll').style.display = tab === 'all' ? 'block' : 'none';
  document.getElementById('tabCodes').style.display = tab === 'codes' ? 'block' : 'none';
  if (tab === 'pending') loadPending();
  else if (tab === 'all') loadAll();
  else if (tab === 'codes') loadCodes();
}

async function initAdmin() {
  const { data } = await supabaseClient.auth.getSession();
  if (data.session) {
    adminUser = data.session.user;
    showDashboard();
  }
}

async function handleLogin(e) {
  e.preventDefault();
  els.loginMsg.textContent = '';
  const fd = new FormData(e.target);
  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: fd.get('username'),
    password: fd.get('password'),
  });
  if (error) {
    els.loginMsg.textContent = 'بيانات دخول غير صحيحة: ' + error.message;
    els.loginMsg.className = 'msg error';
    return;
  }
  adminUser = data.user;
  showDashboard();
}

function showDashboard() {
  els.login.style.display = 'none';
  els.dashboard.style.display = 'block';
  loadStats();
  loadPending();
}

function logout() {
  supabaseClient.auth.signOut();
  adminUser = null;
  els.login.style.display = 'block';
  els.dashboard.style.display = 'none';
  els.loginForm.reset();
}

async function loadStats() {
  const { data } = await supabaseClient.from('questions').select('status');
  const list = data || [];
  els.statPending.textContent = list.filter(q => q.status === 'pending').length;
  els.statApproved.textContent = list.filter(q => q.status === 'approved').length;
  els.statRejected.textContent = list.filter(q => q.status === 'rejected').length;
}

async function loadPending() {
  const { data } = await supabaseClient
    .from('questions')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  renderTable(els.pendingTable, data || [], true);
}

async function loadAll() {
  const { data } = await supabaseClient
    .from('questions')
    .select('*')
    .order('created_at', { ascending: false });
  renderTable(els.allTable, data || [], false);
}

async function loadCodes() {
  const { data } = await supabaseClient
    .from('access_codes')
    .select('*')
    .order('created_at', { ascending: false });
  renderCodesTable(els.codesTable, data || []);
}

function renderTable(wrap, rows, withActions) {
  if (!rows || rows.length === 0) {
    wrap.innerHTML = '<div class="empty-state" style="padding:20px;text-align:center;">لا توجد أسئلة.</div>';
    return;
  }
  let html = `<table><thead><tr><th>#</th><th>الدكتور</th><th>المادة</th><th>السنة/الفصل</th><th>العنوان</th><th>الرافع</th><th>الحالة</th>${withActions ? '<th>الإجراء</th>' : ''}</tr></thead><tbody>`;
  rows.forEach((q, i) => {
    const statusClass = `status-${q.status}`;
    const actions = withActions
      ? `<td class="admin-actions"><button class="btn btn-success btn-sm" onclick="approve('${q.id}')">موافقة</button> <button class="btn btn-danger btn-sm" onclick="reject('${q.id}')">رفض</button></td>`
      : '';
    html += `<tr><td>${i+1}</td><td>${escapeHtml(q.doctor)}</td><td>${escapeHtml(q.subject)}</td><td>${escapeHtml(q.year)}</td><td>${escapeHtml(q.title)}</td><td>${escapeHtml(q.uploader_name || '-')}</td><td><span class="status-badge ${statusClass}">${q.status === 'pending' ? 'انتظار' : q.status === 'approved' ? 'معتمد' : 'مرفوض'}</span></td>${actions}</tr>`;
  });
  html += `</tbody></table>`;
  wrap.innerHTML = html;
}

function renderCodesTable(wrap, rows) {
  if (!rows || rows.length === 0) {
    wrap.innerHTML = '<div class="empty-state" style="padding:20px;text-align:center;">لا توجد رموز.</div>';
    return;
  }
  let html = `<table><thead><tr><th>#</th><th>الرمز</th><th>عدد الاستخدامات</th><th>الأقصى</th><th>الحالة</th><th>انتهاء الصلاحية</th><th>تاريخ الإنشاء</th><th>الإجراء</th></tr></thead><tbody>`;
  rows.forEach((c, i) => {
    const isActive = c.is_active ? 'نشط' : 'معطل';
    const activeClass = c.is_active ? 'status-approved' : 'status-rejected';
    const used = c.used_count || 0;
    const max = c.max_uses || 0;
    const expired = c.expires_at && new Date(c.expires_at) < new Date();
    const statusText = expired ? 'منتهي الصلاحية' : (c.is_active ? 'نشط' : 'معطل');
    const statusClass = expired ? 'status-rejected' : (c.is_active ? 'status-approved' : 'status-pending');
    const expires = c.expires_at ? new Date(c.expires_at).toLocaleString('ar-SA') : '-';
    const created = c.created_at ? new Date(c.created_at).toLocaleString('ar-SA') : '-';
    const toggleLabel = c.is_active ? 'تعطيل' : 'تفعيل';
    const toggleClass = c.is_active ? 'btn-danger' : 'btn-success';
    html += `
      <tr>
        <td>${i+1}</td>
        <td>${escapeHtml(c.code)}</td>
        <td>${used}</td>
        <td>${max}</td>
        <td><span class="status-badge ${statusClass}">${statusText}</span></td>
        <td>${expires}</td>
        <td>${created}</td>
        <td class="admin-actions">
          <button class="btn ${toggleClass} btn-sm" onclick="toggleCode('${c.id}', ${!c.is_active})">${toggleLabel}</button>
          <button class="btn btn-outline btn-sm" onclick="deleteCode('${c.id}')">حذف</button>
        </td>
      </tr>
    `;
  });
  html += `</tbody></table>`;
  wrap.innerHTML = html;
}

async function approve(id) {
  const { error } = await supabaseClient.from('questions').update({ status: 'approved' }).eq('id', id);
  if (error) { alert('فشل الموافقة: ' + error.message); return; }
  loadStats();
  loadPending();
}

async function reject(id) {
  if (!confirm('هل أنت متأكد برفض هذا السؤال؟')) return;
  const { error } = await supabaseClient.from('questions').update({ status: 'rejected' }).eq('id', id);
  if (error) { alert('فشل الرفض: ' + error.message); return; }
  loadStats();
  loadPending();
}

async function generateCode(e) {
  e.preventDefault();
  els.genMsg.textContent = '';
  const fd = new FormData(e.target);
  let code = fd.get('code')?.trim() || '';
  if (!code) {
    code = Math.random().toString(36).slice(2, 8).toUpperCase();
  }
  const max_uses = parseInt(fd.get('max_uses')) || 1;
  const expires_at = fd.get('expires_at') || null;

  const { data, error } = await supabaseClient
    .from('access_codes')
    .insert([{ code, max_uses, used_count: 0, is_active: true, expires_at, created_by: adminUser?.email || 'admin' }]);

  if (error) {
    els.genMsg.textContent = 'فشل توليد الرمز: ' + error.message;
    els.genMsg.className = 'msg error';
    return;
  }
  els.genMsg.textContent = `تم توليد الرمز: ${code}`;
  els.genMsg.className = 'msg success';
  e.target.reset();
  loadCodes();
}

async function toggleCode(id, isActive) {
  const { error } = await supabaseClient.from('access_codes').update({ is_active }).eq('id', id);
  if (error) { alert('فشل تحديث الرمز: ' + error.message); return; }
  loadCodes();
}

async function deleteCode(id) {
  if (!confirm('هل أنت متأكد بحذف هذا الرمز؟')) return;
  const { error } = await supabaseClient.from('access_codes').delete().eq('id', id);
  if (error) { alert('فشل حذف الرمز: ' + error.message); return; }
  loadCodes();
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

els.loginForm.addEventListener('submit', handleLogin);
if (els.genForm) els.genForm.addEventListener('submit', generateCode);
initAdmin();

window.showAdminTab = showAdminTab;
window.logout = logout;
window.approve = approve;
window.reject = reject;
window.toggleCode = toggleCode;
window.deleteCode = deleteCode;
