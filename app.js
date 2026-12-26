let currentPage = 1;
const perPage = 12;
let allQuestions = [];
let filters = { doctor: '', subject: '', year: '', search: '' };

const els = {
  grid: document.getElementById('questionsGrid'),
  empty: document.getElementById('emptyState'),
  pag: document.getElementById('pagination'),
  pageInfo: document.getElementById('pageInfo'),
  btnPrev: document.getElementById('btnPrev'),
  btnNext: document.getElementById('btnNext'),
  selDoctor: document.getElementById('filterDoctor'),
  selSubject: document.getElementById('filterSubject'),
  selYear: document.getElementById('filterYear'),
  inpSearch: document.getElementById('searchInput'),
  statTotal: document.getElementById('statTotal'),
  statApproved: document.getElementById('statApproved'),
  statDoctors: document.getElementById('statDoctors'),
  statSubjects: document.getElementById('statSubjects'),
  uploadForm: document.getElementById('uploadForm'),
  uploadMsg: document.getElementById('uploadMsg'),
  codeGate: document.getElementById('codeGate'),
  codeInput: document.getElementById('accessCodeInput'),
  gateMsg: document.getElementById('gateMsg'),
};

function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  window.scrollTo(0, 0);
  if (id === 'home') initHome();
}

function setupMobileToggle() {
  const toggle = document.getElementById('mobileToggle');
  const links = document.querySelector('.nav-links');
  if (!toggle || !links) return;
  toggle.addEventListener('click', () => {
    links.classList.toggle('active');
  });
}

function hasAccess() {
  return sessionStorage.getItem('access_granted') === 'true';
}

function grantAccess() {
  sessionStorage.setItem('access_granted', 'true');
  if (els.codeGate) els.codeGate.classList.add('hidden');
  document.querySelectorAll('.page-section').forEach(p => p.style.display = 'block');
  initHome();
}

async function validateAccessCode() {
  if (!els.codeInput || !els.gateMsg) return;
  const code = els.codeInput.value.trim();
  if (!code) {
    els.gateMsg.textContent = 'يرجى إدخال الرمز';
    els.gateMsg.className = 'msg error';
    return;
  }
  els.gateMsg.textContent = '';
  try {
    const { data, error } = await supabaseClient
      .from('access_codes')
      .select('*')
      .eq('code', code)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      els.gateMsg.textContent = 'الرمز غير صحيح أو غير صالح';
      els.gateMsg.className = 'msg error';
      return;
    }
    if (!data.is_active) {
      els.gateMsg.textContent = 'الرمز معطل';
      els.gateMsg.className = 'msg error';
      return;
    }
    if (data.used_count >= data.max_uses) {
      els.gateMsg.textContent = 'انتهت صلاحية استخدام الرمز';
      els.gateMsg.className = 'msg error';
      return;
    }
    if (data.expires_at && new Date(data.expires_at) < new Date()) {
      els.gateMsg.textContent = 'انتهت صلاحية الرمز';
      els.gateMsg.className = 'msg error';
      return;
    }

    const { error: upErr } = await supabaseClient
      .from('access_codes')
      .update({ used_count: data.used_count + 1 })
      .eq('id', data.id);
    if (upErr) throw upErr;

    grantAccess();
  } catch (err) {
    console.error(err);
    els.gateMsg.textContent = 'حدث خطأ أثناء التحقق من الرمز';
    els.gateMsg.className = 'msg error';
  }
}

if (els.codeInput) {
  els.codeInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') validateAccessCode();
  });
}

async function initHome() {
  if (!hasAccess()) {
    if (els.codeGate) els.codeGate.classList.remove('hidden');
    document.querySelectorAll('.page-section').forEach(p => p.style.display = 'none');
    return;
  }
  if (els.codeGate) els.codeGate.classList.add('hidden');
  await loadFilters();
  await loadQuestions();
  setupUploadForm();
  setupMobileToggle();
}

async function loadFilters() {
  try {
    const { data } = await supabaseClient
      .from('questions')
      .select('doctor, subject, year')
      .eq('status', 'approved');

    const doctors = [...new Set((data || []).map(q => q.doctor).filter(Boolean))].sort();
    const subjects = [...new Set((data || []).map(q => q.subject).filter(Boolean))].sort();
    const years = [...new Set((data || []).map(q => q.year).filter(Boolean))].sort();

    els.selDoctor.innerHTML = '<option value="">كل الأطباء</option>' + doctors.map(d => `<option>${escapeHtml(d)}</option>`).join('');
    els.selSubject.innerHTML = '<option value="">كل المواد</option>' + subjects.map(s => `<option>${escapeHtml(s)}</option>`).join('');
    els.selYear.innerHTML = '<option value="">كل السنوات/الفصول</option>' + years.map(y => `<option>${escapeHtml(y)}</option>`).join('');
  } catch (err) {
    console.error('Failed to load filters', err);
  }
}

