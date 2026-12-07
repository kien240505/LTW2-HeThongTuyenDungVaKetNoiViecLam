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
        'company': 'Hồ Sơ Doanh Nghiệp Tuyển Dụng',
        'subscription': 'Gói Pro, Credit & Báo cáo Phễu'
    };
    document.getElementById('recruiterPageTitle').textContent = titles[tab] || 'Kênh Tuyển Dụng';

    // Trigger tab loaders
    if (tab === 'overview') loadOverviewData();
    if (tab === 'jobs') loadRecruiterJobs();
    if (tab === 'applications') loadRecruiterApplications();
    if (tab === 'talent-pool') loadTalentPool();
    if (tab === 'company') loadCompanyProfile();
    if (tab === 'subscription') loadSubscriptionDashboard();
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

        const boostBadge = j.isBoosted ? '<span class="badge" style="background:#f5f3ff; color:#7c3aed; font-size:0.7rem; margin-left:6px;"><i class="fa-solid fa-rocket"></i> Boosted</span>' : '';
        const urgentBadge = j.isUrgent ? '<span class="badge" style="background:#ffe4e6; color:#e11d48; font-size:0.7rem; margin-left:4px;"><i class="fa-solid fa-fire"></i> Hot</span>' : '';
        const approval = j.approvalStatus || 'Approved';
        let statusColHtml = '';
        if (approval === 'Pending') {
            statusColHtml = `<span class="badge" style="background:#fef3c7; color:#b45309; font-weight:700;">⏳ Chờ Admin duyệt</span>`;
        } else if (approval === 'Rejected') {
            statusColHtml = `<span class="badge" style="background:#fee2e2; color:#b91c1c; font-weight:700;" title="${escapeHtml(j.adminReviewNote || '')}">❌ Bị từ chối</span>`;
        } else {
            statusColHtml = `<button onclick="toggleRecruiterJobActive(${j.id})" class="badge ${j.isActive ? 'badge-active' : 'badge-inactive'}" style="cursor:pointer; border:none;" title="Nhấn để Bật/Tắt tuyển">${j.isActive ? '<i class="fa-solid fa-check"></i> Đã duyệt • Đang tuyển' : '<i class="fa-solid fa-pause"></i> Đã duyệt • Tạm dừng'}</button>`;
        }

        return `
            <tr>
                <td>#${j.id}</td>
                <td>
                    <div style="font-weight:700; color:#0f172a;">${escapeHtml(j.title)} ${boostBadge} ${urgentBadge}</div>
                    <div style="font-size:0.75rem; color:#64748b;">${escapeHtml(j.companyName || 'Công ty của bạn')} • ${escapeHtml(j.categoryName || 'Chung')} • 👁️ ${j.viewCount || 120} lượt xem</div>
                    ${approval === 'Rejected' && j.adminReviewNote ? `<div style="font-size:0.74rem; color:#dc2626; margin-top:2px;">Lý do: ${escapeHtml(j.adminReviewNote)}</div>` : ''}
                </td>
                <td style="font-weight:600; color:#059669;">${salaryText}</td>
                <td>${escapeHtml(j.location || 'N/A')}</td>
                <td>${deadlineText}</td>
                <td>${statusColHtml}</td>
                <td>
                    <div class="table-actions">
                        <button class="btn-action" title="Đẩy top tin (Pro Boost)" onclick="toggleJobBoost(${j.id})" style="background:${j.isBoosted ? '#ede9fe' : '#f8fafc'};">
                            <i class="fa-solid fa-rocket" style="color:#7c3aed;"></i>
                        </button>
                        <button class="btn-action" title="Gắn nhãn Hot / Tuyển gấp" onclick="toggleJobUrgent(${j.id})" style="background:${j.isUrgent ? '#ffe4e6' : '#f8fafc'};">
                            <i class="fa-solid fa-fire" style="color:#e11d48;"></i>
                        </button>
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

async function toggleJobBoost(id) {
    try {
        const res = await recruiterFetch(`/api/Subscription/jobs/${id}/boost`, { method: 'PATCH' });
        recruiterToast(res.isBoosted ? `Đã đẩy top tin tuyển dụng! (Còn ${res.boostsRemaining} lượt Boost)` : "Đã tắt đẩy top tin.");
        loadRecruiterJobs();
    } catch (err) {
        recruiterToast(err.message, 'error');
    }
}

async function toggleJobUrgent(id) {
    try {
        const res = await recruiterFetch(`/api/Subscription/jobs/${id}/urgent`, { method: 'PATCH' });
        recruiterToast(res.isUrgent ? "Đã gắn nhãn HOT / Tuyển gấp cho tin!" : "Đã gỡ nhãn HOT.");
        loadRecruiterJobs();
    } catch (err) {
        recruiterToast(err.message, 'error');
    }
}

async function runAiJdGenerator() {
    const title = document.getElementById('recJobTitle').value.trim();
    const level = document.getElementById('recJobExp').value;
    const bullets = document.getElementById('aiJdBulletsInput').value.trim();

    if (!title) {
        recruiterToast("Vui lòng nhập Tiêu đề công việc trước khi dùng AI tạo JD!", "error");
        return;
    }

    try {
        recruiterToast("AI đang phân tích và viết JD chuẩn hóa...", "info");
        const res = await recruiterFetch('/api/Ai/generate-jd', {
            method: 'POST',
            body: JSON.stringify({ title, level, bullets })
        });
        document.getElementById('recJobDesc').value = res.description || '';
        document.getElementById('recJobReq').value = res.requirements || '';
        document.getElementById('recJobBenefits').value = res.benefits || '';

        const warnBox = document.getElementById('aiJdWarningsBox');
        if (warnBox) {
            if (res.warnings && res.warnings.length > 0) {
                warnBox.style.display = 'block';
                warnBox.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(res.warnings.join(' | '))}`;
            } else {
                warnBox.style.display = 'none';
            }
        }
        recruiterToast("AI đã hoàn thiện Mô tả, Yêu cầu & Quyền lợi!", "success");
    } catch (err) {
        recruiterToast("Lỗi AI JD: " + err.message, "error");
    }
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

function openRecruiterModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.add('active');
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
            recruiterToast("Đăng tin thành công! Tin tuyển dụng đang chờ Quản trị viên (Admin) duyệt trước khi hiển thị.");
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
                <td><input type="checkbox" class="app-bulk-cb" value="${a.id}"></td>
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
                    <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                        <button class="btn-recruiter-primary" style="padding:4px 8px; font-size:0.75rem;" onclick="viewAppDetail(${a.id})" title="Xem chi tiết &amp; Duyệt">
                            <i class="fa-solid fa-eye"></i> Chi tiết
                        </button>
                        ${(a.status === 2 || a.statusName === 'Interview' || a.status === 'Interview') ? `
                            <button type="button" onclick="viewAppDetail(${a.id}, true)" style="padding:4px 8px; font-size:0.75rem; background:#7c3aed; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:700;" title="Nhắn tin chốt lịch phỏng vấn">
                                <i class="fa-solid fa-comments"></i> Chốt lịch PV
                            </button>
                        ` : ''}
                        <select onchange="changeAppStatus(${a.id}, this.value, this)" style="padding:4px 6px; border:1px solid #cbd5e1; border-radius:6px; font-size:0.75rem;">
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

let pendingInterviewSelectEl = null;

async function changeAppStatus(appId, statusCode, selectEl = null) {
    if (!statusCode) return;
    const code = parseInt(statusCode);

    if (code === 2) {
        pendingInterviewSelectEl = selectEl;
        openInterviewInviteModal(appId);
        return;
    }

    try {
        await recruiterFetch(`/api/Applications/${appId}/status`, {
            method: 'PUT',
            body: JSON.stringify({ status: code })
        });
        await loadRecruiterApplications();
        recruiterToast("Đã cập nhật trạng thái hồ sơ ứng viên thành công!");
    } catch (err) {
        recruiterToast("Cập nhật thất bại: " + err.message, 'error');
    }
}

function ensureInterviewInviteModal() {
    if (document.getElementById('interviewInviteModal')) return;
    const div = document.createElement('div');
    div.id = 'interviewInviteModal';
    div.className = 'admin-modal-overlay';
    div.innerHTML = `
        <div class="admin-modal-card" style="max-width:520px;">
            <div class="admin-modal-header">
                <h3 style="font-size:1.1rem; font-weight:800;"><i class="fa-solid fa-calendar-check" style="color:#7c3aed;"></i> Gửi Lịch Phỏng Vấn cho Ứng Viên</h3>
                <button type="button" class="btn-action" onclick="cancelInterviewInviteModal()"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <form onsubmit="submitInterviewInvite(event)" style="padding:20px;">
                <input type="hidden" id="inviteAppId">
                <div id="inviteCandidateBanner" style="background:#f5f3ff; border:1px solid #ddd6fe; border-radius:10px; padding:12px; margin-bottom:14px; font-size:0.86rem; color:#4c1d95;"></div>
                <div style="margin-bottom:12px;">
                    <label style="display:block; font-size:0.84rem; font-weight:700; color:#334155; margin-bottom:5px;">Ngày &amp; Giờ phỏng vấn <span style="color:#e11d48;">*</span></label>
                    <input type="datetime-local" id="inviteDateInput" required style="width:100%; padding:9px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.88rem;">
                </div>
                <div style="margin-bottom:12px;">
                    <label style="display:block; font-size:0.84rem; font-weight:700; color:#334155; margin-bottom:5px;">Hình thức / Địa điểm / Link phỏng vấn <span style="color:#e11d48;">*</span></label>
                    <input type="text" id="inviteLocationInput" required placeholder="VD: Online qua Google Meet (meet.google.com/...) hoặc Văn phòng tầng 5" style="width:100%; padding:9px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.88rem;">
                </div>
                <div style="margin-bottom:16px;">
                    <label style="display:block; font-size:0.84rem; font-weight:700; color:#334155; margin-bottom:5px;">Lời nhắn gửi kèm cho ứng viên</label>
                    <textarea id="inviteMessageInput" rows="3" placeholder="VD: Chào bạn, mời bạn tham gia buổi phỏng vấn vị trí..." style="width:100%; padding:9px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.86rem;"></textarea>
                </div>
                <div style="display:flex; justify-content:flex-end; gap:10px;">
                    <button type="button" onclick="cancelInterviewInviteModal()" style="padding:9px 16px; border:1px solid #cbd5e1; background:#fff; border-radius:8px; font-weight:600; cursor:pointer;">Hủy</button>
                    <button type="submit" id="inviteSubmitBtn" class="btn-recruiter-primary" style="background:#7c3aed; padding:9px 18px;">
                        <i class="fa-solid fa-paper-plane"></i> Gửi lịch &amp; Mời phỏng vấn
                    </button>
                </div>
            </form>
        </div>
    `;
    document.body.appendChild(div);
}

function openInterviewInviteModal(appId) {
    ensureInterviewInviteModal();
    const app = (recruiterState.applications || []).find(a => a.id === appId);
    document.getElementById('inviteAppId').value = appId;

    const banner = document.getElementById('inviteCandidateBanner');
    if (banner) {
        banner.innerHTML = app
            ? `Ứng viên: <strong>${escapeHtml(app.candidateName || 'Ứng viên')}</strong> • Vị trí: <strong>${escapeHtml(app.jobTitle || '')}</strong>`
            : `Đơn ứng tuyển #${appId}`;
    }

    // Default tomorrow at 09:30
    const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
    tomorrow.setHours(9, 30, 0, 0);
    const localIso = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    document.getElementById('inviteDateInput').value = localIso;
    document.getElementById('inviteLocationInput').value = 'Online qua Google Meet';
    document.getElementById('inviteMessageInput').value = `Chào ${app?.candidateName || 'bạn'}, hồ sơ của bạn đã vượt qua vòng sàng lọc! Công ty trân trọng mời bạn tham gia phỏng vấn vị trí ${app?.jobTitle || ''}. Bạn vui lòng xác nhận lịch hẹn nhé!`;

    openRecruiterModal('interviewInviteModal');
}

function cancelInterviewInviteModal() {
    if (pendingInterviewSelectEl) {
        pendingInterviewSelectEl.value = '';
        pendingInterviewSelectEl = null;
    }
    closeRecruiterModal('interviewInviteModal');
}

