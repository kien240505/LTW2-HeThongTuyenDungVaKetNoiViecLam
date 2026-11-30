/**
 * CareerVibe - Recruiter Portal Controller
 * Dành riêng cho Nhà tuyển dụng / Doanh nghiệp
 */

const recruiterState = {
    token: localStorage.getItem('careervibe_token') || '',
    user: null,
    currentTab: 'overview',
    jobs: [],
    applications: [],
    categories: [],
    companies: [],
    myCompany: null
};

// API Fetch Helper
async function recruiterFetch(url, options = {}) {
    options.headers = options.headers || {};
    if (recruiterState.token) {
        options.headers['Authorization'] = `Bearer ${recruiterState.token}`;
    }
    if (!(options.body instanceof FormData) && !options.headers['Content-Type']) {
        options.headers['Content-Type'] = 'application/json';
    }

    try {
        const res = await fetch(url, options);
        if (res.status === 204) return null;
        const data = await res.json();
        if (!res.ok) {
            let errorMsg = data.message || data.detail;
            if (!errorMsg && data.errors) {
                const errList = [];
                for (const key in data.errors) {
                    if (Array.isArray(data.errors[key])) {
                        errList.push(...data.errors[key]);
                    } else {
                        errList.push(data.errors[key]);
                    }
                }
                errorMsg = errList.join('; ');
            }
            if (!errorMsg && data.title) {
                errorMsg = data.title;
            }
            throw new Error(errorMsg || `Lỗi ${res.status}: Thao tác thất bại`);
        }
        return data;
    } catch (err) {
        console.error("Recruiter API Error:", err);
        throw err;
    }
}

// Toast Notification
function recruiterToast(msg, type = 'success') {
    const box = document.getElementById('recruiterToastContainer');
    if (!box) return;

    const toast = document.createElement('div');
    toast.style.cssText = `
        background: #fff;
        padding: 12px 18px;
        border-radius: 8px;
        box-shadow: 0 10px 25px rgba(0,0,0,0.15);
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 0.88rem;
        font-weight: 600;
        border-left: 4px solid ${type === 'success' ? '#10b981' : '#f43f5e'};
        animation: fadeIn 0.25s ease;
    `;
    const icon = type === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation';
    const iconColor = type === 'success' ? '#10b981' : '#f43f5e';
    toast.innerHTML = `<i class="fa-solid ${icon}" style="color:${iconColor}; font-size:1.1rem;"></i> <span>${escapeHtml(msg)}</span>`;

    box.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-10px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// Initialize Recruiter Portal
document.addEventListener('DOMContentLoaded', () => {
    if (!checkRecruiterAuth()) return;
    initTabNavigation();
    loadCategories();
    loadOverviewData();
});

// Authentication & Permission Guard
function checkRecruiterAuth() {
    try {
        const savedToken = localStorage.getItem('careervibe_token');
        const savedUser = localStorage.getItem('careervibe_user');

        if (!savedToken || !savedUser) {
            openRecruiterLoginModal();
            return false;
        }

        recruiterState.token = savedToken;
        recruiterState.user = JSON.parse(savedUser);

        const role = (recruiterState.user.role || '').toLowerCase();
        if (role === 'candidate') {
            openRecruiterLoginModal("Tài khoản hiện tại là Ứng viên. Vui lòng đăng nhập tài khoản Nhà tuyển dụng để truy cập.");
            return false;
        }

        closeRecruiterLoginModal();

        // Set UI Header
        const headerName = document.getElementById('recruiterHeaderName');
        if (headerName) {
            headerName.textContent = `${recruiterState.user.username} (Nhà tuyển dụng)`;
        }
        const avatarLetter = document.getElementById('recruiterAvatarLetter');
        if (avatarLetter) {
            avatarLetter.textContent = (recruiterState.user.username || 'HR')[0].toUpperCase();
        }

        // Sync dropdown selector
        const sel = document.getElementById('quickRecruiterSelector');
        if (sel) {
            const u = recruiterState.user.username;
            if (u) sel.value = u;
        }

        return true;
    } catch (e) {
        console.error("Auth check failed", e);
        openRecruiterLoginModal();
        return false;
    }
}

function openRecruiterLoginModal(msg = '') {
    const modal = document.getElementById('recruiterLoginModal');
    if (modal) modal.classList.add('active');
    const errBox = document.getElementById('recruiterLoginError');
    if (errBox) {
        if (msg) {
            errBox.textContent = msg;
            errBox.style.display = 'block';
        } else {
            errBox.style.display = 'none';
        }
    }
}

function closeRecruiterLoginModal() {
    const modal = document.getElementById('recruiterLoginModal');
    if (modal) modal.classList.remove('active');
}

async function handleRecruiterLoginSubmit(e) {
    if (e) e.preventDefault();
    const login = document.getElementById('recLoginInput').value.trim();
    const password = document.getElementById('recPassInput').value;
    const errBox = document.getElementById('recruiterLoginError');

    try {
        if (errBox) errBox.style.display = 'none';
        const res = await fetch('/api/Users/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ usernameOrEmail: login, password: password })
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.message || data.detail || "Đăng nhập thất bại.");
        }

        localStorage.setItem('careervibe_token', data.accessToken);
        localStorage.setItem('careervibe_user', JSON.stringify(data.user));

        recruiterState.token = data.accessToken;
        recruiterState.user = data.user;

        const role = (data.user.role || '').toLowerCase();
        if (role === 'admin') {
            recruiterToast(`Tài khoản Quản trị viên (${data.user.username})! Đang chuyển đến Trang Quản trị...`);
            setTimeout(() => {
                window.location.href = 'admin.html';
            }, 600);
            return;
        }

        if (role === 'candidate') {
            recruiterToast(`Tài khoản Ứng viên (${data.user.username})! Đang chuyển về Trang chủ tìm việc...`);
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 600);
            return;
        }

        closeRecruiterLoginModal();
        checkRecruiterAuth();
        initTabNavigation();
        loadCategories();
        loadOverviewData();
        recruiterToast(`Đăng nhập thành công với tài khoản Nhà tuyển dụng ${data.user.username}!`);
    } catch (err) {
        if (errBox) {
            errBox.textContent = err.message;
            errBox.style.display = 'block';
        }
    }
}