async function loadQuestions() {
  try {
    let query = supabaseClient
      .from('questions')
      .select('*')
      .eq('status', 'approved')
      .order('created_at', { ascending: false });

    if (filters.doctor) query = query.eq('doctor', filters.doctor);
    if (filters.subject) query = query.eq('subject', filters.subject);
    if (filters.year) query = query.eq('year', filters.year);

    const { data, error } = await query;
    if (error) throw error;

    let list = data || [];
    if (filters.search) {
      const term = filters.search.toLowerCase();
      list = list.filter(q =>
        (q.title || '').toLowerCase().includes(term) ||
        (q.subject || '').toLowerCase().includes(term) ||
        (q.doctor || '').toLowerCase().includes(term) ||
        (q.description || '').toLowerCase().includes(term)
      );
    }

    allQuestions = list;
    currentPage = 1;
    renderQuestions();
    updateStats();
  } catch (err) {
    console.error('Failed to load questions', err);
    els.grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;text-align:center;color:#dc2626;padding:40px;">فشل تحميل الأسئلة. يرجى التحقق من إعدادات Supabase.</div>';
    els.empty.style.display = 'none';
    els.pag.style.display = 'none';
  }
}

function applyFilters() {
  filters.doctor = els.selDoctor.value;
  filters.subject = els.selSubject.value;
  filters.year = els.selYear.value;
  filters.search = els.inpSearch.value.trim();
  loadQuestions();
}

function clearFilters() {
  els.selDoctor.value = '';
  els.selSubject.value = '';
  els.selYear.value = '';
  els.inpSearch.value = '';
  filters = { doctor: '', subject: '', year: '', search: '' };
  loadQuestions();
}

function changePage(delta) {
  currentPage += delta;
  renderQuestions();
}

function renderQuestions() {
  const total = allQuestions.length;
  const totalPages = Math.ceil(total / perPage) || 1;
  if (currentPage < 1) currentPage = 1;
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * perPage;
  const pageItems = allQuestions.slice(start, start + perPage);

  els.grid.innerHTML = '';
  if (total === 0) {
    els.empty.style.display = 'block';
    els.pag.style.display = 'none';
  } else {
    els.empty.style.display = 'none';
    pageItems.forEach(q => els.grid.appendChild(createCard(q)));
    els.pag.style.display = 'flex';
    els.pageInfo.textContent = `الصفحة ${currentPage} من ${totalPages}`;
    els.btnPrev.disabled = currentPage === 1;
    els.btnNext.disabled = currentPage === totalPages;
  }
}

function createCard(q) {
  const div = document.createElement('div');
  div.className = 'q-card';
  const fileHtml = q.file_url ? `<a href="${q.file_url}" target="_blank" class="q-file">عرض الملف المرفق</a>` : '';
  const descHtml = q.description ? `<div class="q-desc">${escapeHtml(q.description)}</div>` : '';
  const uploaderHtml = q.uploader_name ? `<div class="q-meta"><span>رافع السؤال: ${escapeHtml(q.uploader_name)}</span></div>` : '';
  div.innerHTML = `
    <div class="q-meta"><span>${escapeHtml(q.doctor)}</span><span>${escapeHtml(q.subject)}</span><span>${escapeHtml(q.year)}</span></div>
    <div class="q-title">${escapeHtml(q.title)}</div>
    ${descHtml}
    ${uploaderHtml}
    ${fileHtml}
  `;
  return div;
}

function updateStats() {
  const doctors = new Set(allQuestions.map(q => q.doctor).filter(Boolean));
  const subjects = new Set(allQuestions.map(q => q.subject).filter(Boolean));
  els.statTotal.textContent = allQuestions.length;
  els.statApproved.textContent = allQuestions.length;
  els.statDoctors.textContent = doctors.size;
  els.statSubjects.textContent = subjects.size;
}

function setupUploadForm() {
  const form = els.uploadForm;
  const msg = els.uploadMsg;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    msg.className = 'msg';

    const formData = new FormData(form);
    const file = formData.get('file');

    let fileUrl = null;
    let fileName = null;

    if (file && file.size > 0) {
      const ext = file.name.split('.').pop();
      fileName = `${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
      const { data: uploadData, error: upErr } = await supabaseClient.storage
        .from('question-files')
        .upload(fileName, file);

      if (upErr) {
        msg.textContent = 'فشل رفع الملف: ' + upErr.message;
        msg.className = 'msg error';
        return;
      }
      const { data: urlData } = supabaseClient.storage.from('question-files').getPublicUrl(fileName);
      fileUrl = urlData.publicUrl;
    }

    const payload = {
      doctor: formData.get('doctor'),
      subject: formData.get('subject'),
      year: formData.get('year'),
      title: formData.get('title'),
      description: formData.get('description') || null,
      file_url: fileUrl,
      file_name: fileName,
      uploader_name: formData.get('uploader') || null,
      status: 'pending',
    };

    const { error } = await supabaseClient.from('questions').insert([payload]);
    if (error) {
      msg.textContent = 'فشل إرسال السؤال: ' + error.message;
      msg.className = 'msg error';
      return;
    }

    msg.textContent = 'تم إرسال السؤال بنجاح وسيتم مراجعته من قبل المشرف.';
    msg.className = 'msg success';
    form.reset();
    setTimeout(() => showPage('home'), 1500);
  });
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

initHome();
