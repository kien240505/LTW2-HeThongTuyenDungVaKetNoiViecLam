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
        'payments': 'Duyệt Thanh Toán Gói Doanh Nghiệp',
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
    if (tab === 'payments') loadAdminTransactions();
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
        if (document.getElementById('statJobsSub')) {
            document.getElementById('statJobsSub').textContent = `Đang mở: ${stats.activeJobs || 0} • Ẩn: ${stats.hiddenJobs || 0}`;
        }

        document.getElementById('statTotalCompanies').textContent = stats.totalCompanies || 0;
        if (document.getElementById('statCompaniesSub')) {
            document.getElementById('statCompaniesSub').textContent = `Đã xác thực: ${stats.verifiedCompanies || 0} • Chờ: ${stats.pendingVerificationCompanies || 0}`;
        }

        if (document.getElementById('statActiveUsers')) {
            document.getElementById('statActiveUsers').textContent = stats.activeUsers ?? stats.totalUsers ?? 0;
        }
        if (document.getElementById('statUsersSub')) {
            document.getElementById('statUsersSub').textContent = `Tổng TK: ${stats.totalUsers || 0} (NV: ${stats.staffCount || 0})`;
        }

        if (document.getElementById('statSuccessfulConnections')) {
            document.getElementById('statSuccessfulConnections').textContent = stats.successfulConnections || 0;
        }
        if (document.getElementById('statAppsSub')) {
            document.getElementById('statAppsSub').textContent = `Tổng lượt nộp: ${stats.totalApplications || 0}`;
        }

        if (document.getElementById('statPlatformRevenue')) {
            const rev = Number(stats.platformRevenue || 0);
            document.getElementById('statPlatformRevenue').textContent = (rev / 1000000).toFixed(1) + ' Tr đ';
        }
        if (document.getElementById('statPendingReports')) {
            document.getElementById('statPendingReports').textContent = stats.pendingReportsCount || 0;
        }
        const pendingBadge = document.getElementById('sidebarPendingJobsBadge');
        if (pendingBadge) {
            const pCount = stats.pendingJobsCount || 0;
            pendingBadge.textContent = pCount;
            pendingBadge.style.display = pCount > 0 ? 'inline-block' : 'none';
        }
        const pendingPayBadge = document.getElementById('sidebarPendingPaymentsBadge');
        if (pendingPayBadge) {
            const payCount = stats.pendingTransactionsCount || 0;
            pendingPayBadge.textContent = payCount;
            pendingPayBadge.style.display = payCount > 0 ? 'inline-block' : 'none';
        }

        // Render Growth & Revenue Chart
        const chartEl = document.getElementById('overviewGrowthChart');
        if (chartEl && Array.isArray(stats.monthlyGrowth) && stats.monthlyGrowth.length > 0) {
            const maxJobs = Math.max(...stats.monthlyGrowth.map(m => m.jobs), 1);
            const maxRev = Math.max(...stats.monthlyGrowth.map(m => m.revenueMillions), 1);

            chartEl.innerHTML = stats.monthlyGrowth.map(m => {
                const jobHeight = Math.max(16, Math.round((m.jobs / maxJobs) * 110));
                const revHeight = Math.max(16, Math.round((m.revenueMillions / maxRev) * 110));
                return `
                    <div style="display:flex; flex-direction:column; align-items:center; gap:6px;">
                        <div style="display:flex; align-items:flex-end; gap:8px; height:125px;">
                            <div style="width:26px; height:${jobHeight}px; background:linear-gradient(180deg, #6366f1, #4f46e5); border-radius:6px 6px 0 0; position:relative;" title="Tin tuyển dụng: ${m.jobs}">
                                <span style="position:absolute; top:-18px; left:50%; transform:translateX(-50%); font-size:0.72rem; font-weight:700; color:#4f46e5;">${m.jobs}</span>
                            </div>
                            <div style="width:26px; height:${revHeight}px; background:linear-gradient(180deg, #34d399, #059669); border-radius:6px 6px 0 0; position:relative;" title="Doanh thu: ${m.revenueMillions} Triệu VNĐ">
                                <span style="position:absolute; top:-18px; left:50%; transform:translateX(-50%); font-size:0.72rem; font-weight:700; color:#059669;">${m.revenueMillions}M</span>
                            </div>
                        </div>
                        <div style="font-size:0.8rem; font-weight:700; color:#334155;">${escapeHtml(m.month)}</div>
                        <div style="font-size:0.7rem; color:#64748b;">${m.connections} kết nối</div>
                    </div>
                `;
            }).join('');
        }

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
// 2. Jobs Moderation (Read-Only Inspect, Hide/Show, Remove - NO EDIT)
// ==========================================================================
const POLICY_FLAG_KEYWORDS = ['nạp tiền', 'đặt cọc', 'việc nhẹ lương cao', 'chuyển khoản trước', 'thu phí', 'lừa đảo', 'tiền ảo', 'đa cấp'];