async function quickLoginRecruiter(username, password = '123456') {
    document.getElementById('recLoginInput').value = username;
    document.getElementById('recPassInput').value = password;
    await handleRecruiterLoginSubmit(null);
}

async function switchRecruiterAccount(username) {
    if (!username) return;
    await quickLoginRecruiter(username, '123456');
}

function recruiterLogout() {
    localStorage.removeItem('careervibe_token');
    localStorage.removeItem('careervibe_user');
    window.location.href = 'index.html';
}

// Tab Navigation
function initTabNavigation() {
    const items = document.querySelectorAll('.sidebar-item[data-tab]');
    items.forEach(item => {
        item.addEventListener('click', () => {
            const tab = item.getAttribute('data-tab');
            switchTab(tab);
        });
    });
}

function switchTab(tab) {
    recruiterState.currentTab = tab;

    // Update active state in sidebar
    document.querySelectorAll('.sidebar-item[data-tab]').forEach(el => {
        el.classList.toggle('active', el.getAttribute('data-tab') === tab);
    });

    // Update view visibility
    document.querySelectorAll('.admin-view').forEach(view => {
        view.style.display = 'none';
    });
    const targetView = document.getElementById(`view-${tab}`);
    if (targetView) targetView.style.display = 'block';

    // Update topbar title
    const titles = {
        'overview': 'Tổng quan Tuyển dụng',
        'jobs': 'Tin Tuyển Dụng Của Tôi',
        'applications': 'Hồ Sơ Ứng Viên Nộp',
        'talent-pool': 'Kho Ứng Viên Tiềm Năng (CV Search)',
        'company': 'Hồ Sơ Doanh Nghiệp Tuyển Dụng'
    };
    document.getElementById('recruiterPageTitle').textContent = titles[tab] || 'Kênh Tuyển Dụng';

    // Trigger tab loaders
    if (tab === 'overview') loadOverviewData();
    if (tab === 'jobs') loadRecruiterJobs();
    if (tab === 'applications') loadRecruiterApplications();
    if (tab === 'talent-pool') loadTalentPool();
    if (tab === 'company') loadCompanyProfile();
}

// Load Categories for Select
async function loadCategories() {
    try {
        const cats = await recruiterFetch('/api/Jobs/categories');
        recruiterState.categories = cats || [];
        const select = document.getElementById('recJobCategory');
        if (select) {
            select.innerHTML = '<option value="">-- Chọn ngành nghề --</option>' +
                recruiterState.categories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
        }
    } catch (err) {
        console.error("Failed to load categories", err);
    }
}

// ==========================================================================
// 1. Overview Dashboard
// ==========================================================================
async function loadOverviewData() {
    try {
        await loadCompanyProfile();
        const [jobs, apps] = await Promise.all([
            recruiterFetch('/api/Jobs/my'),
            recruiterFetch('/api/Applications/recruiter')
        ]);

        recruiterState.jobs = jobs || [];
        recruiterState.applications = apps || [];

        // Calculate stats
        const activeJobsCount = recruiterState.jobs.filter(j => j.isActive).length;
        const totalApps = recruiterState.applications.length;
        const pendingApps = recruiterState.applications.filter(a => a.status === 0 || a.status === 'Submitted' || a.status === 'Pending').length;
        const interviewApps = recruiterState.applications.filter(a => a.status === 2 || a.status === 'Interview').length;

        document.getElementById('statMyJobs').textContent = activeJobsCount;
        document.getElementById('statTotalApps').textContent = totalApps;
        document.getElementById('statPendingApps').textContent = pendingApps;
        document.getElementById('statInterviewApps').textContent = interviewApps;

        // Render Recent Jobs in Overview
        const jobsTbody = document.getElementById('overviewRecentJobs');
        if (jobsTbody) {
            const recent = recruiterState.jobs.slice(0, 5);
            if (recent.length === 0) {
                jobsTbody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:15px; color:#64748b;">Chưa có tin tuyển dụng nào của công ty bạn.</td></tr>';
            } else {
                jobsTbody.innerHTML = recent.map(j => `
                    <tr>
                        <td><strong>${escapeHtml(j.title)}</strong></td>
                        <td>${escapeHtml(j.location || 'N/A')}</td>
                        <td><span class="badge ${j.isActive ? 'badge-active' : 'badge-inactive'}">${j.isActive ? 'Đang tuyển' : 'Tạm dừng'}</span></td>
                    </tr>
                `).join('');
            }
        }

        // Render Recent Applications in Overview
        const appsTbody = document.getElementById('overviewRecentApps');
        if (appsTbody) {
            const recent = recruiterState.applications.slice(0, 5);
            if (recent.length === 0) {
                appsTbody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:15px; color:#64748b;">Chưa có ứng viên nào nộp hồ sơ vào công ty bạn.</td></tr>';
            } else {
                appsTbody.innerHTML = recent.map(a => `
                    <tr>
                        <td><strong>${escapeHtml(a.candidateName || 'Ứng viên')}</strong></td>
                        <td>${escapeHtml(a.jobTitle || 'N/A')}</td>
                        <td>${renderStatusBadge(a.status, a.statusName)}</td>
                    </tr>
                `).join('');
            }
        }
    } catch (err) {
        console.error("Error loading overview data", err);
    }
}