async function submitInterviewInvite(e) {
    e.preventDefault();
    const appId = parseInt(document.getElementById('inviteAppId').value);
    const dateVal = document.getElementById('inviteDateInput').value;
    const locationVal = document.getElementById('inviteLocationInput').value.trim();
    const msgVal = document.getElementById('inviteMessageInput').value.trim();

    if (!dateVal || !locationVal) {
        recruiterToast('Vui lòng nhập đầy đủ Ngày giờ và Địa điểm/Link phỏng vấn!', 'error');
        return;
    }

    const btn = document.getElementById('inviteSubmitBtn');
    if (btn) btn.disabled = true;

    try {
        const isoDate = new Date(dateVal).toISOString();
        const prettyDate = new Date(dateVal).toLocaleString('vi-VN');
        const fullMessage = `📅 LỊCH MỜI PHỎNG VẤN\n• Thời gian: ${prettyDate}\n• Địa điểm/Hình thức: ${locationVal}${msgVal ? `\n• Lời nhắn: ${msgVal}` : ''}`;

        await recruiterFetch(`/api/Applications/${appId}/status`, {
            method: 'PUT',
            body: JSON.stringify({
                status: 2,
                interviewDate: isoDate,
                interviewLocation: locationVal,
                notes: msgVal || `Đã hẹn phỏng vấn lúc ${prettyDate} tại ${locationVal}`
            })
        });

        await recruiterFetch(`/api/Applications/${appId}/messages`, {
            method: 'POST',
            body: JSON.stringify({ content: fullMessage })
        });

        pendingInterviewSelectEl = null;
        closeRecruiterModal('interviewInviteModal');
        await loadRecruiterApplications();
        recruiterToast('Đã gửi lịch phỏng vấn và tin nhắn mời phỏng vấn cho ứng viên!');
    } catch (err) {
        recruiterToast('Lỗi gửi lịch phỏng vấn: ' + err.message, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function viewAppDetail(appId, focusChat = false) {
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

        <!-- Direct Interview Chat Box -->
        <div id="recruiterInterviewChatSection" style="background:#f5f3ff; border:1.5px solid #c4b5fd; border-radius:12px; padding:16px; margin-bottom:16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                <h4 style="font-size:0.95rem; font-weight:800; color:#5b21b6; margin:0; display:flex; align-items:center; gap:6px;">
                    <i class="fa-solid fa-comments"></i> Nhắn tin chốt lịch phỏng vấn với ${escapeHtml(app.candidateName || 'Ứng viên')}
                </h4>
                <button type="button" onclick="loadRecruiterAppMessages(${app.id})" style="background:#fff; border:1px solid #ddd6fe; color:#6d28d9; padding:4px 10px; border-radius:6px; font-size:0.75rem; font-weight:700; cursor:pointer;">
                    <i class="fa-solid fa-rotate"></i> Tải lại
                </button>
            </div>
            <div id="recruiterChatMessagesList" style="background:#fff; border:1px solid #e9d5ff; border-radius:8px; padding:12px; max-height:220px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; margin-bottom:10px;">
                <div style="text-align:center; color:#64748b; font-size:0.82rem;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải tin nhắn...</div>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                <button type="button" onclick="fillRecruiterChatMsg('Chào bạn, mời bạn tham gia phỏng vấn vào 09:30 ngày mai qua Google Meet. Bạn xác nhận giúp mình nhé!')" style="background:#ede9fe; color:#5b21b6; border:none; border-radius:999px; padding:4px 10px; font-size:0.74rem; font-weight:600; cursor:pointer;">+ Mời PV Online 09:30</button>
                <button type="button" onclick="fillRecruiterChatMsg('Ok bạn, bên mình đồng ý dời lịch phỏng vấn sang khung giờ bạn vừa đề xuất nhé!')" style="background:#dcfce7; color:#15803d; border:none; border-radius:999px; padding:4px 10px; font-size:0.74rem; font-weight:600; cursor:pointer;">+ Đồng ý dời lịch PV</button>
                <button type="button" onclick="fillRecruiterChatMsg('Bạn vui lòng cho biết khung giờ thuận tiện trong tuần này để bên mình sắp xếp lịch phỏng vấn nhé.')" style="background:#ede9fe; color:#5b21b6; border:none; border-radius:999px; padding:4px 10px; font-size:0.74rem; font-weight:600; cursor:pointer;">+ Hỏi khung giờ phù hợp</button>
            </div>
            <div style="display:flex; gap:8px;">
                <input type="text" id="recruiterChatInput" placeholder="Nhập tin nhắn hẹn lịch phỏng vấn..." onkeydown="if(event.key==='Enter'){event.preventDefault(); sendRecruiterAppMessage(${app.id});}" style="flex:1; padding:9px 12px; border:1px solid #c4b5fd; border-radius:8px; font-size:0.86rem;">
                <button type="button" onclick="sendRecruiterAppMessage(${app.id})" class="btn-recruiter-primary" style="background:#7c3aed; padding:8px 16px;">
                    <i class="fa-solid fa-paper-plane"></i> Gửi
                </button>
            </div>
        </div>

        <!-- AI Recruitment Assistant: CV Summarizer + Semantic Match + Interview Questions -->
        <div style="background:linear-gradient(135deg, #faf5ff, #f5f3ff); border:1px solid #d8b4fe; border-radius:10px; padding:16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                <h4 style="font-size:0.95rem; font-weight:800; color:#6b21a8; margin:0;">
                    <i class="fa-solid fa-wand-magic-sparkles"></i> Trợ lý AI Sàng lọc & Phỏng vấn (Pro)
                </h4>
                <button type="button" class="btn-recruiter-primary" onclick="runAiCandidateAnalysis(${app.id})" style="padding:5px 12px; font-size:0.78rem; background:#7c3aed;">
                    <i class="fa-solid fa-brain"></i> Phân tích AI ngay
                </button>
            </div>
            <div id="aiAppAnalysisResult" style="font-size:0.84rem; color:#4c1d95;">
                Nhấn "Phân tích AI ngay" để xem tóm tắt CV 4 gạch đầu dòng, điểm tương thích ngữ nghĩa (Semantic Matching) và 5 câu hỏi phỏng vấn cá nhân hóa.
            </div>
        </div>
    `;

    document.getElementById('recruiterAppModal').classList.add('active');
    loadRecruiterAppMessages(app.id);
    if (focusChat) {
        setTimeout(() => {
            const chatInput = document.getElementById('recruiterChatInput');
            if (chatInput) {
                chatInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
                chatInput.focus();
            }
        }, 200);
    }
}

function fillRecruiterChatMsg(text) {
    const inp = document.getElementById('recruiterChatInput');
    if (inp) {
        inp.value = text;
        inp.focus();
    }
}

async function loadRecruiterAppMessages(appId) {
    const box = document.getElementById('recruiterChatMessagesList');
    if (!box) return;
    try {
        const msgs = await recruiterFetch(`/api/Applications/${appId}/messages`);
        if (!msgs || msgs.length === 0) {
            box.innerHTML = '<div style="text-align:center; color:#94a3b8; font-size:0.82rem; padding:14px;">Chưa có tin nhắn nào. Hãy gửi lời mời và chốt lịch phỏng vấn với ứng viên!</div>';
            return;
        }
        box.innerHTML = msgs.map(m => {
            const isRec = (m.senderRole || '').toLowerCase() === 'recruiter';
            const dt = m.sentAt ? new Date(m.sentAt).toLocaleString('vi-VN') : '';
            return `
                <div style="display:flex; flex-direction:column; align-items:${isRec ? 'flex-end' : 'flex-start'};">
                    <div style="max-width:82%; padding:8px 12px; border-radius:12px; font-size:0.84rem; line-height:1.45; background:${isRec ? '#4f46e5' : '#f1f5f9'}; color:${isRec ? '#fff' : '#0f172a'};">
                        <div style="font-size:0.7rem; font-weight:700; opacity:0.85; margin-bottom:2px;">${escapeHtml(m.senderName || (isRec ? 'Nhà tuyển dụng' : 'Ứng viên'))}</div>
                        <div>${escapeHtml(m.content)}</div>
                    </div>
                    <div style="font-size:0.68rem; color:#94a3b8; margin-top:2px;">${dt}</div>
                </div>
            `;
        }).join('');
        box.scrollTop = box.scrollHeight;
    } catch (err) {
        box.innerHTML = `<div style="color:#ef4444; font-size:0.82rem;">Lỗi tải tin nhắn: ${escapeHtml(err.message)}</div>`;
    }
}

async function sendRecruiterAppMessage(appId) {
    const inp = document.getElementById('recruiterChatInput');
    if (!inp) return;
    const content = inp.value.trim();
    if (!content) return;

    inp.disabled = true;
    try {
        await recruiterFetch(`/api/Applications/${appId}/messages`, {
            method: 'POST',
            body: JSON.stringify({ content })
        });
        inp.value = '';
        await loadRecruiterAppMessages(appId);
        recruiterToast('Đã gửi tin nhắn tới ứng viên!');
    } catch (err) {
        recruiterToast('Lỗi gửi tin nhắn: ' + err.message, 'error');
    } finally {
        inp.disabled = false;
        inp.focus();
    }
}

async function runAiCandidateAnalysis(appId) {
    const app = recruiterState.applications.find(a => a.id === appId);
    const box = document.getElementById('aiAppAnalysisResult');
    if (!app || !box) return;
    box.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> AI đang tóm tắt CV, đối chiếu ngữ nghĩa và sinh câu hỏi phỏng vấn...';

    try {
        const [sumRes, matchRes, qRes] = await Promise.all([
            recruiterFetch('/api/Ai/summarize-cv', {
                method: 'POST',
                body: JSON.stringify({ fullName: app.candidateName, experienceYears: 2, skills: app.coverLetter || 'React, .NET Core, Docker', education: 'Đại học CNTT', projects: 'Hệ thống Web API & SPA' })
            }),
            recruiterFetch('/api/Ai/semantic-match', {
                method: 'POST',
                body: JSON.stringify({ jobId: app.jobId, candidateSkills: app.coverLetter || 'React, Docker, .NET', candidateIntro: app.coverLetter || '' })
            }),
            recruiterFetch('/api/Ai/interview-questions', {
                method: 'POST',
                body: JSON.stringify({ jobTitle: app.jobTitle || 'Developer', jobRequirements: 'Kubernetes, React, .NET', candidateSkills: app.coverLetter || 'Docker, React', candidateIntro: app.coverLetter || '' })
            })
        ]);

        box.innerHTML = `
            <div style="margin-bottom:10px; padding:10px; background:#fff; border-radius:8px; border:1px solid #e9d5ff;">
                <strong>🎯 Độ tương thích ngữ nghĩa: <span style="color:#059669;">${matchRes.score}%</span></strong>
                <div style="font-size:0.82rem; color:#334155; margin-top:4px;">${escapeHtml(matchRes.explanation)}</div>
            </div>
            <div style="margin-bottom:10px; padding:10px; background:#fff; border-radius:8px; border:1px solid #e9d5ff;">
                <strong>📄 Tóm tắt hồ sơ nhanh (AI CV Summarizer):</strong>
                <ul style="margin:6px 0 0 18px; padding:0; color:#334155; font-size:0.82rem;">
                    ${(sumRes.summaryBullets || []).map(b => `<li>${escapeHtml(b)}</li>`).join('')}
                </ul>
            </div>
            <div style="padding:10px; background:#fff; border-radius:8px; border:1px solid #e9d5ff;">
                <strong>💬 Gợi ý câu hỏi phỏng vấn cá nhân hóa:</strong>
                <ol style="margin:6px 0 0 18px; padding:0; color:#334155; font-size:0.82rem;">
                    ${(qRes.questions || []).map(q => `<li style="margin-bottom:4px;">${escapeHtml(q)}</li>`).join('')}
                </ol>
            </div>
        `;
    } catch (err) {
        box.innerHTML = `<span style="color:#ef4444;">Lỗi AI: ${escapeHtml(err.message)}</span>`;
    }
}

function toggleSelectAllApps(checked) {
    document.querySelectorAll('.app-bulk-cb').forEach(cb => cb.checked = checked);
}

async function executeBulkAts(statusCode) {
    const ids = Array.from(document.querySelectorAll('.app-bulk-cb:checked')).map(cb => parseInt(cb.value));
    if (ids.length === 0) {
        recruiterToast("Vui lòng tích chọn ít nhất 1 hồ sơ ứng viên!", "error");
        return;
    }

    const defaultNote = statusCode === 2
        ? 'Chúc mừng bạn đã vượt qua vòng sàng lọc! Chúng tôi mời bạn tham gia phỏng vấn trực tuyến.'
        : 'Cảm ơn bạn đã quan tâm. Hiện hồ sơ chưa phù hợp với vị trí này, chúc bạn sớm tìm được cơ hội mới.';
    const notes = prompt(`Nhập mẫu lời nhắn gửi hàng loạt cho ${ids.length} ứng viên:`, defaultNote);
    if (notes === null) return;

    try {
        const res = await recruiterFetch('/api/Subscription/bulk-ats', {
            method: 'POST',
            body: JSON.stringify({ applicationIds: ids, status: statusCode, notes })
        });
        recruiterToast(res.message);
        loadRecruiterApplications();
    } catch (err) {
        recruiterToast("Lỗi xử lý hàng loạt: " + err.message, "error");
    }
}

async function saveAtsProgress(appId) {
    const statusVal = document.getElementById('modalAppStatus').value;
    const status = parseInt(statusVal);
    const interviewDateInput = document.getElementById('modalAppInterviewDate').value;
    const interviewDate = interviewDateInput ? new Date(interviewDateInput).toISOString() : null;
    const notes = document.getElementById('modalAppNotes').value.trim();

    if (status === 2 && !interviewDateInput) {
        recruiterToast('Vui lòng chọn Ngày & giờ hẹn phỏng vấn trước khi chuyển sang trạng thái Mời phỏng vấn!', 'error');
        document.getElementById('modalAppInterviewDate')?.focus();
        return;
    }

    try {
        await recruiterFetch(`/api/Applications/${appId}/status`, {
            method: 'PUT',
            body: JSON.stringify({ status, interviewDate, notes })
        });

        if (status === 2 && interviewDateInput) {
            const prettyDate = new Date(interviewDateInput).toLocaleString('vi-VN');
            const scheduleMsg = `📅 LỊCH MỜI PHỎNG VẤN\n• Thời gian: ${prettyDate}${notes ? `\n• Ghi chú: ${notes}` : ''}`;
            await recruiterFetch(`/api/Applications/${appId}/messages`, {
                method: 'POST',
                body: JSON.stringify({ content: scheduleMsg })
            });
            await loadRecruiterAppMessages(appId);
        }

        recruiterToast(status === 2 ? "Đã gửi lịch phỏng vấn cho ứng viên thành công!" : "Đã lưu tiến trình ATS & cập nhật trạng thái ứng viên thành công!");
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
        const compName = recruiterState.myCompany?.name || '';
        const [candidates, subInfo] = await Promise.all([
            recruiterFetch(`/api/Profile/search${compName ? '?recruiterCompany=' + encodeURIComponent(compName) : ''}`),
            recruiterFetch('/api/Subscription/my').catch(() => null)
        ]);
        recruiterState.talentPool = candidates || [];
        recruiterState.subscription = subInfo;
        recruiterState.unlockedIds = subInfo?.unlockedCandidateIds || [];

        const credVal = document.getElementById('talentCreditsVal');
        if (credVal && subInfo) credVal.textContent = subInfo.cvCreditsRemaining ?? 0;

        renderTalentPoolTable(recruiterState.talentPool);
    } catch (err) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="6" style="color:#ef4444; text-align:center;">Lỗi: ${err.message}</td></tr>`;
    }
}

async function runNaturalLanguageSearch() {
    const q = document.getElementById('talentNlQuery')?.value.trim();
    if (!q) {
        loadTalentPool();
        return;
    }

    try {
        recruiterToast("AI đang phân tích truy vấn tự nhiên...", "info");
        const res = await recruiterFetch('/api/Ai/nl-search', {
            method: 'POST',
            body: JSON.stringify({ query: q })
        });
        recruiterState.talentPool = res.candidates || [];
        renderTalentPoolTable(recruiterState.talentPool);
        const pf = res.parsedFilters || {};
        recruiterToast(`AI tìm thấy ${recruiterState.talentPool.length} ứng viên (Skill: ${pf.skill || 'Tất cả'}, Địa điểm: ${pf.location || 'Toàn quốc'})`);
    } catch (err) {
        recruiterToast("Lỗi AI Search: " + err.message, "error");
    }
}

async function unlockCandidateContact(profileId) {
    try {
        const res = await recruiterFetch(`/api/Subscription/unlock-candidate/${profileId}`, { method: 'POST' });
        if (!recruiterState.unlockedIds) recruiterState.unlockedIds = [];
        if (!recruiterState.unlockedIds.includes(profileId)) recruiterState.unlockedIds.push(profileId);
        const credVal = document.getElementById('talentCreditsVal');
        if (credVal) credVal.textContent = res.cvCreditsRemaining;
        recruiterToast(`Đã mở khóa liên hệ! (SĐT: ${res.phone} • Còn ${res.cvCreditsRemaining} Credit)`);
        renderTalentPoolTable(recruiterState.talentPool);
    } catch (err) {
        recruiterToast(err.message, "error");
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

    const unlockedSet = new Set(recruiterState.unlockedIds || []);

    tbody.innerHTML = candidates.map(c => {
        const isUnlocked = unlockedSet.has(c.id);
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

        const contactDisplay = isUnlocked
            ? `${c.email ? `<i class="fa-solid fa-envelope"></i> ${escapeHtml(c.email)}` : ''} ${c.phone ? ` • <i class="fa-solid fa-phone"></i> ${escapeHtml(c.phone)}` : ''}`
            : `<span style="color:#94a3b8;"><i class="fa-solid fa-lock"></i> Liên hệ đã ẩn (Dùng 1 Credit để mở khóa)</span>`;

        return `
            <tr>
                <td>
                    <div style="display:flex; align-items:center; gap:10px;">
                        <div style="width:36px; height:36px; border-radius:50%; background:#e0e7ff; color:#4338ca; font-weight:800; display:flex; align-items:center; justify-content:center; font-size:0.9rem;">
                            ${(c.fullName || c.username || 'U')[0].toUpperCase()}
                        </div>
                        <div>
                            <div style="font-weight:700; color:#0f172a;">${escapeHtml(c.fullName || c.username)}</div>
                            <div style="font-size:0.75rem; color:#64748b;">${contactDisplay}</div>
                        </div>
                    </div>
                </td>
                <td>${statusBadge}</td>
                <td><span style="font-size:0.85rem; font-weight:600; color:#334155;">${expText}</span></td>
                <td><div style="display:flex; flex-wrap:wrap; gap:4px;">${skillsHtml}</div></td>
                <td><span style="font-size:0.85rem; color:#64748b;"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(c.address || 'Toàn quốc')}</span></td>
                <td>
                    <div style="display:flex; gap:6px;">
                        ${!isUnlocked ? `
                            <button type="button" class="btn-recruiter-primary" onclick="unlockCandidateContact(${c.id})" style="padding:5px 10px; font-size:0.75rem; background:#f59e0b;">
                                <i class="fa-solid fa-unlock"></i> Mở khóa (1 Credit)
                            </button>
                        ` : (hasResume ? `
                            <a href="${escapeHtml(c.resumeUrl)}" target="_blank" class="btn-recruiter-primary" style="padding:5px 10px; font-size:0.75rem; text-decoration:none;" title="Xem CV ứng viên">
                                <i class="fa-solid fa-file-pdf"></i> Xem CV
                            </a>
                        ` : `<span class="badge" style="background:#dcfce7; color:#15803d;">Đã mở khóa</span>`)}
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

// ==========================================================================
// 5. Pro Subscription, Credits, Funnel & Team Seats
// ==========================================================================
async function loadSubscriptionDashboard() {
    try {
        const [mySub, plans] = await Promise.all([
            recruiterFetch('/api/Subscription/my'),
            recruiterFetch('/api/Subscription/plans')
        ]);
        recruiterState.subscription = mySub;
        recruiterState.plans = plans || [];

        if (document.getElementById('subPlanName')) document.getElementById('subPlanName').textContent = mySub.planCode || 'Pro';
        if (document.getElementById('subCreditsVal')) document.getElementById('subCreditsVal').textContent = mySub.cvCreditsRemaining ?? 0;
        if (document.getElementById('subBoostsVal')) document.getElementById('subBoostsVal').textContent = mySub.boostsRemaining ?? 0;
        if (document.getElementById('subAiVal')) document.getElementById('subAiVal').textContent = mySub.aiQuotaRemaining ?? 0;

        // Render Funnel
        const f = mySub.funnel || { totalViews: 0, totalApps: 0, interviewCount: 0, offeredCount: 0 };
        const convRate = f.totalViews > 0 ? ((f.totalApps / f.totalViews) * 100).toFixed(1) : '0.0';
        const intRate = f.totalApps > 0 ? ((f.interviewCount / f.totalApps) * 100).toFixed(1) : '0.0';
        const funnelEl = document.getElementById('subFunnelBars');
        if (funnelEl) {
            funnelEl.innerHTML = `
                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:14px; text-align:center;">
                    <div style="font-size:1.4rem; font-weight:800; color:#4f46e5;">${f.totalViews}</div>
                    <div style="font-size:0.8rem; color:#64748b; font-weight:600;">1. Lượt xem tin</div>
                </div>
                <div style="background:#f0f9ff; border:1px solid #bae6fd; border-radius:10px; padding:14px; text-align:center;">
                    <div style="font-size:1.4rem; font-weight:800; color:#0284c7;">${f.totalApps}</div>
                    <div style="font-size:0.8rem; color:#0369a1; font-weight:600;">2. Lượt nộp (${convRate}%)</div>
                </div>
                <div style="background:#faf5ff; border:1px solid #e9d5ff; border-radius:10px; padding:14px; text-align:center;">
                    <div style="font-size:1.4rem; font-weight:800; color:#7c3aed;">${f.interviewCount}</div>
                    <div style="font-size:0.8rem; color:#6b21a8; font-weight:600;">3. Mời phỏng vấn (${intRate}%)</div>
                </div>
                <div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:10px; padding:14px; text-align:center;">
                    <div style="font-size:1.4rem; font-weight:800; color:#059669;">${f.offeredCount}</div>
                    <div style="font-size:0.8rem; color:#047857; font-weight:600;">4. Trúng tuyển</div>
                </div>
            `;
        }

        // Render Plans
        const plansEl = document.getElementById('subPlansGrid');
        if (plansEl) {
            plansEl.innerHTML = plans.map(p => {
                const isCurrent = p.code === mySub.planCode;
                const priceText = p.priceMonthly === 0 ? 'Miễn phí' : `${(p.priceMonthly / 1000000).toFixed(1)} Triệu / tháng`;
                return `
                    <div style="border:2px solid ${isCurrent ? '#4f46e5' : '#e2e8f0'}; border-radius:12px; padding:18px; background:${isCurrent ? '#f5f3ff' : '#fff'}; display:flex; flex-direction:column; justify-content:space-between;">
                        <div>
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                                <strong style="font-size:1.05rem; color:#0f172a;">${escapeHtml(p.name)}</strong>
                                ${isCurrent ? '<span class="badge" style="background:#4f46e5; color:#fff;">Đang dùng</span>' : ''}
                            </div>
                            <div style="font-size:1.3rem; font-weight:800; color:#4f46e5; margin-bottom:10px;">${priceText}</div>
                            <p style="font-size:0.8rem; color:#64748b; margin-bottom:12px;">${escapeHtml(p.description)}</p>
                            <ul style="font-size:0.82rem; color:#334155; padding-left:18px; margin-bottom:16px;">
                                <li>Tin tuyển dụng: <strong>${p.maxActiveJobs < 0 ? 'Không giới hạn' : p.maxActiveJobs + ' tin'}</strong></li>
                                <li>Thành viên (Seats): <strong>${p.maxSeats < 0 ? 'Không giới hạn' : p.maxSeats + ' tài khoản'}</strong></li>
                                <li>Credit mở CV: <strong>${p.monthlyCvCredits} lượt/tháng</strong></li>
                                <li>Đẩy top (Boost): <strong>${p.monthlyBoosts} lượt/tháng</strong></li>
                                <li>Lượt AI hỗ trợ: <strong>${p.monthlyAiQuota} lượt/tháng</strong></li>
                            </ul>
                        </div>
                        <button type="button" class="btn-recruiter-primary" onclick="upgradeSubscriptionPlan('${p.code}')" ${isCurrent ? 'disabled style="opacity:0.6; cursor:default; width:100%; justify-content:center;"' : 'style="width:100%; justify-content:center;"'}>
                            ${isCurrent ? 'Gói hiện tại' : 'Chọn gói ' + p.code}
                        </button>
                    </div>
                `;
            }).join('');
        }

        // Render Team Seats
        let seats = [];
        try { seats = JSON.parse(mySub.teamSeatsJson || '[]'); } catch (e) {}
        recruiterState.teamSeats = seats;
        renderTeamSeats();
        loadPaymentTransactions();
    } catch (err) {
        recruiterToast("Lỗi tải gói dịch vụ: " + err.message, "error");
    }
}

function renderTeamSeats() {
    const el = document.getElementById('teamSeatsList');
    if (!el) return;
    const seats = recruiterState.teamSeats || [];
    if (seats.length === 0) {
        el.innerHTML = '<div style="color:#64748b; font-size:0.85rem;">Chưa có thành viên phụ nào.</div>';
        return;
    }
    el.innerHTML = seats.map((s, idx) => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 14px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px;">
            <div>
                <strong style="color:#0f172a;">${escapeHtml(s.name)}</strong>
                <span class="badge" style="background:#e0e7ff; color:#4338ca; margin-left:6px;">${escapeHtml(s.role)}</span>
                <div style="font-size:0.78rem; color:#64748b;">${escapeHtml(s.email)}</div>
            </div>
            <button type="button" class="btn-action delete" onclick="removeTeamSeat(${idx})"><i class="fa-solid fa-trash"></i></button>
        </div>
    `).join('');
}

async function addTeamSeatPrompt() {
    const name = prompt("Nhập tên thành viên mới (VD: Trần Minh - Tech Lead):");
    if (!name) return;
    const email = prompt("Nhập Email thành viên:");
    if (!email) return;
    const role = prompt("Nhập vai trò (HR / Tech Lead / Interviewer):", "Tech Lead") || "HR";

    const seats = recruiterState.teamSeats || [];
    seats.push({ name: name.trim(), email: email.trim(), role: role.trim() });

    try {
        await recruiterFetch('/api/Subscription/team-seats', {
            method: 'POST',
            body: JSON.stringify({ seats })
        });
        recruiterToast("Đã thêm thành viên nhóm ATS!");
        renderTeamSeats();
    } catch (err) {
        recruiterToast(err.message, "error");
    }
}

async function removeTeamSeat(idx) {
    const seats = recruiterState.teamSeats || [];
    seats.splice(idx, 1);
    await recruiterFetch('/api/Subscription/team-seats', {
        method: 'POST',
        body: JSON.stringify({ seats })
    });
    renderTeamSeats();
}

let currentCheckoutOrder = { orderType: 'Plan', planCode: 'Pro', credits: 20, paymentMethod: 'VietQR', amount: 0 };

function upgradeSubscriptionPlan(planCode) {
    const plan = (recruiterState.plans || []).find(p => p.code === planCode);
    const defaultPrices = { 'Pro': 2500000, 'Enterprise': 6500000, 'Free': 0 };
    const amount = plan ? Number(plan.priceMonthly || 0) : (defaultPrices[planCode] ?? 0);
    if (amount === 0) {
        submitDirectFreeUpgrade(planCode);
        return;
    }
    openPaymentModal('Plan', planCode, 0, plan ? plan.name : `Gói ${planCode}`, amount);
}

async function submitDirectFreeUpgrade(planCode) {
    try {
        const res = await recruiterFetch('/api/Subscription/upgrade', {
            method: 'POST',
            body: JSON.stringify({ planCode })
        });
        recruiterToast(res.message);
        loadSubscriptionDashboard();
    } catch (err) {
        recruiterToast(err.message, "error");
    }
}

function buyExtraCredits(credits) {
    const amount = credits * 50000;
    openPaymentModal('Credits', `CREDITS_${credits}`, credits, `Nạp thêm +${credits} Credit mở khóa CV`, amount);
}

function ensurePaymentModalExists() {
    if (document.getElementById('paymentCheckoutModal')) return;
    const div = document.createElement('div');
    div.id = 'paymentCheckoutModal';
    div.className = 'admin-modal-overlay';
    div.innerHTML = `
        <div class="admin-modal-card" style="max-width:540px;">
            <div class="admin-modal-header">
                <h3 style="font-size:1.1rem; font-weight:800;"><i class="fa-solid fa-credit-card" style="color:#059669;"></i> Thanh toán Gói Doanh nghiệp</h3>
                <button class="btn-action" onclick="closeRecruiterModal('paymentCheckoutModal')"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div class="admin-modal-body" style="padding:20px;">
                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:14px; margin-bottom:16px;">
                    <div style="font-size:0.8rem; color:#64748b; font-weight:600;">Đơn hàng nâng cấp / nạp dịch vụ</div>
                    <div id="payItemTitle" style="font-size:1.08rem; font-weight:800; color:#0f172a; margin:4px 0;">Gói Pro</div>
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px; padding-top:8px; border-top:1px dashed #cbd5e1;">
                        <span style="font-size:0.85rem; color:#475569;">Tổng thanh toán:</span>
                        <span id="payAmountText" style="font-size:1.25rem; font-weight:800; color:#059669;">2.500.000 VNĐ</span>
                    </div>
                </div>
                <div style="margin-bottom:16px;">
                    <label style="display:block; font-size:0.84rem; font-weight:700; color:#334155; margin-bottom:8px;">Chọn phương thức thanh toán:</label>
                    <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px;">
                        <button type="button" class="pay-method-btn active" data-method="VietQR" onclick="selectPaymentMethod('VietQR', this)" style="padding:10px; border:2px solid #4f46e5; background:#eef2ff; border-radius:10px; cursor:pointer; font-weight:700; font-size:0.82rem; color:#312e81;">
                            <i class="fa-solid fa-qrcode" style="display:block; font-size:1.2rem; margin-bottom:4px;"></i> VietQR
                        </button>
                        <button type="button" class="pay-method-btn" data-method="MoMo" onclick="selectPaymentMethod('MoMo', this)" style="padding:10px; border:1.5px solid #e2e8f0; background:#fff; border-radius:10px; cursor:pointer; font-weight:700; font-size:0.82rem; color:#334155;">
                            <i class="fa-solid fa-wallet" style="display:block; font-size:1.2rem; margin-bottom:4px; color:#d82d8b;"></i> Ví MoMo
                        </button>
                        <button type="button" class="pay-method-btn" data-method="VNPay" onclick="selectPaymentMethod('VNPay', this)" style="padding:10px; border:1.5px solid #e2e8f0; background:#fff; border-radius:10px; cursor:pointer; font-weight:700; font-size:0.82rem; color:#334155;">
                            <i class="fa-solid fa-building-columns" style="display:block; font-size:1.2rem; margin-bottom:4px; color:#005baa;"></i> VNPay
                        </button>
                    </div>
                </div>
                <div id="payQrBox" style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:12px; padding:14px; text-align:center; margin-bottom:16px;">
                    <div id="payQrTitle" style="font-size:0.84rem; font-weight:700; color:#166534; margin-bottom:8px;">Quét mã QR bằng App Ngân hàng để thanh toán 24/7</div>
                    <div style="display:inline-flex; padding:8px; background:#fff; border-radius:12px; border:1px solid #cbd5e1; margin-bottom:8px; box-shadow:0 4px 12px rgba(0,0,0,0.06);">
                        <img id="payQrImage" src="" alt="Mã QR thanh toán" style="width:185px; height:auto; max-height:220px; object-fit:contain; border-radius:8px; display:block;" />
                    </div>
                    <div id="payQrAccountInfo" style="font-size:0.78rem; color:#15803d;">Ngân hàng MB Bank • STK: <strong>0988886666</strong> • Nội dung: <strong id="payTransferNote">CAREERVIBE PRO</strong></div>
                </div>
                <div style="margin-bottom:14px;">
                    <label style="display:block; font-size:0.82rem; font-weight:600; color:#475569; margin-bottom:4px;">Ghi chú giao dịch (Tùy chọn)</label>
                    <input type="text" id="payNoteInput" placeholder="VD: Thanh toán gói tháng 12 cho phòng HR" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.85rem;">
                </div>
                <button type="button" id="payConfirmBtn" onclick="submitPaymentCheckout()" style="width:100%; background:linear-gradient(135deg, #059669, #10b981); color:#fff; border:none; padding:12px; border-radius:10px; font-weight:800; font-size:0.95rem; cursor:pointer;">
                    <i class="fa-solid fa-shield-check"></i> Xác nhận Thanh toán &amp; Gửi Admin duyệt
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(div);
}

function updatePaymentQrImage() {
    const qrImg = document.getElementById('payQrImage');
    const qrTitle = document.getElementById('payQrTitle');
    const qrInfo = document.getElementById('payQrAccountInfo');
    if (!qrImg) return;

    const amount = Number(currentCheckoutOrder.amount || 0);
    const transferNote = `CAREERVIBE ${(currentCheckoutOrder.planCode || 'PRO').toUpperCase()}`;
    const method = currentCheckoutOrder.paymentMethod || 'VietQR';

    if (method === 'VietQR') {
        qrImg.src = `https://img.vietqr.io/image/MB-0988886666-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(transferNote)}&accountName=${encodeURIComponent('CAREERVIBE PLATFORM')}`;
        if (qrTitle) qrTitle.textContent = 'Quét mã VietQR bằng App Ngân hàng (tự điền số tiền & nội dung)';
        if (qrInfo) qrInfo.innerHTML = `Ngân hàng MB Bank • STK: <strong>0988886666</strong> • Nội dung: <strong id="payTransferNote">${escapeHtml(transferNote)}</strong>`;
    } else if (method === 'MoMo') {
        qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&color=d82d8b&data=${encodeURIComponent(`2|99|0988886666|CAREERVIBE|info@careervibe.vn|0|0|${amount}|${transferNote}|transfer_myqr`)}`;
        if (qrTitle) qrTitle.textContent = 'Quét mã QR bằng Ví điện tử MoMo';
        if (qrInfo) qrInfo.innerHTML = `Ví MoMo: <strong>0988886666</strong> • Số tiền: <strong>${amount.toLocaleString('vi-VN')} VNĐ</strong> • Nội dung: <strong>${escapeHtml(transferNote)}</strong>`;
    } else {
        qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&color=005baa&data=${encodeURIComponent(`VNPAY|CAREERVIBE|0988886666|${amount}|${transferNote}`)}`;
        if (qrTitle) qrTitle.textContent = 'Quét mã VNPAY-QR qua ứng dụng Ngân hàng / VNPay';
        if (qrInfo) qrInfo.innerHTML = `Cổng VNPay • Mã đơn: <strong>${escapeHtml(transferNote)}</strong> • Số tiền: <strong>${amount.toLocaleString('vi-VN')} VNĐ</strong>`;
    }
}

function openPaymentModal(orderType, planCode, credits, title, amount) {
    ensurePaymentModalExists();
    currentCheckoutOrder = { orderType, planCode, credits, paymentMethod: 'VietQR', amount };
    const titleEl = document.getElementById('payItemTitle');
    const amtEl = document.getElementById('payAmountText');
    const noteEl = document.getElementById('payTransferNote');
    const noteInput = document.getElementById('payNoteInput');

    if (titleEl) titleEl.textContent = title;
    if (amtEl) amtEl.textContent = `${Number(amount).toLocaleString('vi-VN')} VNĐ`;
    if (noteEl) noteEl.textContent = `CAREERVIBE ${planCode.toUpperCase()}`;
    if (noteInput) noteInput.value = '';

    document.querySelectorAll('.pay-method-btn').forEach(btn => {
        const isFirst = btn.getAttribute('data-method') === 'VietQR';
        btn.style.border = isFirst ? '2px solid #4f46e5' : '1.5px solid #e2e8f0';
        btn.style.background = isFirst ? '#eef2ff' : '#fff';
    });

    updatePaymentQrImage();
    openRecruiterModal('paymentCheckoutModal');
}

function selectPaymentMethod(method, btnEl) {
    currentCheckoutOrder.paymentMethod = method;
    document.querySelectorAll('.pay-method-btn').forEach(btn => {
        btn.style.border = '1.5px solid #e2e8f0';
        btn.style.background = '#fff';
    });
    if (btnEl) {
        btnEl.style.border = '2px solid #4f46e5';
        btnEl.style.background = '#eef2ff';
    }
    updatePaymentQrImage();
}

async function submitPaymentCheckout() {
    const btn = document.getElementById('payConfirmBtn');
    const note = document.getElementById('payNoteInput')?.value.trim() || '';
    if (btn) btn.disabled = true;

    try {
        const res = await recruiterFetch('/api/Subscription/checkout', {
            method: 'POST',
            body: JSON.stringify({
                orderType: currentCheckoutOrder.orderType,
                planCode: currentCheckoutOrder.planCode,
                credits: currentCheckoutOrder.credits,
                paymentMethod: currentCheckoutOrder.paymentMethod,
                note
            })
        });
        closeRecruiterModal('paymentCheckoutModal');
        recruiterToast(res.message || 'Thanh toán thành công!');
        loadSubscriptionDashboard();
    } catch (err) {
        recruiterToast('Lỗi thanh toán: ' + err.message, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function loadPaymentTransactions() {
    const tbody = document.getElementById('subTransactionsBody');
    if (!tbody) return;
    try {
        const list = await recruiterFetch('/api/Subscription/transactions');
        if (!list || list.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748b; padding:18px;">Chưa có giao dịch thanh toán nào.</td></tr>';
            return;
        }
        tbody.innerHTML = list.map(t => {
            const dt = t.paidAt || t.createdAt;
            const dateStr = dt ? new Date(dt).toLocaleString('vi-VN') : '';
            const amtStr = `${Number(t.amount || 0).toLocaleString('vi-VN')} VNĐ`;
            let statusBadge = '';
            if (t.status === 'Pending') {
                statusBadge = `<span class="badge" style="background:#fef3c7; color:#b45309; font-weight:700;">⏳ Chờ Admin duyệt</span>`;
            } else if (t.status === 'Completed') {
                statusBadge = `<span class="badge badge-active">✅ Đã duyệt &amp; Kích hoạt</span>`;
            } else {
                statusBadge = `<span class="badge" style="background:#fee2e2; color:#b91c1c; font-weight:700;">❌ Bị từ chối</span>`;
            }
            return `
                <tr>
                    <td><strong>${escapeHtml(t.transactionCode)}</strong></td>
                    <td>
                        <div>${escapeHtml(t.planName || t.planCode)}</div>
                        ${t.note ? `<div style="font-size:0.74rem; color:#64748b;">${escapeHtml(t.note)}</div>` : ''}
                    </td>
                    <td><span class="badge" style="background:#eef2ff; color:#4338ca;">${escapeHtml(t.paymentMethod)}</span></td>
                    <td style="font-weight:700; color:#059669;">${amtStr}</td>
                    <td>${statusBadge}</td>
                    <td style="font-size:0.8rem; color:#64748b;">${dateStr}</td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:#ef4444;">Lỗi: ${escapeHtml(err.message)}</td></tr>`;
    }
}

function exportFunnelCsv() {
    const f = recruiterState.subscription?.funnel || { totalViews: 0, totalApps: 0, interviewCount: 0, offeredCount: 0 };
    const csv = `\uFEFFChi so,So luong\nLuot xem tin,${f.totalViews}\nLuot nop ho so,${f.totalApps}\nMoi phong van,${f.interviewCount}\nTrung tuyen,${f.offeredCount}\n`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'BaoCao_Pheu_TuyenDung.csv';
    a.click();
    URL.revokeObjectURL(url);
    recruiterToast("Đã xuất file báo cáo CSV/Excel!");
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