function detectPolicyFlags(job) {
    const text = `${job.title || ''} ${job.description || ''} ${job.requirements || ''} ${job.benefits || ''}`.toLowerCase();
    return POLICY_FLAG_KEYWORDS.filter(kw => text.includes(kw));
}

async function loadAdminJobs() {
    const tbody = document.getElementById('adminJobsTableBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải dữ liệu từ database...</td></tr>';

    try {
        const jobs = await adminFetch('/api/Admin/jobs');
        adminState.jobs = jobs || [];
        const pendingBadge = document.getElementById('sidebarPendingJobsBadge');
        if (pendingBadge) {
            const pCount = (adminState.jobs || []).filter(j => (j.approvalStatus || 'Approved') === 'Pending').length;
            pendingBadge.textContent = pCount;
            pendingBadge.style.display = pCount > 0 ? 'inline-block' : 'none';
        }
        filterAdminJobs();
    } catch (err) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="7" style="color:#ef4444; text-align:center;">Lỗi: ${err.message}</td></tr>`;
    }
}

function filterAdminJobs() {
    const q = (document.getElementById('adminJobSearch')?.value || '').toLowerCase().trim();
    const statusFilter = document.getElementById('adminJobStatusFilter')?.value || 'all';

    const filtered = (adminState.jobs || []).filter(j => {
        const matchesQuery = !q ||
            (j.title || '').toLowerCase().includes(q) ||
            (j.companyName || '').toLowerCase().includes(q) ||
            (j.location || '').toLowerCase().includes(q);

        if (!matchesQuery) return false;
        if (statusFilter === 'pending') return (j.approvalStatus || 'Approved') === 'Pending';
        if (statusFilter === 'rejected') return (j.approvalStatus || 'Approved') === 'Rejected';
        if (statusFilter === 'active') return j.isActive && (j.approvalStatus || 'Approved') === 'Approved';
        if (statusFilter === 'hidden') return !j.isActive && (j.approvalStatus || 'Approved') === 'Approved';
        if (statusFilter === 'flagged') return detectPolicyFlags(j).length > 0;
        return true;
    });

    renderAdminJobsTable(filtered);
}

function renderAdminJobsTable(jobs) {
    const tbody = document.getElementById('adminJobsTableBody');
    if (!tbody) return;

    if (!jobs || jobs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px; color:#64748b;">Không có tin tuyển dụng nào phù hợp bộ lọc.</td></tr>';
        return;
    }

    tbody.innerHTML = jobs.map(j => {
        const deadline = j.deadline ? new Date(j.deadline).toLocaleDateString('vi-VN') : 'Không giới hạn';
        const salaryText = (j.salaryMin && j.salaryMax)
            ? `${Math.round(j.salaryMin/1000000)} - ${Math.round(j.salaryMax/1000000)}M`
            : (j.salary ? `${Math.round(j.salary/1000000)}M` : 'Thỏa thuận');
        const flags = detectPolicyFlags(j);
        const flagBadge = flags.length > 0
            ? `<span class="badge" style="background:#fee2e2; color:#991b1b; font-size:0.72rem; margin-top:4px; display:inline-block;"><i class="fa-solid fa-triangle-exclamation"></i> Cảnh báo: ${escapeHtml(flags.join(', '))}</span>`
            : '';

        const approval = j.approvalStatus || 'Approved';
        let approvalBadge = '';
        if (approval === 'Pending') {
            approvalBadge = `<span class="badge" style="background:#fef3c7; color:#b45309; font-weight:700; display:inline-block; margin-bottom:4px;">⏳ Chờ Admin duyệt</span>`;
        } else if (approval === 'Rejected') {
            approvalBadge = `<span class="badge" style="background:#fee2e2; color:#b91c1c; font-weight:700; display:inline-block; margin-bottom:4px;">❌ Đã từ chối</span>`;
        } else {
            approvalBadge = `<button class="badge ${j.isActive ? 'badge-active' : 'badge-inactive'}" style="border:none; cursor:pointer;" onclick="toggleJobActive(${j.id})" title="Nhấn để Ẩn / Hiện tin tuyển dụng">${j.isActive ? '● Đã duyệt • Hiển thị' : '○ Đã duyệt • Đã ẩn'}</button>`;
        }

        return `
            <tr>
                <td><strong>#${j.id}</strong></td>
                <td>
                    <div style="font-weight:700; color:#1e1b4b;">${escapeHtml(j.title)}</div>
                    <div style="font-size:0.78rem; color:#64748b;">${escapeHtml(j.companyName)}</div>
                    ${flagBadge}
                </td>
                <td>${escapeHtml(j.location || 'Toàn quốc')}</td>
                <td style="color:#059669; font-weight:700;">${salaryText}</td>
                <td>${deadline}</td>
                <td>${approvalBadge}</td>
                <td>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                        <button class="btn-action" title="Kiểm tra nội dung tin" onclick="inspectJobModeration(${j.id})" style="background:#eef2ff; color:#4f46e5;"><i class="fa-solid fa-eye"></i></button>
                        ${approval !== 'Approved' ? `<button class="btn-action" title="Phê duyệt cho hiển thị" onclick="approveAdminJob(${j.id})" style="background:#dcfce7; color:#15803d;"><i class="fa-solid fa-check"></i></button>` : ''}
                        ${approval === 'Pending' ? `<button class="btn-action" title="Từ chối duyệt" onclick="rejectAdminJob(${j.id})" style="background:#fee2e2; color:#b91c1c;"><i class="fa-solid fa-xmark"></i></button>` : ''}
                        ${approval === 'Approved' ? `<button class="btn-action" title="${j.isActive ? 'Ẩn tin vi phạm' : 'Hiện lại tin'}" onclick="toggleJobActive(${j.id})" style="background:#fef3c7; color:#b45309;"><i class="fa-solid ${j.isActive ? 'fa-eye-slash' : 'fa-check'}"></i></button>` : ''}
                        <button class="btn-action delete" title="Gỡ bỏ tin vĩnh viễn" onclick="deleteJob(${j.id})"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function inspectJobModeration(jobId) {
    const job = adminState.jobs.find(j => j.id === jobId);
    if (!job) return;

    const flags = detectPolicyFlags(job);
    const body = document.getElementById('jobInspectModalBody');
    const footer = document.getElementById('jobInspectModalFooter');

    body.innerHTML = `
        ${flags.length > 0 ? `
            <div style="background:#fef2f2; border:1px solid #fecaca; color:#991b1b; padding:12px; border-radius:8px; margin-bottom:14px; font-size:0.85rem;">
                <strong><i class="fa-solid fa-triangle-exclamation"></i> Phát hiện từ khóa nghi ngờ sai phạm chính sách:</strong> ${escapeHtml(flags.join(', '))}
            </div>
        ` : `
            <div style="background:#f0fdf4; border:1px solid #bbf7d0; color:#166534; padding:10px 12px; border-radius:8px; margin-bottom:14px; font-size:0.84rem;">
                <i class="fa-solid fa-shield-check"></i> Chưa phát hiện từ khóa lừa đảo tự động. Vui lòng rà soát thủ công nội dung bên dưới.
            </div>
        `}
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:14px; margin-bottom:14px;">
            <div style="font-size:1.1rem; font-weight:800; color:#1e1b4b;">${escapeHtml(job.title)}</div>
            <div style="font-size:0.85rem; color:#475569; margin-top:4px;">
                <strong>Doanh nghiệp:</strong> ${escapeHtml(job.companyName)} • <strong>Địa điểm:</strong> ${escapeHtml(job.location)} • <strong>Hình thức:</strong> ${escapeHtml(job.jobType)}
            </div>
        </div>
        <div style="margin-bottom:12px;">
            <strong style="font-size:0.85rem; color:#334155;">Mô tả công việc:</strong>
            <div style="background:#fff; border:1px solid #e2e8f0; padding:10px; border-radius:6px; font-size:0.86rem; white-space:pre-wrap; margin-top:4px;">${escapeHtml(job.description || 'Không có')}</div>
        </div>
        <div style="margin-bottom:12px;">
            <strong style="font-size:0.85rem; color:#334155;">Yêu cầu ứng viên:</strong>
            <div style="background:#fff; border:1px solid #e2e8f0; padding:10px; border-radius:6px; font-size:0.86rem; white-space:pre-wrap; margin-top:4px;">${escapeHtml(job.requirements || 'Không có')}</div>
        </div>
        <div>
            <strong style="font-size:0.85rem; color:#334155;">Quyền lợi:</strong>
            <div style="background:#fff; border:1px solid #e2e8f0; padding:10px; border-radius:6px; font-size:0.86rem; white-space:pre-wrap; margin-top:4px;">${escapeHtml(job.benefits || 'Không có')}</div>
        </div>
    `;

    const approval = job.approvalStatus || 'Approved';
    footer.innerHTML = `
        <button type="button" class="btn-action" style="width:auto; padding:8px 16px;" onclick="closeAdminModal('jobInspectModal')">Đóng</button>
        ${approval !== 'Approved' ? `
            <button type="button" onclick="approveAdminJob(${job.id}); closeAdminModal('jobInspectModal');" style="background:#10b981; color:#fff; border:none; padding:8px 16px; border-radius:6px; font-weight:700; cursor:pointer;">
                <i class="fa-solid fa-check-double"></i> Duyệt bài &amp; Hiển thị
            </button>
        ` : `
            <button type="button" onclick="toggleJobActive(${job.id}); closeAdminModal('jobInspectModal');" style="background:#f59e0b; color:#fff; border:none; padding:8px 16px; border-radius:6px; font-weight:600; cursor:pointer;">
                <i class="fa-solid ${job.isActive ? 'fa-eye-slash' : 'fa-check'}"></i> ${job.isActive ? 'Ẩn tin tuyển dụng' : 'Hiển thị lại tin'}
            </button>
        `}
        ${approval === 'Pending' ? `
            <button type="button" onclick="rejectAdminJob(${job.id}); closeAdminModal('jobInspectModal');" style="background:#f97316; color:#fff; border:none; padding:8px 16px; border-radius:6px; font-weight:700; cursor:pointer;">
                <i class="fa-solid fa-ban"></i> Từ chối duyệt
            </button>
        ` : ''}
        <button type="button" onclick="deleteJob(${job.id}); closeAdminModal('jobInspectModal');" style="background:#ef4444; color:#fff; border:none; padding:8px 16px; border-radius:6px; font-weight:600; cursor:pointer;">
            <i class="fa-solid fa-trash"></i> Gỡ bỏ vĩnh viễn
        </button>
    `;

    openAdminModal('jobInspectModal');
}

async function approveAdminJob(jobId) {
    try {
        const res = await adminFetch(`/api/Admin/jobs/${jobId}/approve`, {
            method: 'PATCH',
            body: JSON.stringify({ note: 'Đã được Admin kiểm duyệt và phê duyệt hiển thị' })
        });
        adminToast(res.message || 'Đã phê duyệt tin tuyển dụng!');
        loadAdminJobs();
        loadDashboardStats();
    } catch (err) {
        adminToast('Lỗi duyệt bài: ' + err.message, 'error');
    }
}

async function rejectAdminJob(jobId) {
    const reason = prompt('Nhập lý do từ chối duyệt tin tuyển dụng (nếu có):', 'Nội dung chưa đáp ứng tiêu chuẩn kiểm duyệt.') || 'Nội dung chưa đáp ứng tiêu chuẩn kiểm duyệt.';
    try {
        const res = await adminFetch(`/api/Admin/jobs/${jobId}/reject`, {
            method: 'PATCH',
            body: JSON.stringify({ note: reason })
        });
        adminToast(res.message || 'Đã từ chối tin tuyển dụng.', 'info');
        loadAdminJobs();
        loadDashboardStats();
    } catch (err) {
        adminToast('Lỗi từ chối: ' + err.message, 'error');
    }
}

// ==========================================================================
// 2b. Enterprise Package Payments Approval
// ==========================================================================
async function loadAdminTransactions() {
    const tbody = document.getElementById('adminPaymentsTableBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:30px;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải danh sách giao dịch thanh toán...</td></tr>';

    try {
        const list = await adminFetch('/api/Admin/transactions');
        adminState.transactions = list || [];
        const pendingPayBadge = document.getElementById('sidebarPendingPaymentsBadge');
        if (pendingPayBadge) {
            const payCount = (adminState.transactions || []).filter(t => t.status === 'Pending').length;
            pendingPayBadge.textContent = payCount;
            pendingPayBadge.style.display = payCount > 0 ? 'inline-block' : 'none';
        }
        filterAdminTransactions();
    } catch (err) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="8" style="color:#ef4444; text-align:center;">Lỗi: ${escapeHtml(err.message)}</td></tr>`;
    }
}

function filterAdminTransactions() {
    const st = document.getElementById('adminPaymentStatusFilter')?.value || 'all';
    const list = (adminState.transactions || []).filter(t => st === 'all' || t.status === st);
    const tbody = document.getElementById('adminPaymentsTableBody');
    if (!tbody) return;

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:30px; color:#64748b;">Không có giao dịch nào phù hợp bộ lọc.</td></tr>';
        return;
    }

    tbody.innerHTML = list.map(t => {
        const dt = t.paidAt || t.createdAt;
        const dateStr = dt ? new Date(dt).toLocaleString('vi-VN') : '';
        const amtStr = `${Number(t.amount || 0).toLocaleString('vi-VN')} VNĐ`;
        let badgeHtml = '';
        if (t.status === 'Pending') {
            badgeHtml = `<span class="badge" style="background:#fef3c7; color:#b45309; font-weight:700;">⏳ Chờ Admin duyệt</span>`;
        } else if (t.status === 'Completed') {
            badgeHtml = `<span class="badge badge-active">✅ Đã duyệt &amp; Kích hoạt</span>`;
        } else {
            badgeHtml = `<span class="badge" style="background:#fee2e2; color:#b91c1c; font-weight:700;">❌ Đã từ chối</span>`;
        }

        return `
            <tr>
                <td><strong>${escapeHtml(t.transactionCode)}</strong></td>
                <td><div style="font-weight:700; color:#1e1b4b;">${escapeHtml(t.companyName || ('Company #' + t.companyId))}</div></td>
                <td>
                    <div style="font-weight:600;">${escapeHtml(t.planName || t.planCode)}</div>
                    ${t.note ? `<div style="font-size:0.75rem; color:#64748b;">${escapeHtml(t.note)}</div>` : ''}
                </td>
                <td style="font-weight:800; color:#059669;">${amtStr}</td>
                <td><span class="badge" style="background:#eef2ff; color:#4338ca;">${escapeHtml(t.paymentMethod)}</span></td>
                <td style="font-size:0.8rem; color:#64748b;">${dateStr}</td>
                <td>${badgeHtml}</td>
                <td>
                    <div style="display:flex; gap:6px;">
                        ${t.status === 'Pending' ? `
                            <button class="btn-action" title="Duyệt thanh toán &amp; Kích hoạt gói" onclick="approveAdminTransaction(${t.id})" style="background:#dcfce7; color:#15803d;"><i class="fa-solid fa-check"></i></button>
                            <button class="btn-action" title="Từ chối giao dịch" onclick="rejectAdminTransaction(${t.id})" style="background:#fee2e2; color:#b91c1c;"><i class="fa-solid fa-xmark"></i></button>
                        ` : `<span style="font-size:0.78rem; color:#94a3b8;">Đã xử lý</span>`}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

async function approveAdminTransaction(id) {
    if (!confirm('Xác nhận doanh nghiệp đã thanh toán và kích hoạt gói dịch vụ ngay?')) return;
    try {
        const res = await adminFetch(`/api/Admin/transactions/${id}/approve`, {
            method: 'PATCH',
            body: JSON.stringify({ note: 'Admin đã xác nhận thanh toán & kích hoạt gói' })
        });
        adminToast(res.message || 'Đã duyệt thanh toán và kích hoạt gói thành công!');
        loadAdminTransactions();
        loadDashboardStats();
    } catch (err) {
        adminToast('Lỗi duyệt thanh toán: ' + err.message, 'error');
    }
}

async function rejectAdminTransaction(id) {
    const reason = prompt('Nhập lý do từ chối giao dịch:', 'Chưa nhận được khoản thanh toán từ doanh nghiệp.') || 'Chưa nhận được khoản thanh toán.';
    try {
        const res = await adminFetch(`/api/Admin/transactions/${id}/reject`, {
            method: 'PATCH',
            body: JSON.stringify({ note: reason })
        });
        adminToast(res.message || 'Đã từ chối giao dịch.', 'info');
        loadAdminTransactions();
        loadDashboardStats();
    } catch (err) {
        adminToast('Lỗi từ chối: ' + err.message, 'error');
    }
}

async function toggleJobActive(jobId) {
    try {
        await adminFetch(`/api/Jobs/${jobId}/toggle-active`, { method: 'PATCH' });
        adminToast("Đã cập nhật trạng thái hiển thị tin tuyển dụng!");
        loadAdminJobs();
    } catch (err) {
        adminToast("Lỗi: " + err.message, 'error');
    }
}

async function deleteJob(jobId) {
    if (!confirm(`Bạn có chắc chắn muốn gỡ bỏ vĩnh viễn tin tuyển dụng ID #${jobId} khỏi hệ thống?`)) return;

    try {
        await adminFetch(`/api/Jobs/${jobId}`, { method: 'DELETE' });
        adminToast("Đã gỡ bỏ tin tuyển dụng thành công!");
        loadAdminJobs();
    } catch (err) {
        adminToast("Lỗi gỡ tin: " + err.message, 'error');
    }
}

// ==========================================================================
// 3. Companies Management
// ==========================================================================
async function loadAdminCompanies() {
    const tbody = document.getElementById('adminCompaniesTableBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải danh sách công ty...</td></tr>';

    try {
        const companies = await adminFetch('/api/Companies');
        adminState.companies = companies || [];
        filterAdminCompanies();
    } catch (err) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="7" style="color:#ef4444; text-align:center;">Lỗi: ${err.message}</td></tr>`;
    }
}

function filterAdminCompanies() {
    const filter = document.getElementById('adminCompanyVerifyFilter')?.value || 'all';
    const filtered = (adminState.companies || []).filter(c => {
        if (filter === 'verified') return !!c.isVerified;
        if (filter === 'pending') return !c.isVerified;
        return true;
    });
    renderAdminCompaniesTable(filtered);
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

// Moderation & Reports View (Connected to SQL Server /api/Admin/reports)
async function loadAdminReports() {
    const tbody = document.getElementById('adminReportsTableBody');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải báo cáo vi phạm...</td></tr>';

    try {
        const role = document.getElementById('reportFilterRole')?.value || '';
        const status = document.getElementById('reportFilterStatus')?.value || '';
        const params = new URLSearchParams();
        if (role) params.append('reporterRole', role);
        if (status) params.append('status', status);

        const reports = await adminFetch(`/api/Admin/reports${params.toString() ? '?' + params.toString() : ''}`);
        adminState.reports = reports || [];

        if (adminState.reports.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:30px; color:#64748b;">Không có báo cáo vi phạm nào phù hợp bộ lọc.</td></tr>';
            return;
        }

        tbody.innerHTML = adminState.reports.map(r => {
            const roleBadge = r.reporterRole === 'Recruiter'
                ? '<span class="badge badge-recruiter">Nhà tuyển dụng</span>'
                : '<span class="badge badge-candidate">Ứng viên</span>';

            let statusBadge = '<span class="badge" style="background:#fee2e2; color:#991b1b;">⏳ Chờ xử lý</span>';
            if (r.status === 'Resolved') {
                statusBadge = '<span class="badge" style="background:#dcfce7; color:#15803d;">✅ Đã xử lý</span>';
            } else if (r.status === 'Dismissed') {
                statusBadge = '<span class="badge" style="background:#f1f5f9; color:#475569;">⚪ Đã bỏ qua</span>';
            }

            const timeStr = r.createdAt ? new Date(r.createdAt).toLocaleString('vi-VN') : '';

            return `
                <tr>
                    <td><strong>#RP-${r.id}</strong></td>
                    <td>
                        ${roleBadge}
                        <div style="font-size:0.78rem; color:#475569; margin-top:4px;">${escapeHtml(r.reporterName)}</div>
                    </td>
                    <td>
                        <div style="font-weight:700; color:#0f172a;">${escapeHtml(r.targetTitle)}</div>
                        <span class="badge" style="background:#fef3c7; color:#b45309; font-size:0.72rem; margin-top:3px;">${escapeHtml(r.category)}</span>
                    </td>
                    <td>
                        <div style="color:#e11d48; font-weight:600; font-size:0.86rem;"><i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(r.reason)}</div>
                        ${r.adminNote ? `<div style="font-size:0.78rem; color:#059669; margin-top:4px;"><i class="fa-solid fa-note-sticky"></i> Ghi chú Admin: ${escapeHtml(r.adminNote)}</div>` : ''}
                    </td>
                    <td><span style="font-size:0.82rem; color:#64748b;">${timeStr}</span></td>
                    <td>${statusBadge}</td>
                    <td>
                        <div style="display:flex; gap:6px;">
                            <button class="btn-action" title="Xử lý & Cảnh cáo/Gỡ vi phạm" onclick="handleResolveReport(${r.id}, 'Resolved')" style="background:#dcfce7; color:#15803d;"><i class="fa-solid fa-gavel"></i></button>
                            <button class="btn-action" title="Bỏ qua báo cáo" onclick="handleResolveReport(${r.id}, 'Dismissed')" style="background:#f1f5f9; color:#475569;"><i class="fa-solid fa-check"></i></button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="7" style="color:#ef4444; text-align:center;">Lỗi tải báo cáo: ${err.message}</td></tr>`;
    }
}

async function handleResolveReport(id, status) {
    const defaultNote = status === 'Resolved'
        ? 'Đã xác minh vi phạm và xử lý (ẩn/gỡ nội dung hoặc khóa tài khoản liên quan).'
        : 'Đã kiểm tra, chưa đủ cơ sở vi phạm.';
    const adminNote = prompt(status === 'Resolved' ? 'Nhập ghi chú xử lý vi phạm:' : 'Nhập lý do bỏ qua báo cáo:', defaultNote);
    if (adminNote === null) return;

    try {
        await adminFetch(`/api/Admin/reports/${id}/resolve`, {
            method: 'PUT',
            body: JSON.stringify({ status, adminNote })
        });
        adminToast(status === 'Resolved' ? `Đã xử lý xong báo cáo #RP-${id}!` : `Đã bỏ qua báo cáo #RP-${id}.`);
        loadAdminReports();
    } catch (err) {
        adminToast("Lỗi xử lý báo cáo: " + err.message, 'error');
    }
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
        const res = await adminFetch('/api/Users?pageSize=200');
        adminState.users = res.items || [];
        filterAdminUsers();
    } catch (err) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="6" style="color:#ef4444; text-align:center;">Lỗi: ${err.message}</td></tr>`;
    }
}

function filterAdminUsers() {
    const q = (document.getElementById('adminUserSearch')?.value || '').toLowerCase().trim();
    const roleFilter = document.getElementById('adminUserRoleFilter')?.value || 'all';
    const statusFilter = document.getElementById('adminUserStatusFilter')?.value || 'all';

    const filtered = (adminState.users || []).filter(u => {
        const matchesQuery = !q ||
            (u.username || '').toLowerCase().includes(q) ||
            (u.email || '').toLowerCase().includes(q);
        const matchesRole = roleFilter === 'all' || (u.role || '').toLowerCase() === roleFilter.toLowerCase();
        const matchesStatus = statusFilter === 'all' ||
            (statusFilter === 'active' && u.isActive) ||
            (statusFilter === 'locked' && !u.isActive);

        return matchesQuery && matchesRole && matchesStatus;
    });

    renderAdminUsersTable(filtered);
}

function renderAdminUsersTable(users) {
    const tbody = document.getElementById('adminUsersTableBody');
    if (!tbody) return;

    if (!users || users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:30px; color:#64748b;">Không tìm thấy người dùng nào phù hợp.</td></tr>';
        return;
    }

    tbody.innerHTML = users.map(u => {
        const roleLower = (u.role || '').toLowerCase();
        return `
            <tr>
                <td><strong>#${u.id}</strong></td>
                <td>
                    <div style="font-weight:700;">${escapeHtml(u.username)}</div>
                    <div style="font-size:0.78rem; color:#64748b;">${escapeHtml(u.email)}</div>
                </td>
                <td>
                    <select onchange="changeUserRole(${u.id}, this.value)" style="padding:5px 8px; border-radius:6px; border:1px solid #cbd5e1; font-size:0.82rem; font-weight:600;">
                        <option value="Candidate" ${roleLower === 'candidate' ? 'selected' : ''}>Ứng viên (Candidate)</option>
                        <option value="Recruiter" ${roleLower === 'recruiter' ? 'selected' : ''}>Nhà tuyển dụng (Recruiter)</option>
                        <option value="Moderator" ${roleLower === 'moderator' ? 'selected' : ''}>NV Kiểm duyệt (Moderator)</option>
                        <option value="Accountant" ${roleLower === 'accountant' ? 'selected' : ''}>NV Kế toán (Accountant)</option>
                        <option value="Admin" ${roleLower === 'admin' ? 'selected' : ''}>Super Admin</option>
                    </select>
                </td>
                <td>
                    <button class="badge ${u.isActive ? 'badge-active' : 'badge-inactive'}" style="border:none; cursor:pointer;" onclick="toggleUserStatus(${u.id})" title="${u.isActive ? 'Nhấn để khóa tài khoản' : 'Nhấn để khôi phục tài khoản'}">
                        ${u.isActive ? '● Đang hoạt động' : '○ Đã khóa'}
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
// 6. Master Data Management (Categories, Skills, Levels, Locations)
// ==========================================================================
async function loadAdminCategoriesAndSkills() {
    try {
        const [cats, skills, masterData] = await Promise.all([
            adminFetch('/api/Jobs/categories'),
            adminFetch('/api/Jobs/skills'),
            adminFetch('/api/Admin/master-data')
        ]);
        adminState.categories = cats || [];
        adminState.skills = skills || [];
        adminState.masterData = masterData || [];

        renderCategoriesList(adminState.categories);
        renderSkillsList(adminState.skills);
        renderMasterDataList('Level', 'adminLevelsList');
        renderMasterDataList('Location', 'adminLocationsList');
    } catch (err) {
        console.error("Failed to load master data", err);
    }
}

function renderMasterDataList(type, containerId) {
    const list = document.getElementById(containerId);
    if (!list) return;

    const items = (adminState.masterData || []).filter(m => m.type === type);
    if (items.length === 0) {
        list.innerHTML = '<div style="color:#64748b; font-size:0.85rem;">Chưa có dữ liệu danh mục.</div>';
        return;
    }

    list.innerHTML = items.map(item => `
        <div style="display:flex; align-items:center; justify-content:space-between; padding:10px 14px; background:#f8fafc; border-radius:8px; border:1px solid #e2e8f0; margin-bottom:8px;">
            <div>
                <strong>${escapeHtml(item.name)}</strong>
                ${item.description ? `<div style="font-size:0.75rem; color:#64748b;">${escapeHtml(item.description)}</div>` : ''}
            </div>
            <button class="btn-action delete" title="Xóa mục này" onclick="deleteMasterData(${item.id})"><i class="fa-solid fa-trash"></i></button>
        </div>
    `).join('');
}

async function handleAddMasterDataSubmit(e, type) {
    e.preventDefault();
    const nameInput = document.getElementById(type === 'Level' ? 'newLevelName' : 'newLocationName');
    const descInput = document.getElementById(type === 'Level' ? 'newLevelDesc' : 'newLocationDesc');

    const name = nameInput.value.trim();
    const description = descInput.value.trim();

    try {
        await adminFetch('/api/Admin/master-data', {
            method: 'POST',
            body: JSON.stringify({ type, name, description })
        });
        nameInput.value = '';
        descInput.value = '';
        adminToast(type === 'Level' ? 'Đã thêm cấp bậc mới!' : 'Đã thêm khu vực địa lý mới!');
        loadAdminCategoriesAndSkills();
    } catch (err) {
        adminToast("Lỗi: " + err.message, 'error');
    }
}

async function deleteMasterData(id) {
    if (!confirm("Xóa mục danh mục chuẩn hóa này khỏi hệ thống?")) return;
    try {
        await adminFetch(`/api/Admin/master-data/${id}`, { method: 'DELETE' });
        adminToast("Đã xóa mục danh mục!");
        loadAdminCategoriesAndSkills();
    } catch (err) {
        adminToast("Lỗi: " + err.message, 'error');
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