// Status Badge Helper
function renderStatusBadge(status, statusName) {
    const s = String(statusName || status || '').toLowerCase();
    if (s === '0' || s === 'submitted' || s === 'pending' || s === 'mới nộp' || s === 'đã nộp') {
        return '<span class="badge" style="background:#fef3c7; color:#92400e; font-weight:700;"><i class="fa-solid fa-clock"></i> Mới nộp</span>';
    }
    if (s === '1' || s === 'reviewed' || s === 'reviewing' || s === 'approved' || s === 'đã xem hồ sơ' || s === 'đã xem') {
        return '<span class="badge" style="background:#e0f2fe; color:#0369a1; font-weight:700;"><i class="fa-solid fa-eye"></i> Đã xem hồ sơ</span>';
    }
    if (s === '2' || s === 'interview' || s === 'phỏng vấn') {
        return '<span class="badge" style="background:#ede9fe; color:#6d28d9; font-weight:700;"><i class="fa-solid fa-calendar-check"></i> Mời phỏng vấn</span>';
    }
    if (s === '3' || s === 'offered' || s === 'trúng tuyển') {
        return '<span class="badge" style="background:#dcfce7; color:#15803d; font-weight:700;"><i class="fa-solid fa-trophy"></i> Trúng tuyển</span>';
    }
    if (s === '4' || s === 'rejected' || s === 'từ chối') {
        return '<span class="badge" style="background:#ffe4e6; color:#be123c; font-weight:700;"><i class="fa-solid fa-ban"></i> Từ chối</span>';
    }
    return `<span class="badge">${escapeHtml(statusName || status)}</span>`;
}

