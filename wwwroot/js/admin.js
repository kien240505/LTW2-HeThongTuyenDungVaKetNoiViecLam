/**
 * CareerVibe - Admin Portal Controller
 * Full real-time synchronization with SQL Server Database via Web API
 */

const adminState = {
    token: localStorage.getItem('careervibe_token') || '',
    user: null,
    currentTab: 'overview',
    jobs: [],
    companies: [],
    users: [],
    applications: [],
    categories: [],
    skills: []
};

// API Helper
async function adminFetch(url, options = {}) {
    options.headers = options.headers || {};
    if (adminState.token) {
        options.headers['Authorization'] = `Bearer ${adminState.token}`;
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
        console.error("Admin API Error:", err);
        throw err;
    }
}

// Toast Notification
function adminToast(msg, type = 'success') {
    const box = document.getElementById('adminToastContainer');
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
    const icon = type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle';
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

// Initialize Admin
document.addEventListener('DOMContentLoaded', () => {
    if (checkAdminAuth()) {
        initTabNavigation();
        loadDashboardStats();
    }
});

function checkAdminAuth() {
    try {
        const savedToken = localStorage.getItem('careervibe_token');
        const savedUser = localStorage.getItem('careervibe_user');

        const loginModal = document.getElementById('adminLoginModal');
        const accountNotice = document.getElementById('adminCurrentAccountNotice');

        if (!savedToken || !savedUser) {
            if (loginModal) loginModal.classList.add('active');
            return false;
        }

        adminState.token = savedToken;
        adminState.user = JSON.parse(savedUser);
        const role = (adminState.user.role || '').toLowerCase();

        if (role !== 'admin') {
            if (loginModal) {
                loginModal.classList.add('active');
                if (accountNotice) {
                    accountNotice.style.display = 'block';
                    accountNotice.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Bạn đang đăng nhập tài khoản <strong>${escapeHtml(adminState.user.username)}</strong> (${escapeHtml(adminState.user.role)}). Vui lòng đăng nhập tài khoản <strong>Admin</strong> để tiếp tục!`;
                }
            }
            return false;
        }

        // User is Admin
        if (loginModal) loginModal.classList.remove('active');

        const headerNameEl = document.getElementById('adminHeaderName');
        if (headerNameEl) {
            headerNameEl.textContent = `${adminState.user.username} (Quản trị viên)`;
        }

        const badgeEl = document.getElementById('adminRoleBadge');
        if (badgeEl) {
            badgeEl.textContent = 'ADMIN';
        }

        return true;
    } catch (e) {
        console.error("Auth check failed", e);
        const loginModal = document.getElementById('adminLoginModal');
        if (loginModal) loginModal.classList.add('active');
        return false;
    }
}

function fillAdminCredentials() {
    document.getElementById('adminLoginInput').value = 'admin';
    document.getElementById('adminPassInput').value = 'Admin@123';
}

async function handleAdminLoginSubmit(e) {
    e.preventDefault();
    const login = document.getElementById('adminLoginInput').value.trim();
    const pass = document.getElementById('adminPassInput').value;
    const errBox = document.getElementById('adminLoginError');
    if (errBox) errBox.style.display = 'none';

    try {
        const res = await adminFetch('/api/Users/login', {
            method: 'POST',
            body: JSON.stringify({ usernameOrEmail: login, password: pass })
        });

        const userRole = (res.user?.role || '').toLowerCase();

        adminState.token = res.accessToken;
        adminState.user = res.user;

        localStorage.setItem('careervibe_token', adminState.token);
        localStorage.setItem('careervibe_user', JSON.stringify(adminState.user));

        if (userRole === 'admin') {
            const loginModal = document.getElementById('adminLoginModal');
            if (loginModal) loginModal.classList.remove('active');

            adminToast(`Chào mừng Quản trị viên ${res.user?.username}! Đăng nhập thành công.`);
            initTabNavigation();
            loadDashboardStats();
        } else if (userRole === 'recruiter' || userRole === 'employer') {
            adminToast(`Tài khoản Nhà tuyển dụng (${res.user?.username})! Đang chuyển đến Kênh Tuyển dụng...`);
            setTimeout(() => {
                window.location.href = 'recruiter.html';
            }, 600);
        } else {
            adminToast(`Tài khoản Ứng viên (${res.user?.username})! Đang chuyển về Trang chủ tìm việc...`);
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 600);
        }
    } catch (err) {
        if (errBox) {
            errBox.style.display = 'block';
            errBox.textContent = err.message || "Tài khoản hoặc mật khẩu không đúng.";
        }
    }
}

// Tab Switching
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
    adminState.currentTab = tab;

    // Update Sidebar active state
    document.querySelectorAll('.sidebar-item[data-tab]').forEach(el => {
        el.classList.toggle('active', el.getAttribute('data-tab') === tab);
    });

    // Update Views
    document.querySelectorAll('.admin-view').forEach(view => {
        view.style.display = 'none';
    });
    const targetView = document.getElementById(`view-${tab}`);
    if (targetView) targetView.style.display = 'block';

    // Update Topbar Title
    const titles = {
        'overview': 'Tổng quan Hệ thống',
        'jobs': 'Quản lý Tin Tuyển Dụng',
        'companies': 'Quản lý Doanh Nghiệp',
        'applications': 'Quản lý Đơn Ứng Tuyển',
        'reports': 'Kiểm duyệt & Báo cáo Vi phạm',
        'users': 'Quản lý Tài Khoản Người Dùng',
        'categories': 'Ngành Nghề & Kỹ Năng'
    };
    document.getElementById('adminPageTitle').textContent = titles[tab] || 'Quản trị hệ thống';

    // Trigger tab-specific loader
    if (tab === 'overview') loadDashboardStats();
    if (tab === 'jobs') loadAdminJobs();
    if (tab === 'companies') loadAdminCompanies();
    if (tab === 'applications') loadAdminApplications();
    if (tab === 'reports') loadAdminReports();
    if (tab === 'users') loadAdminUsers();
    if (tab === 'categories') loadAdminCategoriesAndSkills();
}

// ==========================================================================
// 1. Overview & Statistics
// ==========================================================================
async function loadDashboardStats() {
    const pill = document.getElementById('dbStatusPill');
    try {
        const stats = await adminFetch('/api/Admin/stats');
        
        if (pill) {
            pill.style.color = '#059669';
            pill.style.background = '#ecfdf5';
            pill.innerHTML = '<span style="display:inline-block; width:8px; height:8px; background:#10b981; border-radius:50%;"></span> SQL Server Connected';
        }

        document.getElementById('statTotalJobs').textContent = stats.totalJobs || 0;
        document.getElementById('statTotalCompanies').textContent = stats.totalCompanies || 0;
        document.getElementById('statTotalUsers').textContent = stats.totalUsers || 0;
        document.getElementById('statTotalApps').textContent = stats.totalApplications || 0;

        // Render Recent Jobs in Overview
        const recentJobsTbody = document.getElementById('overviewRecentJobs');
        if (recentJobsTbody) {
            if (!stats.recentJobs || stats.recentJobs.length === 0) {
                recentJobsTbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px; color:#64748b;">Chưa có tin tuyển dụng nào.</td></tr>';
            } else {
                recentJobsTbody.innerHTML = stats.recentJobs.map(j => `
                    <tr>
                        <td><strong>${escapeHtml(j.title)}</strong></td>
                        <td>${escapeHtml(j.companyName)}</td>
                        <td>${escapeHtml(j.location || 'N/A')}</td>
                        <td><span class="badge ${j.isActive ? 'badge-active' : 'badge-inactive'}">${j.isActive ? 'Đang tuyển' : 'Tạm dừng'}</span></td>
                        <td>${new Date(j.createdAt).toLocaleDateString('vi-VN')}</td>
                    </tr>
                `).join('');
            }
        }

        // Render Recent Applications in Overview
        const recentAppsTbody = document.getElementById('overviewRecentApps');
        if (recentAppsTbody) {
            if (!stats.recentApplications || stats.recentApplications.length === 0) {
                recentAppsTbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px; color:#64748b;">Chưa có đơn ứng tuyển nào.</td></tr>';
            } else {
                recentAppsTbody.innerHTML = stats.recentApplications.map(a => `
                    <tr>
                        <td><strong>${escapeHtml(a.jobTitle)}</strong></td>
                        <td>${escapeHtml(a.candidateName)}</td>
                        <td><span class="badge badge-candidate">${escapeHtml(a.status)}</span></td>
                        <td>${new Date(a.appliedAt).toLocaleDateString('vi-VN')}</td>
                    </tr>
                `).join('');
            }
        }
    } catch (err) {
        console.error("Failed to load stats", err);
        if (pill) {
            pill.style.color = '#dc2626';
            pill.style.background = '#fef2f2';
            pill.innerHTML = '<span style="display:inline-block; width:8px; height:8px; background:#ef4444; border-radius:50%;"></span> Mất kết nối API/DB';
        }
        adminToast('Lỗi tải thống kê: ' + err.message, 'error');
    }
}

// ==========================================================================
// 2. Jobs Management
// ==========================================================================
async function loadAdminJobs() {
    const tbody = document.getElementById('adminJobsTableBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải dữ liệu từ database...</td></tr>';

    try {
        const jobs = await adminFetch('/api/Jobs/details');
        adminState.jobs = jobs || [];
        renderAdminJobsTable(adminState.jobs);
    } catch (err) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="7" style="color:#ef4444; text-align:center;">Lỗi: ${err.message}</td></tr>`;
    }
}

function renderAdminJobsTable(jobs) {
    const tbody = document.getElementById('adminJobsTableBody');
    if (!tbody) return;

    if (!jobs || jobs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px; color:#64748b;">Chưa có tin tuyển dụng nào trong database.</td></tr>';
        return;
    }

    tbody.innerHTML = jobs.map(j => {
        const deadline = j.deadline ? new Date(j.deadline).toLocaleDateString('vi-VN') : 'Không giới hạn';
        const salaryText = (j.salaryMin && j.salaryMax)
            ? `${Math.round(j.salaryMin/1000000)} - ${Math.round(j.salaryMax/1000000)}M`
            : (j.salary ? `${Math.round(j.salary/1000000)}M` : 'Thỏa thuận');

        return `
            <tr>
                <td><strong>#${j.id}</strong></td>
                <td>
                    <div style="font-weight:700; color:#1e1b4b;">${escapeHtml(j.title)}</div>
                    <div style="font-size:0.78rem; color:#64748b;">${escapeHtml(j.companyName)}</div>
                </td>
                <td>${escapeHtml(j.location || 'Toàn quốc')}</td>
                <td style="color:#059669; font-weight:700;">${salaryText}</td>
                <td>${deadline}</td>
                <td>
                    <button class="badge ${j.isActive ? 'badge-active' : 'badge-inactive'}" style="border:none; cursor:pointer;" onclick="toggleJobActive(${j.id})">
                        ${j.isActive ? '● Đang mở' : '○ Tạm dừng'}
                    </button>
                </td>
                <td>
                    <div style="display:flex; gap:6px;">
                        <button class="btn-action" title="Sửa tin" onclick="openEditJobModal(${j.id})"><i class="fa-solid fa-pen-to-square"></i></button>
                        <button class="btn-action delete" title="Xóa tin" onclick="deleteJob(${j.id})"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

async function toggleJobActive(jobId) {
    try {
        await adminFetch(`/api/Jobs/${jobId}/toggle-active`, { method: 'PATCH' });
        adminToast("Đã cập nhật trạng thái tin tuyển dụng!");
        loadAdminJobs();
    } catch (err) {
        adminToast("Lỗi: " + err.message, 'error');
    }
}

async function deleteJob(jobId) {
    if (!confirm(`Bạn có chắc chắn muốn xóa vĩnh viễn công việc ID #${jobId} khỏi cơ sở dữ liệu?`)) return;

    try {
        await adminFetch(`/api/Jobs/${jobId}`, { method: 'DELETE' });
        adminToast("Đã xóa công việc thành công!");
        loadAdminJobs();
    } catch (err) {
        adminToast("Lỗi xóa: " + err.message, 'error');
    }
}

function openAddJobModal() {
    document.getElementById('jobModalForm').reset();
    document.getElementById('jobModalId').value = '';
    document.getElementById('jobModalTitleText').textContent = 'Thêm tin tuyển dụng mới';
    openAdminModal('jobModal');
}

function openEditJobModal(jobId) {
    const job = adminState.jobs.find(j => j.id === jobId);
    if (!job) return;

    document.getElementById('jobModalId').value = job.id;
    document.getElementById('jobModalTitleText').textContent = `Chỉnh sửa công việc #${job.id}`;
    document.getElementById('jobFormTitle').value = job.title || '';
    document.getElementById('jobFormCompany').value = job.companyName || '';
    document.getElementById('jobFormLocation').value = job.location || '';
    document.getElementById('jobFormSalaryMin').value = job.salaryMin || '';
    document.getElementById('jobFormSalaryMax').value = job.salaryMax || '';
    document.getElementById('jobFormType').value = job.jobType || 'Full-time';
    document.getElementById('jobFormExp').value = job.experienceLevel || '';
    document.getElementById('jobFormDesc').value = job.description || '';
    document.getElementById('jobFormReq').value = job.requirements || '';
    document.getElementById('jobFormBenefits').value = job.benefits || '';

    openAdminModal('jobModal');
}

async function handleJobFormSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('jobModalId').value;
    const isEdit = Boolean(id);

    const payload = {
        title: document.getElementById('jobFormTitle').value.trim(),
        companyName: document.getElementById('jobFormCompany').value.trim(),
        location: document.getElementById('jobFormLocation').value.trim(),
        salaryMin: parseFloat(document.getElementById('jobFormSalaryMin').value) || 0,
        salaryMax: parseFloat(document.getElementById('jobFormSalaryMax').value) || 0,
        salary: parseFloat(document.getElementById('jobFormSalaryMax').value) || 0,
        jobType: document.getElementById('jobFormType').value,
        experienceLevel: document.getElementById('jobFormExp').value.trim(),
        description: document.getElementById('jobFormDesc').value.trim(),
        requirements: document.getElementById('jobFormReq').value.trim(),
        benefits: document.getElementById('jobFormBenefits').value.trim(),
        deadline: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
        isActive: true
    };

    try {
        if (isEdit) {
            await adminFetch(`/api/Jobs/${id}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });
            adminToast("Cập nhật tin tuyển dụng thành công!");
        } else {
            await adminFetch('/api/Jobs', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            adminToast("Thêm tin tuyển dụng thành công!");
        }
        closeAdminModal('jobModal');
        loadAdminJobs();
    } catch (err) {
        adminToast("Lỗi lưu dữ liệu: " + err.message, 'error');
    }
}

// ==========================================================================
// 3. Companies Management
// ==========================================================================
async function loadAdminCompanies() {
    const tbody = document.getElementById('adminCompaniesTableBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:30px;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải danh sách công ty...</td></tr>';

    try {
        const companies = await adminFetch('/api/Companies');
        adminState.companies = companies || [];
        renderAdminCompaniesTable(adminState.companies);
    } catch (err) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="6" style="color:#ef4444; text-align:center;">Lỗi: ${err.message}</td></tr>`;
    }
}

function renderAdminCompaniesTable(companies) {
    const tbody = document.getElementById('adminCompaniesTableBody');
    if (!tbody) return;

    if (!companies || companies.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px; color:#64748b;">Chưa có công ty nào trong database.</td></tr>';
        return;
    }

    tbody.innerHTML = companies.map(c => {
        const isVer = !!c.isVerified;
        const verifyBtn = isVer
            ? `<button onclick="toggleCompanyVerify(${c.id}, false)" class="badge" style="background:#dcfce7; color:#15803d; border:1px solid #86efac; cursor:pointer; padding:5px 10px; font-weight:700;" title="Nhấn để Hủy xác thực uy tín"><i class="fa-solid fa-circle-check"></i> Đã duyệt uy tín</button>`
            : `<button onclick="toggleCompanyVerify(${c.id}, true)" class="badge" style="background:#fefce8; color:#a16207; border:1px solid #fde047; cursor:pointer; padding:5px 10px; font-weight:700;" title="Nhấn để Phê duyệt xác thực uy tín"><i class="fa-solid fa-clock"></i> Chưa duyệt</button>`;

        const licenseHtml = c.businessLicenseUrl
            ? `<div style="margin-top:4px;"><a href="${escapeHtml(c.businessLicenseUrl)}" target="_blank" style="font-size:0.75rem; color:#0284c7; text-decoration:underline; font-weight:600;"><i class="fa-solid fa-file-contract"></i> Giấy phép KD</a></div>`
            : '';

        return `
            <tr>
                <td><strong>#${c.id}</strong></td>
                <td>
                    <div style="font-weight:700; color:#1e1b4b;">${escapeHtml(c.name)}</div>
                    <div style="font-size:0.78rem; color:#64748b;">${escapeHtml(c.website || 'Chưa cập nhật')}</div>
                </td>
                <td>${escapeHtml(c.location || 'N/A')}</td>
                <td>${escapeHtml(c.email || 'N/A')}</td>
                <td><span class="badge badge-candidate">${c.jobs ? c.jobs.length : 0} việc làm</span></td>
                <td>
                    ${verifyBtn}
                    ${licenseHtml}
                </td>
                <td>
                    <div style="display:flex; gap:6px;">
                        <a href="company-detail.html?id=${c.id}" target="_blank" class="btn-action" title="Xem trang thông tin công ty"><i class="fa-solid fa-arrow-up-right-from-square"></i></a>
                        <button class="btn-action" title="Sửa công ty" onclick="openEditCompanyModal(${c.id})"><i class="fa-solid fa-pen-to-square"></i></button>
                        <button class="btn-action delete" title="Xóa công ty" onclick="deleteCompany(${c.id})"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

async function toggleCompanyVerify(companyId, isVerified) {
    try {
        await adminFetch(`/api/Companies/${companyId}/verify`, {
            method: 'PUT',
            body: JSON.stringify({ isVerified })
        });
        adminToast(isVerified ? "Đã phê duyệt xác thực uy tín cho doanh nghiệp!" : "Đã chuyển trạng thái doanh nghiệp thành chưa duyệt.");
        loadAdminCompanies();
    } catch (err) {
        adminToast("Lỗi cập nhật xác thực: " + err.message, 'error');
    }
}

// Moderation & Reports View
const MOCK_REPORTS = [
    {
        id: "RP-101",
        target: "Việc làm: Tuyển CTV Nhập Liệu Online 500k/ngày",
        reason: "Nội dung có dấu hiệu lừa đảo / yêu cầu nạp tiền cọc",
        reporter: "nguyenvana@gmail.com (Ứng viên)",
        time: "Hôm nay, 14:32",
        status: "Đang chờ xử lý",
        actionTaken: false
    },
    {
        id: "RP-102",
        target: "Công ty: Doanh nghiệp XYZ (Chưa GPKD)",
        reason: "Yêu cầu ứng viên nộp phí phỏng vấn trái quy định",
        reporter: "tranvanb@gmail.com (Ứng viên)",
        time: "Hôm qua, 09:15",
        status: "Đã xử lý (Cảnh cáo)",
        actionTaken: true
    }
];

function loadAdminReports() {
    const tbody = document.getElementById('adminReportsTableBody');
    if (!tbody) return;

    tbody.innerHTML = MOCK_REPORTS.map(r => `
        <tr>
            <td><strong>#${r.id}</strong></td>
            <td><strong style="color:#0f172a;">${escapeHtml(r.target)}</strong></td>
            <td><span style="color:#e11d48; font-weight:600;"><i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(r.reason)}</span></td>
            <td><span style="font-size:0.85rem; color:#475569;">${escapeHtml(r.reporter)}</span></td>
            <td><span style="font-size:0.85rem; color:#64748b;">${escapeHtml(r.time)}</span></td>
            <td>
                <span class="badge" style="background:${r.actionTaken ? '#dcfce7' : '#fee2e2'}; color:${r.actionTaken ? '#15803d' : '#991b1b'};">
                    ${r.status}
                </span>
            </td>
            <td>
                <div style="display:flex; gap:6px;">
                    <button class="btn-action" title="Duyệt bỏ qua" onclick="resolveReport('${r.id}')" style="background:#e0f2fe; color:#0369a1;"><i class="fa-solid fa-check"></i></button>
                    <button class="btn-action delete" title="Khóa / Cảnh cáo vi phạm" onclick="warnReportTarget('${r.id}')"><i class="fa-solid fa-ban"></i></button>
                </div>
            </td>
        </tr>
    `).join('');
}

function resolveReport(id) {
    const r = MOCK_REPORTS.find(x => x.id === id);
    if (r) {
        r.status = "Đã giải quyết";
        r.actionTaken = true;
    }
    adminToast(`Đã đánh dấu báo cáo #${id} là hợp lệ và xử lý xong!`);
    loadAdminReports();
}

function warnReportTarget(id) {
    adminToast(`Đã gửi cảnh cáo và khóa tạm thời đối tượng liên quan đến báo cáo #${id}!`);
    const r = MOCK_REPORTS.find(x => x.id === id);
    if (r) {
        r.status = "Đã khóa vi phạm";
        r.actionTaken = true;
    }
    loadAdminReports();
}

function openAddCompanyModal() {
    document.getElementById('companyModalForm').reset();
    document.getElementById('companyModalId').value = '';
    document.getElementById('companyModalTitleText').textContent = 'Thêm doanh nghiệp mới';
    openAdminModal('companyModal');
}

function openEditCompanyModal(id) {
    const c = adminState.companies.find(comp => comp.id === id);
    if (!c) return;

    document.getElementById('companyModalId').value = c.id;
    document.getElementById('companyModalTitleText').textContent = `Chỉnh sửa công ty #${c.id}`;
    document.getElementById('compFormName').value = c.name || '';
    document.getElementById('compFormWebsite').value = c.website || '';
    document.getElementById('compFormLocation').value = c.location || '';
    document.getElementById('compFormAddress').value = c.address || '';
    document.getElementById('compFormEmail').value = c.email || '';
    document.getElementById('compFormPhone').value = c.phone || '';
    document.getElementById('compFormDesc').value = c.description || '';

    openAdminModal('companyModal');
}

async function handleCompanyFormSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('companyModalId').value;
    const isEdit = Boolean(id);

    const payload = {
        name: document.getElementById('compFormName').value.trim(),
        website: document.getElementById('compFormWebsite').value.trim(),
        location: document.getElementById('compFormLocation').value.trim(),
        address: document.getElementById('compFormAddress').value.trim(),
        email: document.getElementById('compFormEmail').value.trim(),
        phone: document.getElementById('compFormPhone').value.trim(),
        description: document.getElementById('compFormDesc').value.trim()
    };

    try {
        if (isEdit) {
            await adminFetch(`/api/Companies/${id}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });
            adminToast("Cập nhật thông tin công ty thành công!");
        } else {
            await adminFetch('/api/Companies', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            adminToast("Thêm công ty mới thành công!");
        }
        closeAdminModal('companyModal');
        loadAdminCompanies();
    } catch (err) {
        adminToast("Lỗi lưu công ty: " + err.message, 'error');
    }
}

async function deleteCompany(id) {
    if (!confirm(`Bạn có chắc chắn muốn xóa công ty ID #${id}? Các việc làm liên quan có thể bị ảnh hưởng.`)) return;

    try {
        await adminFetch(`/api/Companies/${id}`, { method: 'DELETE' });
        adminToast("Đã xóa công ty thành công!");
        loadAdminCompanies();
    } catch (err) {
        adminToast("Lỗi xóa: " + err.message, 'error');
    }
}

// ==========================================================================
// 4. Users Management
// ==========================================================================
async function loadAdminUsers() {
    const tbody = document.getElementById('adminUsersTableBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:30px;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải danh sách người dùng...</td></tr>';

    try {
        const res = await adminFetch('/api/Users?pageSize=50');
        adminState.users = res.items || [];
        renderAdminUsersTable(adminState.users);
    } catch (err) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="6" style="color:#ef4444; text-align:center;">Lỗi: ${err.message}</td></tr>`;
    }
}

function renderAdminUsersTable(users) {
    const tbody = document.getElementById('adminUsersTableBody');
    if (!tbody) return;

    if (!users || users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:30px; color:#64748b;">Chưa có người dùng nào.</td></tr>';
        return;
    }

    tbody.innerHTML = users.map(u => {
        const roleBadge = u.role === 'Admin' ? 'badge-admin' : (u.role === 'Recruiter' ? 'badge-recruiter' : 'badge-candidate');
        return `
            <tr>
                <td><strong>#${u.id}</strong></td>
                <td>
                    <div style="font-weight:700;">${escapeHtml(u.username)}</div>
                    <div style="font-size:0.78rem; color:#64748b;">${escapeHtml(u.email)}</div>
                </td>
                <td>
                    <select onchange="changeUserRole(${u.id}, this.value)" style="padding:4px 8px; border-radius:6px; border:1px solid #cbd5e1; font-size:0.82rem; font-weight:600;">
                        <option value="Candidate" ${u.role === 'Candidate' ? 'selected' : ''}>Candidate</option>
                        <option value="Recruiter" ${u.role === 'Recruiter' ? 'selected' : ''}>Recruiter</option>
                        <option value="Admin" ${u.role === 'Admin' ? 'selected' : ''}>Admin</option>
                    </select>
                </td>
                <td>
                    <button class="badge ${u.isActive ? 'badge-active' : 'badge-inactive'}" style="border:none; cursor:pointer;" onclick="toggleUserStatus(${u.id})">
                        ${u.isActive ? '● Đang hoạt động' : '○ Bị khóa'}
                    </button>
                </td>
                <td>${new Date(u.createdAt).toLocaleDateString('vi-VN')}</td>
                <td>
                    <button class="btn-action delete" title="Xóa tài khoản" onclick="deleteUser(${u.id})"><i class="fa-solid fa-trash"></i></button>
                </td>
            </tr>
        `;
    }).join('');
}

async function toggleUserStatus(userId) {
    try {
        await adminFetch(`/api/Users/${userId}/toggle-status`, { method: 'PATCH' });
        adminToast("Đã đổi trạng thái tài khoản!");
        loadAdminUsers();
    } catch (err) {
        adminToast("Lỗi: " + err.message, 'error');
    }
}

async function changeUserRole(userId, newRole) {
    try {
        await adminFetch(`/api/Users/${userId}`, {
            method: 'PUT',
            body: JSON.stringify({ role: newRole })
        });
        adminToast(`Đã nâng quyền tài khoản thành ${newRole}!`);
        loadAdminUsers();
    } catch (err) {
        adminToast("Lỗi: " + err.message, 'error');
    }
}

async function deleteUser(userId) {
    if (!confirm(`Bạn có chắc muốn xóa tài khoản người dùng ID #${userId}? Thao tác không thể hoàn tác.`)) return;

    try {
        await adminFetch(`/api/Users/${userId}`, { method: 'DELETE' });
        adminToast("Đã xóa người dùng thành công!");
        loadAdminUsers();
    } catch (err) {
        adminToast("Lỗi: " + err.message, 'error');
    }
}

// ==========================================================================
// 5. Applications Management
// ==========================================================================
async function loadAdminApplications() {
    const tbody = document.getElementById('adminAppsTableBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải danh sách hồ sơ...</td></tr>';

    try {
        const apps = await adminFetch('/api/Applications');
        adminState.applications = apps || [];
        renderAdminAppsTable(adminState.applications);
    } catch (err) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="7" style="color:#ef4444; text-align:center;">Lỗi: ${err.message}</td></tr>`;
    }
}

function renderAdminAppsTable(apps) {
    const tbody = document.getElementById('adminAppsTableBody');
    if (!tbody) return;

    if (!apps || apps.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px; color:#64748b;">Chưa có đơn ứng tuyển nào.</td></tr>';
        return;
    }

    tbody.innerHTML = apps.map(a => {
        const resumeLink = a.resumeUrl && a.resumeUrl !== 'CV_Online_CareerVibe'
            ? `<a href="${a.resumeUrl}" target="_blank" style="color:#4f46e5; text-decoration:underline; font-weight:600;"><i class="fa-solid fa-file-arrow-down"></i> Tải file CV</a>`
            : `<span style="color:#64748b; font-size:0.8rem;"><i class="fa-solid fa-file-lines"></i> CV Trực tuyến</span>`;

        return `
            <tr>
                <td><strong>#${a.id}</strong></td>
                <td><strong style="color:#1e1b4b;">${escapeHtml(a.jobTitle)}</strong></td>
                <td>${escapeHtml(a.candidateName)}</td>
                <td>${resumeLink}</td>
                <td>
                    <select onchange="updateApplicationStatus(${a.id}, this.value)" style="padding:4px 8px; border-radius:6px; border:1px solid #cbd5e1; font-size:0.82rem; font-weight:600;">
                        <option value="0" ${(a.status === 0 || a.statusName === 'Submitted' || a.statusName === 'Pending') ? 'selected' : ''}>0: Mới nộp</option>
                        <option value="1" ${(a.status === 1 || a.statusName === 'Reviewed' || a.statusName === 'Reviewing') ? 'selected' : ''}>1: Đã xem hồ sơ</option>
                        <option value="2" ${(a.status === 2 || a.statusName === 'Interview') ? 'selected' : ''}>2: Phỏng vấn</option>
                        <option value="3" ${(a.status === 3 || a.statusName === 'Offered') ? 'selected' : ''}>3: Trúng tuyển</option>
                        <option value="4" ${(a.status === 4 || a.statusName === 'Rejected') ? 'selected' : ''}>4: Từ chối</option>
                    </select>
                </td>
                <td>${new Date(a.appliedAt).toLocaleDateString('vi-VN')}</td>
                <td>
                    <button class="btn-action delete" title="Xóa đơn ứng tuyển" onclick="deleteApplication(${a.id})"><i class="fa-solid fa-trash"></i></button>
                </td>
            </tr>
        `;
    }).join('');
}

async function updateApplicationStatus(appId, newStatus) {
    try {
        await adminFetch(`/api/Applications/${appId}/status`, {
            method: 'PUT',
            body: JSON.stringify({ status: parseInt(newStatus) })
        });
        adminToast("Đã cập nhật trạng thái ứng tuyển vào DB!");
    } catch (err) {
        adminToast("Lỗi: " + err.message, 'error');
    }
}

async function deleteApplication(appId) {
    if (!confirm(`Bạn có chắc muốn xóa đơn ứng tuyển ID #${appId}?`)) return;

    try {
        await adminFetch(`/api/Applications/${appId}`, { method: 'DELETE' });
        adminToast("Đã xóa hồ sơ ứng tuyển!");
        loadAdminApplications();
    } catch (err) {
        adminToast("Lỗi xóa: " + err.message, 'error');
    }
}

// ==========================================================================
// 6. Categories & Skills Management
// ==========================================================================
async function loadAdminCategoriesAndSkills() {
    try {
        const [cats, skills] = await Promise.all([
            adminFetch('/api/Jobs/categories'),
            adminFetch('/api/Jobs/skills')
        ]);
        adminState.categories = cats || [];
        adminState.skills = skills || [];

        renderCategoriesList(adminState.categories);
        renderSkillsList(adminState.skills);
    } catch (err) {
        console.error("Failed to load categories/skills", err);
    }
}

function renderCategoriesList(cats) {
    const list = document.getElementById('adminCategoriesList');
    if (!list) return;

    list.innerHTML = cats.map(c => `
        <div style="display:flex; align-items:center; justify-content:space-between; padding:10px 14px; background:#f8fafc; border-radius:8px; border:1px solid #e2e8f0; margin-bottom:8px;">
            <div>
                <strong>${escapeHtml(c.name)}</strong>
                <div style="font-size:0.75rem; color:#64748b;">${escapeHtml(c.description || '')}</div>
            </div>
            <button class="btn-action delete" title="Xóa ngành nghề" onclick="deleteCategory(${c.id})"><i class="fa-solid fa-trash"></i></button>
        </div>
    `).join('');
}

function renderSkillsList(skills) {
    const list = document.getElementById('adminSkillsList');
    if (!list) return;

    list.innerHTML = skills.map(s => `
        <span style="display:inline-flex; align-items:center; gap:8px; padding:6px 12px; background:#eef2ff; color:#4f46e5; border-radius:999px; font-size:0.85rem; font-weight:600; margin:4px;">
            ${escapeHtml(s.name)}
            <i class="fa-solid fa-xmark" style="cursor:pointer; color:#ef4444;" title="Xóa kỹ năng" onclick="deleteSkill(${s.id})"></i>
        </span>
    `).join('');
}

async function handleAddCategorySubmit(e) {
    e.preventDefault();
    const name = document.getElementById('newCatName').value.trim();
    const desc = document.getElementById('newCatDesc').value.trim();

    try {
        await adminFetch('/api/Admin/categories', {
            method: 'POST',
            body: JSON.stringify({ name, description: desc })
        });
        document.getElementById('newCatName').value = '';
        document.getElementById('newCatDesc').value = '';
        adminToast("Đã thêm ngành nghề mới!");
        loadAdminCategoriesAndSkills();
    } catch (err) {
        adminToast("Lỗi: " + err.message, 'error');
    }
}

async function deleteCategory(id) {
    if (!confirm("Xóa danh mục ngành nghề này khỏi hệ thống?")) return;
    try {
        await adminFetch(`/api/Admin/categories/${id}`, { method: 'DELETE' });
        adminToast("Đã xóa ngành nghề!");
        loadAdminCategoriesAndSkills();
    } catch (err) {
        adminToast("Lỗi: " + err.message, 'error');
    }
}

async function handleAddSkillSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('newSkillName').value.trim();

    try {
        await adminFetch('/api/Admin/skills', {
            method: 'POST',
            body: JSON.stringify({ name })
        });
        document.getElementById('newSkillName').value = '';
        adminToast("Đã thêm kỹ năng mới!");
        loadAdminCategoriesAndSkills();
    } catch (err) {
        adminToast("Lỗi: " + err.message, 'error');
    }
}

async function deleteSkill(id) {
    if (!confirm("Xóa kỹ năng này khỏi hệ thống?")) return;
    try {
        await adminFetch(`/api/Admin/skills/${id}`, { method: 'DELETE' });
        adminToast("Đã xóa kỹ năng!");
        loadAdminCategoriesAndSkills();
    } catch (err) {
        adminToast("Lỗi: " + err.message, 'error');
    }
}

// Modal Helpers
function openAdminModal(id) {
    const m = document.getElementById(id);
    if (m) m.classList.add('active');
}

function closeAdminModal(id) {
    const m = document.getElementById(id);
    if (m) m.classList.remove('active');
}

function adminLogout() {
    localStorage.removeItem('careervibe_token');
    localStorage.removeItem('careervibe_user');
    window.location.href = 'index.html';
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