// ==========================================================================
// 2. Jobs Management
// ==========================================================================
async function loadRecruiterJobs() {
    const tbody = document.getElementById('recruiterJobsTableBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải danh sách tin tuyển dụng của công ty bạn...</td></tr>';

    try {
        const jobs = await recruiterFetch('/api/Jobs/my');
        recruiterState.jobs = jobs || [];
        renderRecruiterJobsTable(recruiterState.jobs);
    } catch (err) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="7" style="color:#ef4444; text-align:center;">Lỗi: ${err.message}</td></tr>`;
    }
}

function renderRecruiterJobsTable(jobs) {
    const tbody = document.getElementById('recruiterJobsTableBody');
    if (!tbody) return;

    if (!jobs || jobs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px; color:#64748b;">Công ty bạn chưa có tin tuyển dụng nào. Hãy nhấn "Đăng tin tuyển dụng" để tạo tin đầu tiên!</td></tr>';
        return;
    }

    tbody.innerHTML = jobs.map(j => {
        const salaryText = (j.salaryMin && j.salaryMax)
            ? `${Math.round(j.salaryMin / 1000000)} - ${Math.round(j.salaryMax / 1000000)} Triệu`
            : (j.salary ? `${Math.round(j.salary / 1000000)} Triệu` : 'Thỏa thuận');

        const deadlineText = j.deadline ? new Date(j.deadline).toLocaleDateString('vi-VN') : 'Không giới hạn';

        return `
            <tr>
                <td>#${j.id}</td>
                <td>
                    <div style="font-weight:700; color:#0f172a;">${escapeHtml(j.title)}</div>
                    <div style="font-size:0.75rem; color:#64748b;">${escapeHtml(j.companyName || 'Công ty của bạn')} • ${escapeHtml(j.categoryName || 'Chung')}</div>
                </td>
                <td style="font-weight:600; color:#059669;">${salaryText}</td>
                <td>${escapeHtml(j.location || 'N/A')}</td>
                <td>${deadlineText}</td>
                <td>
                    <button onclick="toggleRecruiterJobActive(${j.id})" class="badge ${j.isActive ? 'badge-active' : 'badge-inactive'}" style="cursor:pointer; border:none;" title="Nhấn để Bật/Tắt tuyển">
                        ${j.isActive ? '<i class="fa-solid fa-check"></i> Đang tuyển' : '<i class="fa-solid fa-pause"></i> Tạm dừng'}
                    </button>
                </td>
                <td>
                    <div class="table-actions">
                        <button class="btn-action" title="Chỉnh sửa tin" onclick="editRecruiterJob(${j.id})">
                            <i class="fa-solid fa-pen-to-square" style="color:#4f46e5;"></i>
                        </button>
                        <button class="btn-action" title="Xóa tin tuyển dụng" onclick="deleteRecruiterJob(${j.id})">
                            <i class="fa-solid fa-trash" style="color:#f43f5e;"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function filterRecruiterJobs() {
    const q = (document.getElementById('recruiterJobSearch').value || '').toLowerCase();
    const filtered = recruiterState.jobs.filter(j => 
        (j.title || '').toLowerCase().includes(q) ||
        (j.location || '').toLowerCase().includes(q)
    );
    renderRecruiterJobsTable(filtered);
}

async function toggleRecruiterJobActive(id) {
    try {
        const res = await recruiterFetch(`/api/Jobs/${id}/toggle-active`, { method: 'PATCH' });
        recruiterToast(res.isActive ? "Đã bật tuyển dụng công việc này!" : "Đã tạm dừng nhận hồ sơ công việc này!");
        loadRecruiterJobs();
    } catch (err) {
        recruiterToast(err.message, 'error');
    }
}

async function deleteRecruiterJob(id) {
    if (!confirm(`Bạn có chắc chắn muốn xóa tin tuyển dụng #${id}? Dữ liệu ứng tuyển liên quan sẽ bị ảnh hưởng.`)) return;

    try {
        await recruiterFetch(`/api/Jobs/${id}`, { method: 'DELETE' });
        recruiterToast("Đã xóa tin tuyển dụng thành công!");
        loadRecruiterJobs();
    } catch (err) {
        recruiterToast("Xóa thất bại: " + err.message, 'error');
    }
}

// Modal Job Add/Edit
function openRecruiterJobModal(id = null) {
    // Check if company is created
    if (!recruiterState.myCompany || !recruiterState.myCompany.name) {
        alert("Bạn chưa thiết lập thông tin công ty! Vui lòng vào mục 'Hồ sơ Doanh nghiệp' điền thông tin công ty trước khi đăng tin.");
        switchTab('company');
        return;
    }

    const modal = document.getElementById('recruiterJobModal');
    const form = document.getElementById('recruiterJobModalForm');
    form.reset();

    const titleEl = document.getElementById('recruiterJobModalTitle');
    document.getElementById('recJobId').value = '';

    const compInput = document.getElementById('recJobCompanyName');
    compInput.value = recruiterState.myCompany.name;
    compInput.readOnly = true;
    compInput.style.background = '#f8fafc';

    if (!id) {
        titleEl.textContent = 'Đăng tin tuyển dụng mới';
        // Default deadline: 30 days later
        const nextMonth = new Date();
        nextMonth.setDate(nextMonth.getDate() + 30);
        document.getElementById('recJobDeadline').value = nextMonth.toISOString().split('T')[0];
    } else {
        titleEl.textContent = `Chỉnh sửa tin tuyển dụng #${id}`;
        document.getElementById('recJobId').value = id;
        const job = recruiterState.jobs.find(j => j.id === id);
        if (job) {
            document.getElementById('recJobTitle').value = job.title || '';
            document.getElementById('recJobCategory').value = job.categoryId || '';
            document.getElementById('recJobLocation').value = job.location || '';
            document.getElementById('recJobType').value = job.jobType || 'Full-time';
            document.getElementById('recJobSalaryMin').value = job.salaryMin || '';
            document.getElementById('recJobSalaryMax').value = job.salaryMax || '';
            document.getElementById('recJobExp').value = job.experienceLevel || 'Không yêu cầu';
            if (job.deadline) {
                document.getElementById('recJobDeadline').value = job.deadline.split('T')[0];
            }
            document.getElementById('recJobDesc').value = job.description || '';
            document.getElementById('recJobReq').value = job.requirements || '';
            document.getElementById('recJobBenefits').value = job.benefits || '';
        }
    }

    modal.classList.add('active');
}

function closeRecruiterModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.remove('active');
}

function editRecruiterJob(id) {
    openRecruiterJobModal(id);
}

async function handleRecruiterJobSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('recJobId').value;
    const title = document.getElementById('recJobTitle').value.trim();
    const companyName = recruiterState.myCompany?.name || document.getElementById('recJobCompanyName').value.trim();
    const companyId = recruiterState.myCompany?.id || null;
    const categoryId = parseInt(document.getElementById('recJobCategory').value) || 1;
    const location = document.getElementById('recJobLocation').value.trim();
    const jobType = document.getElementById('recJobType').value;
    const salaryMin = parseFloat(document.getElementById('recJobSalaryMin').value) || null;
    const salaryMax = parseFloat(document.getElementById('recJobSalaryMax').value) || null;
    const experienceLevel = document.getElementById('recJobExp').value;
    const deadline = document.getElementById('recJobDeadline').value ? new Date(document.getElementById('recJobDeadline').value).toISOString() : null;
    const description = document.getElementById('recJobDesc').value.trim();
    const requirements = document.getElementById('recJobReq').value.trim();
    const benefits = document.getElementById('recJobBenefits').value.trim();

    const payload = {
        title,
        companyName,
        companyId,
        categoryId,
        location,
        salary: salaryMax || salaryMin || 0,
        salaryMin,
        salaryMax,
        jobType,
        experienceLevel,
        deadline,
        description,
        requirements,
        benefits,
        isActive: true
    };

    try {
        if (!id) {
            await recruiterFetch('/api/Jobs', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            recruiterToast("Đăng tin tuyển dụng mới thành công!");
        } else {
            await recruiterFetch(`/api/Jobs/${id}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });
            recruiterToast("Cập nhật tin tuyển dụng thành công!");
        }

        closeRecruiterModal('recruiterJobModal');
        loadRecruiterJobs();
    } catch (err) {
        recruiterToast(err.message, 'error');
    }
}

// ==========================================================================
// 3. Applications Management
// ==========================================================================
async function loadRecruiterApplications() {
    const tbody = document.getElementById('recruiterAppsTableBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải danh sách hồ sơ ứng tuyển vào công ty bạn...</td></tr>';

    try {
        const apps = await recruiterFetch('/api/Applications/recruiter');
        recruiterState.applications = apps || [];
        renderRecruiterAppsTable(recruiterState.applications);
    } catch (err) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="7" style="color:#ef4444; text-align:center;">Lỗi: ${err.message}</td></tr>`;
    }
}

function renderRecruiterAppsTable(apps) {
    const tbody = document.getElementById('recruiterAppsTableBody');
    if (!tbody) return;

    const countBadge = document.getElementById('appCountBadge');
    if (countBadge) countBadge.textContent = `Tổng số: ${apps.length} hồ sơ`;

    if (!apps || apps.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px; color:#64748b;">Chưa có hồ sơ ứng tuyển nào.</td></tr>';
        return;
    }

    tbody.innerHTML = apps.map(a => {
        const dateStr = a.appliedAt ? new Date(a.appliedAt).toLocaleDateString('vi-VN') : 'N/A';
        const hasResume = a.resumeUrl && a.resumeUrl.trim().length > 0;
        const cvFileName = hasResume ? a.resumeUrl.split('/').pop().split('\\').pop() : 'Xem CV';

        return `
            <tr>
                <td>#${a.id}</td>
                <td>
                    <div style="font-weight:700; color:#0f172a;">${escapeHtml(a.candidateName || 'Ứng viên')}</div>
                    <div style="font-size:0.75rem; color:#64748b;">
                        ${a.candidateEmail ? `<i class="fa-solid fa-envelope"></i> ${escapeHtml(a.candidateEmail)}` : `ID: #${a.candidateId}`}
                        ${a.candidatePhone ? ` • <i class="fa-solid fa-phone"></i> ${escapeHtml(a.candidatePhone)}` : ''}
                    </div>
                </td>
                <td style="font-weight:600;">${escapeHtml(a.jobTitle || 'N/A')}</td>
                <td>${dateStr}</td>
                <td>
                    ${hasResume ? `
                        <a href="${escapeHtml(a.resumeUrl)}" target="_blank" class="badge" style="background:#e0f2fe; color:#0369a1; text-decoration:none; display:inline-flex; align-items:center; gap:6px; font-weight:700; padding:6px 10px; border-radius:6px; border:1px solid #bae6fd;" title="${escapeHtml(cvFileName)}">
                            <i class="fa-solid fa-file-pdf" style="color:#ef4444; font-size:0.95rem;"></i> ${escapeHtml(cvFileName)}
                        </a>
                    ` : '<span style="color:#94a3b8; font-size:0.8rem;">Chưa đính kèm</span>'}
                </td>
                <td>${renderStatusBadge(a.status, a.statusName)}</td>
                <td>
                    <div style="display:flex; gap:6px; align-items:center;">
                        <button class="btn-recruiter-primary" style="padding:4px 8px; font-size:0.75rem;" onclick="viewAppDetail(${a.id})" title="Xem chi tiết & Duyệt">
                            <i class="fa-solid fa-eye"></i> Chi tiết
                        </button>
                        <select onchange="changeAppStatus(${a.id}, this.value)" style="padding:4px 6px; border:1px solid #cbd5e1; border-radius:6px; font-size:0.75rem;">
                            <option value="">Chuyển trạng thái</option>
                            <option value="1">Đã xem (Reviewed)</option>
                            <option value="2">Mời phỏng vấn (Interview)</option>
                            <option value="3">Trúng tuyển (Offered)</option>
                            <option value="4">Từ chối (Rejected)</option>
                        </select>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function filterRecruiterApps() {
    const q = (document.getElementById('recruiterAppSearch').value || '').toLowerCase();
    const st = document.getElementById('filterAppStatus').value;

    const filtered = recruiterState.applications.filter(a => {
        const matchesQuery = (a.candidateName || '').toLowerCase().includes(q) ||
                             (a.jobTitle || '').toLowerCase().includes(q);
        
        let matchesStatus = true;
        if (st) {
            matchesStatus = String(a.status).toLowerCase() === st.toLowerCase();
        }
        return matchesQuery && matchesStatus;
    });

    renderRecruiterAppsTable(filtered);
}

async function changeAppStatus(appId, statusCode) {
    if (!statusCode) return;
    try {
        await recruiterFetch(`/api/Applications/${appId}/status`, {
            method: 'PUT',
            body: JSON.stringify({ status: parseInt(statusCode) })
        });
        recruiterToast("Đã cập nhật trạng thái hồ sơ ứng viên thành công!");
        loadRecruiterApplications();
    } catch (err) {
        recruiterToast("Cập nhật thất bại: " + err.message, 'error');
    }
}

function viewAppDetail(appId) {
    const app = recruiterState.applications.find(a => a.id === appId);
    if (!app) return;

    const body = document.getElementById('recruiterAppDetailBody');
    const dateStr = app.appliedAt ? new Date(app.appliedAt).toLocaleString('vi-VN') : 'N/A';
    const hasResume = app.resumeUrl && app.resumeUrl.trim().length > 0;
    const interviewVal = app.interviewDate ? new Date(app.interviewDate).toISOString().slice(0, 16) : '';
    const notesVal = app.notes || '';

    body.innerHTML = `
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:16px; margin-bottom:16px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
                <div>
                    <h4 style="font-size:1.1rem; font-weight:800; color:#0f172a;">${escapeHtml(app.candidateName || 'Ứng viên')}</h4>
                    <p style="font-size:0.85rem; color:#64748b;">Mã hồ sơ: #${app.id} • Nộp ngày: ${dateStr}</p>
                </div>
                <div>${renderStatusBadge(app.status, app.statusName)}</div>
            </div>
            <div style="font-size:0.9rem; margin-bottom:6px;"><strong>Vị trí ứng tuyển:</strong> ${escapeHtml(app.jobTitle || 'N/A')}</div>
            <div style="font-size:0.9rem; margin-bottom:6px;">
                <strong>Liên hệ ứng viên:</strong> 
                <span style="color:#0f172a;">${escapeHtml(app.candidateEmail || 'Chưa có email')}</span>
                ${app.candidatePhone ? ` • <span style="color:#0f172a;">${escapeHtml(app.candidatePhone)}</span>` : ''}
            </div>
            <div style="font-size:0.9rem;">
                <strong>Hồ sơ CV:</strong> 
                ${hasResume ? `
                    <a href="${escapeHtml(app.resumeUrl)}" target="_blank" style="color:#0284c7; font-weight:700; text-decoration:underline; display:inline-flex; align-items:center; gap:6px; margin-left:6px;">
                        <i class="fa-solid fa-file-pdf" style="color:#ef4444;"></i> ${escapeHtml(app.resumeUrl.split('/').pop().split('\\').pop())}
                    </a>
                ` : '<span style="color:#64748b;">Ứng viên không đính kèm file CV</span>'}
            </div>
        </div>

        <div style="margin-bottom:16px;">
            <label style="font-size:0.85rem; font-weight:700; display:block; margin-bottom:4px; color:#475569;">Thư giới thiệu của ứng viên (Cover Letter):</label>
            <div style="background:#fff; border:1px solid #e2e8f0; border-radius:8px; padding:12px; font-size:0.9rem; line-height:1.6; white-space:pre-wrap; color:#334155; min-height:60px;">
                ${escapeHtml(app.coverLetter || 'Không có thư giới thiệu kèm theo.')}
            </div>
        </div>

        <!-- ATS Process Controls: Status + Interview Date + Internal Notes -->
        <div style="background:#f0f9ff; border:1px solid #bae6fd; border-radius:10px; padding:16px; margin-bottom:16px;">
            <h4 style="font-size:0.95rem; font-weight:800; color:#0369a1; margin-bottom:12px; display:flex; align-items:center; gap:6px;">
                <i class="fa-solid fa-calendar-check"></i> Quy trình ATS & Lịch phỏng vấn
            </h4>
            
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:12px;">
                <div>
                    <label style="display:block; font-size:0.8rem; font-weight:700; margin-bottom:4px; color:#334155;">Cập nhật trạng thái vòng tuyển:</label>
                    <select id="modalAppStatus" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:0.85rem; font-weight:600;">
                        <option value="0" ${app.status === 0 || app.status === 'Submitted' ? 'selected' : ''}>Mới nộp (Chờ duyệt)</option>
                        <option value="1" ${app.status === 1 || app.status === 'Reviewed' ? 'selected' : ''}>Đã xem hồ sơ</option>
                        <option value="2" ${app.status === 2 || app.status === 'Interview' ? 'selected' : ''}>Mời phỏng vấn</option>
                        <option value="3" ${app.status === 3 || app.status === 'Offered' ? 'selected' : ''}>Trúng tuyển (Offered)</option>
                        <option value="4" ${app.status === 4 || app.status === 'Rejected' ? 'selected' : ''}>Từ chối (Chưa phù hợp)</option>
                    </select>
                </div>
                <div>
                    <label style="display:block; font-size:0.8rem; font-weight:700; margin-bottom:4px; color:#334155;">Lịch hẹn phỏng vấn (nếu có):</label>
                    <input type="datetime-local" id="modalAppInterviewDate" value="${interviewVal}" style="width:100%; padding:7px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:0.85rem;">
                </div>
            </div>

            <div style="margin-bottom:12px;">
                <label style="display:block; font-size:0.8rem; font-weight:700; margin-bottom:4px; color:#334155;">Ghi chú nội bộ / Phản hồi tới ứng viên:</label>
                <textarea id="modalAppNotes" rows="2" placeholder="Ví dụ: Đã hẹn phỏng vấn kỹ thuật trực tuyến qua Google Meet..." style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:0.85rem;">${escapeHtml(notesVal)}</textarea>
            </div>

            <div style="display:flex; justify-content:flex-end;">
                <button type="button" class="btn-recruiter-primary" onclick="saveAtsProgress(${app.id})" style="padding:8px 16px; font-size:0.85rem;">
                    <i class="fa-solid fa-floppy-disk"></i> Lưu cập nhật & Đồng bộ tiến trình
                </button>
            </div>
        </div>
    `;

    document.getElementById('recruiterAppModal').classList.add('active');
}

async function saveAtsProgress(appId) {
    const statusVal = document.getElementById('modalAppStatus').value;
    const status = parseInt(statusVal);
    const interviewDateInput = document.getElementById('modalAppInterviewDate').value;
    const interviewDate = interviewDateInput ? new Date(interviewDateInput).toISOString() : null;
    const notes = document.getElementById('modalAppNotes').value.trim();

    try {
        await recruiterFetch(`/api/Applications/${appId}/status`, {
            method: 'PUT',
            body: JSON.stringify({ status, interviewDate, notes })
        });
        recruiterToast("Đã lưu tiến trình ATS & cập nhật trạng thái ứng viên thành công!");
        closeRecruiterModal('recruiterAppModal');
        loadRecruiterApplications();
    } catch (err) {
        recruiterToast("Cập nhật thất bại: " + err.message, 'error');
    }
}

async function changeAppStatusModal(appId, statusCode) {
    await changeAppStatus(appId, statusCode);
    closeRecruiterModal('recruiterAppModal');
}

// ==========================================================================
// 3.5. Talent Pool / CV Search (Kho Ứng Viên Tiềm Năng)
// ==========================================================================
async function loadTalentPool() {
    const tbody = document.getElementById('recruiterTalentTableBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:30px;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải danh sách kho ứng viên tiềm năng...</td></tr>';

    try {
        const candidates = await recruiterFetch('/api/Profile/search');
        recruiterState.talentPool = candidates || [];
        renderTalentPoolTable(recruiterState.talentPool);
    } catch (err) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="6" style="color:#ef4444; text-align:center;">Lỗi: ${err.message}</td></tr>`;
    }
}

function renderTalentPoolTable(candidates) {
    const tbody = document.getElementById('recruiterTalentTableBody');
    if (!tbody) return;

    const countBadge = document.getElementById('talentCountBadge');
    if (countBadge) countBadge.textContent = `Kho ứng viên: ${candidates.length} người`;

    if (!candidates || candidates.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:30px; color:#64748b;">Chưa tìm thấy ứng viên nào phù hợp với bộ lọc tìm kiếm.</td></tr>';
        return;
    }

    tbody.innerHTML = candidates.map(c => {
        const skillsList = (c.skills || '').split(',').map(s => s.trim()).filter(s => s.length > 0);
        const skillsHtml = skillsList.length > 0
            ? skillsList.slice(0, 4).map(s => `<span class="skill-chip" style="font-size:0.75rem; background:#f1f5f9; color:#475569; padding:2px 8px; border-radius:4px; border:1px solid #cbd5e1; margin-right:4px;">${escapeHtml(s)}</span>`).join('')
            : '<span style="color:#94a3b8; font-size:0.75rem;">Chưa cập nhật kỹ năng</span>';

        let statusBadge = '<span class="badge" style="background:#ecfdf5; color:#15803d; border:1px solid #86efac;">🟢 Đang tìm việc</span>';
        if (c.jobSearchStatus === 'Sẵn sàng nhận cơ hội mới') {
            statusBadge = '<span class="badge" style="background:#fefce8; color:#a16207; border:1px solid #fde047;">🟡 Sẵn sàng nhận cơ hội</span>';
        } else if (c.jobSearchStatus === 'Tạm thời không tìm việc') {
            statusBadge = '<span class="badge" style="background:#f1f5f9; color:#64748b; border:1px solid #cbd5e1;">⚪ Tạm thời không tìm việc</span>';
        }

        const expText = c.experienceYears !== null ? `${c.experienceYears} năm kinh nghiệm` : 'Chưa cập nhật';
        const hasResume = c.resumeUrl && c.resumeUrl.trim().length > 0;

        return `
            <tr>
                <td>
                    <div style="display:flex; align-items:center; gap:10px;">
                        <div style="width:36px; height:36px; border-radius:50%; background:#e0e7ff; color:#4338ca; font-weight:800; display:flex; align-items:center; justify-content:center; font-size:0.9rem;">
                            ${(c.fullName || c.username || 'U')[0].toUpperCase()}
                        </div>
                        <div>
                            <div style="font-weight:700; color:#0f172a;">${escapeHtml(c.fullName || c.username)}</div>
                            <div style="font-size:0.75rem; color:#64748b;">
                                ${c.email ? `<i class="fa-solid fa-envelope"></i> ${escapeHtml(c.email)}` : ''}
                                ${c.phone ? ` • <i class="fa-solid fa-phone"></i> ${escapeHtml(c.phone)}` : ''}
                            </div>
                        </div>
                    </div>
                </td>
                <td>${statusBadge}</td>
                <td><span style="font-size:0.85rem; font-weight:600; color:#334155;">${expText}</span></td>
                <td><div style="display:flex; flex-wrap:wrap; gap:4px;">${skillsHtml}</div></td>
                <td><span style="font-size:0.85rem; color:#64748b;"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(c.address || 'Toàn quốc')}</span></td>
                <td>
                    <div style="display:flex; gap:6px;">
                        ${hasResume ? `
                            <a href="${escapeHtml(c.resumeUrl)}" target="_blank" class="btn-recruiter-primary" style="padding:5px 10px; font-size:0.75rem; text-decoration:none;" title="Xem CV ứng viên">
                                <i class="fa-solid fa-file-pdf"></i> Xem CV
                            </a>
                        ` : `
                            <button class="btn-recruiter-primary" style="padding:5px 10px; font-size:0.75rem; opacity:0.6; cursor:not-allowed;" title="Ứng viên chưa tải lên CV file">
                                Chưa có CV
                            </button>
                        `}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function filterTalentPool() {
    const q = (document.getElementById('talentSearchKeyword')?.value || '').toLowerCase().trim();
    const st = document.getElementById('talentFilterStatus')?.value || '';

    const filtered = (recruiterState.talentPool || []).filter(c => {
        const matchesQuery = !q ||
            (c.fullName || '').toLowerCase().includes(q) ||
            (c.skills || '').toLowerCase().includes(q) ||
            (c.address || '').toLowerCase().includes(q) ||
            (c.introduction || '').toLowerCase().includes(q);

        const matchesStatus = !st || (c.jobSearchStatus || 'Đang tìm việc') === st;

        return matchesQuery && matchesStatus;
    });

    renderTalentPoolTable(filtered);
}

// ==========================================================================
// 4. Company Profile (Chỉ xem và sửa công ty của chính mình)
// ==========================================================================
async function loadCompanyProfile() {
    try {
        const company = await recruiterFetch('/api/Companies/my');
        if (company) {
            recruiterState.myCompany = company;

            document.getElementById('recCompId').value = company.id || '';
            document.getElementById('recCompName').value = company.name || '';
            document.getElementById('recCompWebsite').value = company.website || '';
            document.getElementById('recCompLocation').value = company.location || '';
            document.getElementById('recCompEmail').value = company.email || '';
            document.getElementById('recCompPhone').value = company.phone || '';
            document.getElementById('recCompAddress').value = company.address || '';
            document.getElementById('recCompDesc').value = company.description || '';
            if (document.getElementById('recCompLicenseUrl')) {
                document.getElementById('recCompLicenseUrl').value = company.businessLicenseUrl || '';
            }

            const badgeWrap = document.getElementById('compVerifyBadgeWrap');
            if (badgeWrap) {
                if (company.isVerified) {
                    badgeWrap.innerHTML = '<span class="badge" style="background:#dcfce7; color:#15803d; padding:6px 14px; border-radius:999px; font-weight:800;"><i class="fa-solid fa-circle-check"></i> Doanh nghiệp đã được xác thực uy tín</span>';
                } else {
                    badgeWrap.innerHTML = '<span class="badge" style="background:#fef3c7; color:#b45309; padding:6px 14px; border-radius:999px; font-weight:700;"><i class="fa-solid fa-clock"></i> Đang chờ xác thực giấy phép</span>';
                }
            }
        } else {
            recruiterState.myCompany = null;
            document.getElementById('recCompId').value = '';
            document.getElementById('recCompName').value = '';
            document.getElementById('recCompWebsite').value = '';
            document.getElementById('recCompLocation').value = '';
            document.getElementById('recCompEmail').value = recruiterState.user?.email || '';
            document.getElementById('recCompPhone').value = '';
            document.getElementById('recCompAddress').value = '';
            document.getElementById('recCompDesc').value = '';
        }
    } catch (err) {
        console.error("Failed to load company profile", err);
    }
}

async function handleCompLicenseUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
        recruiterToast("Đang tải giấy phép kinh doanh lên...", "info");
        const res = await fetch('/api/Files/upload', {
            method: 'POST',
            body: formData
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Tải file thất bại');

        const licenseUrl = data.fileUrl || data.relativePath;
        document.getElementById('recCompLicenseUrl').value = licenseUrl;
        recruiterToast("Tải giấy phép thành công! Hãy nhấn 'Lưu hồ sơ doanh nghiệp'.");
    } catch (err) {
        recruiterToast("Lỗi upload: " + err.message, "error");
    }
}

async function handleRecruiterCompanySubmit(e) {
    e.preventDefault();
    const id = document.getElementById('recCompId').value;
    const name = document.getElementById('recCompName').value.trim();
    const website = document.getElementById('recCompWebsite').value.trim();
    const location = document.getElementById('recCompLocation').value.trim();
    const email = document.getElementById('recCompEmail').value.trim() || recruiterState.user?.email || '';
    const phone = document.getElementById('recCompPhone').value.trim();
    const address = document.getElementById('recCompAddress').value.trim();
    const description = document.getElementById('recCompDesc').value.trim();
    const businessLicenseUrl = document.getElementById('recCompLicenseUrl')?.value.trim() || '';

    const payload = {
        name,
        website,
        location,
        email,
        phone,
        address,
        description,
        businessLicenseUrl
    };

    try {
        const saved = await recruiterFetch('/api/Companies/my', {
            method: 'POST',
            body: JSON.stringify(payload)
        });
        recruiterState.myCompany = saved;
        recruiterToast("Đã lưu thông tin công ty và giấy phép kinh doanh thành công!");
        loadCompanyProfile();
    } catch (err) {
        recruiterToast(err.message, 'error');
    }
}

// Escape HTML utility
function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
