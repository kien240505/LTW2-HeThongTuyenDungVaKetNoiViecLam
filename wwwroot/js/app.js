/**
 * CareerVibe - Modern Talent & Career Platform
 * Single Page Application JavaScript Controller
 */

function getUserScopedKey(prefix) {
    const u = state.currentUser;
    if (!u) return `${prefix}_guest`;
    const uid = u.id || u.username || u.email || 'guest';
    return `${prefix}_${String(uid).toLowerCase()}`;
}

// Application State
const DEFAULT_CV_TEMPLATE = {
    themeColor: "#4f46e5",
    avatar: "",
    fullName: "Nguyễn Văn Anh",
    title: "Senior Fullstack .NET & React Engineer",
    email: "vananh.nguyen@email.com",
    phone: "0912 345 678",
    address: "Hà Nội, Việt Nam",
    portfolio: "linkedin.com/in/vananh-dev",
    summary: "Kỹ sư phần mềm với hơn 4 năm kinh nghiệm phát triển hệ thống web quy mô lớn bằng ASP.NET Core và React. Đam mê thiết kế kiến trúc Microservices sạch sẽ, hiệu năng cao và giải quyết các bài toán kỹ thuật phức tạp."
};

const state = {
    currentUser: null,
    token: null,
    jobs: [],
    companies: [],
    categories: [],
    activeTab: 'all',
    currentJobDetail: null,
    favoriteJobIds: [],
    cvData: { ...DEFAULT_CV_TEMPLATE,
        experiences: [
            {
                title: "Senior Software Engineer",
                company: "FPT Tech Solutions",
                duration: "2023 - Hiện tại",
                desc: "Thiết kế và triển khai hệ thống Microservices backend xử lý hơn 2 triệu giao dịch/ngày. Tối ưu hóa truy vấn SQL Server giúp giảm 45% thời gian phản hồi API."
            },
            {
                title: "Software Developer",
                company: "ABC Technology",
                duration: "2021 - 2023",
                desc: "Phát triển các module ứng dụng quản trị doanh nghiệp với ASP.NET Core Web API và React/TypeScript."
            }
        ],
        educations: [
            {
                degree: "Kỹ sư Công nghệ Thông tin",
                school: "Đại học Bách Khoa Hà Nội",
                year: "2017 - 2021",
                gpa: "Tốt nghiệp loại Giỏi (GPA 3.4/4.0)"
            }
        ],
        projects: [
            {
                name: "Hệ thống sàn việc làm CareerVibe",
                role: "Fullstack Developer / Tech Lead",
                desc: "Xây dựng hệ thống web kết nối ứng viên và nhà tuyển dụng bằng ASP.NET Core Web API, Entity Framework và HTML5/CSS3 hiện đại. Tích hợp tính năng tạo CV tương tác thời gian thực."
            }
        ],
        skills: ["C#", "ASP.NET Core", "React", "TypeScript", "SQL Server", "Docker", "Microservices", "RESTful API", "Git", "Clean Architecture"]
    }
};

// ==========================================================================
// API Helpers
// ==========================================================================
async function apiFetch(url, options = {}) {
    options.headers = options.headers || {};
    if (state.token) {
        options.headers['Authorization'] = `Bearer ${state.token}`;
    }
    if (!(options.body instanceof FormData) && !options.headers['Content-Type']) {
        options.headers['Content-Type'] = 'application/json';
    }

    try {
        const response = await fetch(url, options);
        if (response.status === 204) return null;
        
        const data = await response.json();
        if (!response.ok) {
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
            throw new Error(errorMsg || `Lỗi ${response.status}: Đã có lỗi xảy ra`);
        }
        return data;
    } catch (err) {
        console.error("API Error:", err);
        throw err;
    }
}

// Toast notification helper
function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation';
    
    toast.innerHTML = `
        <div class="toast-icon"><i class="fa-solid ${icon}"></i></div>
        <div class="toast-msg">${message}</div>
    `;

    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(50px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// Format Currency
function formatSalary(job) {
    if (job.salaryMin && job.salaryMax) {
        const min = Math.round(job.salaryMin / 1000000);
        const max = Math.round(job.salaryMax / 1000000);
        return `${min} - ${max} Triệu`;
    }
    if (job.salary && job.salary > 0) {
        return `Tới ${Math.round(job.salary / 1000000)} Triệu`;
    }
    return 'Thỏa thuận';
}

// ==========================================================================
// Initialization
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    loadSavedAuth();
    loadSavedCV();
    updateFavoritesUI();
    loadPublicStats();
    loadCategories();
    loadFeaturedAds();
    loadJobs();
    loadCompanies();
    initEventListeners();
    populateCVForm();
    renderCVPreview();
});

function focusJobSearch() {
    const hero = document.getElementById('heroSection');
    if (hero) hero.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => {
        const kw = document.getElementById('searchKeyword');
        if (kw) kw.focus();
    }, 350);
}

async function loadFeaturedAds() {
    const grid = document.getElementById('featuredAdsGrid');
    if (!grid) return;

    try {
        const jobs = await apiFetch('/api/Jobs/featured');
        renderFeaturedAds(jobs || []);
    } catch (err) {
        console.error('Failed to load featured ad jobs', err);
        grid.innerHTML = '<div style="color:#64748b; font-size:0.88rem; padding:12px;">Đang cập nhật tin nổi bật...</div>';
    }
}

let featuredBannerIndex = 0;
let featuredBannerTotal = 0;
let featuredBannerTimer = null;

function renderFeaturedAds(jobs) {
    const track = document.getElementById('featuredAdsGrid');
    const dotsEl = document.getElementById('featuredBannerDots');
    if (!track) return;

    const list = (jobs || []).slice(0, 10);
    featuredBannerTotal = list.length;
    featuredBannerIndex = 0;

    if (list.length === 0) {
        track.innerHTML = '<div style="color:#64748b; font-size:0.88rem; padding:24px;">Chưa có tin nổi bật nào.</div>';
        if (dotsEl) dotsEl.innerHTML = '';
        return;
    }

    const gradients = [
        'linear-gradient(135deg, #312e81 0%, #4f46e5 55%, #06b6d4 100%)',
        'linear-gradient(135deg, #1e1b4b 0%, #7c3aed 60%, #ec4899 100%)',
        'linear-gradient(135deg, #064e3b 0%, #059669 55%, #0ea5e9 100%)',
        'linear-gradient(135deg, #0f172a 0%, #1d4ed8 60%, #38bdf8 100%)',
        'linear-gradient(135deg, #4c1d95 0%, #6d28d9 55%, #f59e0b 100%)'
    ];

    track.innerHTML = list.map((job, idx) => {
        const salaryBadge = formatSalary(job);
        const logoHtml = formatCompanyLogo(job.companyLogoUrl, job.companyName, 'fa-building');
        const bg = gradients[idx % gradients.length];
        const skillsHtml = (job.skills && job.skills.length > 0)
            ? job.skills.slice(0, 4).map(s => `<span style="background:rgba(255,255,255,0.16); color:#fff; padding:3px 10px; border-radius:999px; font-size:0.75rem; font-weight:600;">${escapeHtml(s)}</span>`).join('')
            : '';

        return `
            <div class="featured-banner-slide" style="background:${bg};">
                <div style="display:flex; align-items:center; gap:20px; flex:1; min-width:260px; z-index:1;">
                    <div class="company-logo" style="width:74px; height:74px; min-width:74px; border-radius:16px; background:#fff; padding:6px; box-shadow:0 8px 20px rgba(0,0,0,0.2);">
                        ${logoHtml}
                    </div>
                    <div style="min-width:0; flex:1;">
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                            <span style="background:linear-gradient(135deg, #f59e0b, #ea580c); color:#fff; font-size:0.7rem; font-weight:800; padding:3px 9px; border-radius:999px; letter-spacing:0.4px;">
                                <i class="fa-solid fa-fire"></i> TOP #${idx + 1} • QUẢNG CÁO
                            </span>
                            <span style="font-size:0.86rem; font-weight:700; color:#e0e7ff;">${escapeHtml(job.companyName || 'Doanh nghiệp hàng đầu')}</span>
                        </div>
                        <a onclick="openJobDetail(${job.id})" style="display:block; font-size:1.35rem; font-weight:800; color:#ffffff; margin-bottom:10px; cursor:pointer; line-height:1.3; text-shadow:0 2px 6px rgba(0,0,0,0.18);">
                            ${escapeHtml(job.title)}
                        </a>
                        <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
                            <span style="background:#dcfce7; color:#166534; font-weight:800; font-size:0.82rem; padding:4px 12px; border-radius:999px;"><i class="fa-solid fa-coins"></i> ${salaryBadge}</span>
                            <span style="background:rgba(255,255,255,0.18); color:#fff; font-weight:600; font-size:0.8rem; padding:4px 10px; border-radius:999px;"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(job.location || 'Toàn quốc')}</span>
                            <span style="background:rgba(255,255,255,0.18); color:#fff; font-weight:600; font-size:0.8rem; padding:4px 10px; border-radius:999px;">${escapeHtml(job.jobType || 'Toàn thời gian')}</span>
                            ${skillsHtml}
                        </div>
                    </div>
                </div>
                <div style="display:flex; flex-direction:column; gap:10px; flex-shrink:0; z-index:1; min-width:165px;">
                    <button type="button" onclick="openApplyModal(${job.id}, '${escapeHtml(job.title)}')" style="background:#ffffff; color:#312e81; border:none; padding:11px 20px; border-radius:10px; font-weight:800; font-size:0.9rem; cursor:pointer; box-shadow:0 6px 16px rgba(0,0,0,0.18);">
                        <i class="fa-solid fa-paper-plane"></i> Ứng tuyển ngay
                    </button>
                    <button type="button" onclick="openJobDetail(${job.id})" style="background:rgba(255,255,255,0.16); color:#fff; border:1px solid rgba(255,255,255,0.35); padding:9px 18px; border-radius:10px; font-weight:700; font-size:0.84rem; cursor:pointer;">
                        Xem chi tiết <i class="fa-solid fa-arrow-right"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');

    if (dotsEl) {
        dotsEl.innerHTML = list.map((_, idx) =>
            `<button type="button" class="featured-banner-dot ${idx === 0 ? 'active' : ''}" onclick="goToFeaturedBanner(${idx})" title="Banner #${idx + 1}"></button>`
        ).join('');
    }

    updateFeaturedBannerUI();
    startFeaturedBannerAutoPlay();
}

function updateFeaturedBannerUI() {
    const track = document.getElementById('featuredAdsGrid');
    const counter = document.getElementById('featuredBannerCounter');
    if (track) {
        track.style.transform = `translateX(-${featuredBannerIndex * 100}%)`;
    }
    if (counter && featuredBannerTotal > 0) {
        counter.textContent = `${featuredBannerIndex + 1} / ${featuredBannerTotal}`;
    }
    document.querySelectorAll('.featured-banner-dot').forEach((dot, idx) => {
        dot.classList.toggle('active', idx === featuredBannerIndex);
    });
}

function goToFeaturedBanner(idx) {
    if (featuredBannerTotal <= 0) return;
    featuredBannerIndex = ((idx % featuredBannerTotal) + featuredBannerTotal) % featuredBannerTotal;
    updateFeaturedBannerUI();
}

function scrollFeaturedAds(dir) {
    if (featuredBannerTotal <= 0) return;
    featuredBannerIndex = (featuredBannerIndex + dir + featuredBannerTotal) % featuredBannerTotal;
    updateFeaturedBannerUI();
}

function startFeaturedBannerAutoPlay() {
    if (featuredBannerTimer) clearInterval(featuredBannerTimer);
    if (featuredBannerTotal <= 1) return;
    featuredBannerTimer = setInterval(() => {
        scrollFeaturedAds(1);
    }, 4000);
}

function pauseFeaturedBanner() {
    if (featuredBannerTimer) {
        clearInterval(featuredBannerTimer);
        featuredBannerTimer = null;
    }
}

function resumeFeaturedBanner() {
    startFeaturedBannerAutoPlay();
}

// Load Live Real Database Stats
async function loadPublicStats() {
    try {
        const stats = await apiFetch(`/api/Jobs/stats?_t=${Date.now()}`);
        if (stats) {
            const heroStats = document.getElementById('heroStatsText');
            if (heroStats) {
                heroStats.textContent = `Hơn ${stats.totalJobs || 0} việc làm & ${stats.totalCompanies || 0} doanh nghiệp đang kết nối thực tế`;
            }
            const statJobs = document.getElementById('statJobsCount');
            if (statJobs) statJobs.textContent = stats.totalJobs || 0;

            const statComps = document.getElementById('statCompaniesCount');
            if (statComps) statComps.textContent = stats.totalCompanies || 0;

            const statCats = document.getElementById('statCategoriesCount');
            if (statCats) statCats.textContent = stats.totalCategories || 0;

            const statApps = document.getElementById('statAppsCount');
            if (statApps) statApps.textContent = stats.totalApplications || 0;
        }
    } catch (err) {
        console.error("Could not load public stats", err);
    }
}

// Load auth from localStorage
function loadSavedAuth() {
    try {
        const savedToken = localStorage.getItem('careervibe_token');
        const savedUser = localStorage.getItem('careervibe_user');
        if (savedToken && savedUser) {
            state.token = savedToken;
            state.currentUser = JSON.parse(savedUser);
            updateNavAuthUI();
        }
    } catch (e) {
        console.error("Failed to parse saved auth", e);
    }
    reloadUserScopedState();
}

function reloadUserScopedState() {
    try {
        state.favoriteJobIds = JSON.parse(localStorage.getItem(getUserScopedKey('careervibe_favorites')) || '[]');
    } catch (e) {
        state.favoriteJobIds = [];
    }
    loadSavedCV();
    updateFavoritesUI();
    if (state.jobs && state.jobs.length > 0) {
        renderJobsList(state.jobs);
    }
}

// Load CV from localStorage (scoped per account)
function loadSavedCV() {
    try {
        const savedCV = localStorage.getItem(getUserScopedKey('careervibe_cv'));
        if (savedCV) {
            state.cvData = JSON.parse(savedCV);
        } else {
            state.cvData = {
                ...state.cvData,
                fullName: state.currentUser ? (state.currentUser.username || '') : DEFAULT_CV_TEMPLATE.fullName,
                email: state.currentUser ? (state.currentUser.email || '') : DEFAULT_CV_TEMPLATE.email,
                phone: state.currentUser ? (state.currentUser.phoneNumber || '') : DEFAULT_CV_TEMPLATE.phone
            };
        }
        populateCVForm();
        renderCVPreview();
    } catch (e) {
        console.error("Failed to load saved CV", e);
    }
}

// Update Nav Bar with user state
function updateNavAuthUI() {
    const authActions = document.getElementById('navAuthActions');
    const userMenu = document.getElementById('navUserMenu');
    const userNameText = document.getElementById('userNameText');
    const userRoleText = document.getElementById('userRoleText');
    const userAvatarText = document.getElementById('userAvatarText');
    const recruiterLinks = document.querySelectorAll('.recruiter-only');
    const adminLinks = document.querySelectorAll('.admin-only');
    const navRecruiterLink = document.getElementById('navRecruiterLink');
    const navAdminLink = document.getElementById('navAdminLink');

    if (state.currentUser && state.token) {
        if (authActions) authActions.style.display = 'none';
        if (userMenu) userMenu.style.display = 'block';
        if (userNameText) userNameText.textContent = state.currentUser.username || state.currentUser.email;

        const rawRole = (state.currentUser.role || 'Candidate').toLowerCase();
        const isRecruiter = rawRole === 'recruiter' || rawRole === 'employer';
        const isAdmin = rawRole === 'admin';

        let roleDisplay = 'Ứng viên tìm việc';
        if (isRecruiter) roleDisplay = 'Nhà tuyển dụng';
        if (isAdmin) roleDisplay = 'Quản trị viên';

        if (userRoleText) userRoleText.textContent = roleDisplay;
        if (userAvatarText) {
            const firstLetter = (state.currentUser.username || state.currentUser.email || 'U')[0].toUpperCase();
            userAvatarText.textContent = firstLetter;
        }

        recruiterLinks.forEach(el => el.style.display = (isRecruiter || isAdmin) ? 'flex' : 'none');
        adminLinks.forEach(el => el.style.display = isAdmin ? 'flex' : 'none');

        const notifWrap = document.getElementById('navNotificationWrap');
        if (notifWrap) {
            notifWrap.style.display = 'block';
            loadCandidateNotifications();
        }
    } else {
        if (authActions) authActions.style.display = 'flex';
        if (userMenu) userMenu.style.display = 'none';
        const notifWrap = document.getElementById('navNotificationWrap');
        if (notifWrap) notifWrap.style.display = 'none';
        recruiterLinks.forEach(el => el.style.display = 'none');
        adminLinks.forEach(el => el.style.display = 'none');
    }
}

// ==========================================================================
// Data Fetching & Rendering
// ==========================================================================
async function loadCategories() {
    try {
        const cats = await apiFetch('/api/Jobs/categories');
        state.categories = cats || [];
        populateCategorySelect(cats);
    } catch (err) {
        console.error("Could not load categories", err);
    }
}

function populateCategorySelect(cats) {
    const select = document.getElementById('filterCategory');
    if (!select) return;
    select.innerHTML = '<option value="">Tất cả ngành nghề</option>';
    cats.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.name;
        select.appendChild(opt);
    });
}

async function loadJobs(filters = {}) {
    const jobsGrid = document.getElementById('jobsGrid');
    const jobsCount = document.getElementById('jobsCountText');
    if (jobsGrid) jobsGrid.innerHTML = '<div style="grid-column: 1/-1; text-align:center; padding: 40px; color: var(--text-muted);"><i class="fa-solid fa-spinner fa-spin fa-2x"></i><p style="margin-top:10px;">Đang tìm kiếm việc làm phù hợp...</p></div>';

    try {
        const params = new URLSearchParams();
        if (filters.keyword) params.append('keyword', filters.keyword);
        if (filters.location) params.append('location', filters.location);
        if (filters.jobType) params.append('jobType', filters.jobType);
        if (filters.categoryId) params.append('categoryId', filters.categoryId);

        const url = `/api/Jobs/details${params.toString() ? '?' + params.toString() : ''}`;
        const jobs = await apiFetch(url);
        state.jobs = jobs || [];

        if (!filters || (!filters.keyword && !filters.location && !filters.jobType && !filters.categoryId)) {
            state.allJobs = [...state.jobs];
            const statJobs = document.getElementById('statJobsCount');
            if (statJobs && state.jobs.length > 0) statJobs.textContent = state.jobs.length;
            ensureDiverseJobs();
        } else if (!state.allJobs || state.allJobs.length === 0) {
            state.allJobs = [...state.jobs];
        }

        renderJobsList(state.jobs);
        updateFavoritesUI();
        if (jobsCount) jobsCount.textContent = `Tìm thấy ${state.jobs.length} việc làm chất lượng`;
    } catch (err) {
        if (jobsGrid) jobsGrid.innerHTML = `<div style="grid-column: 1/-1; text-align:center; padding: 40px; color: var(--accent-coral);"><p>Không thể tải việc làm: ${err.message}</p></div>`;
    }
}

function formatCompanyLogo(rawUrl, altName, fallbackIcon = 'fa-building') {
    if (!rawUrl || typeof rawUrl !== 'string') {
        return `<i class="fa-solid ${fallbackIcon}"></i>`;
    }
    const cleanUrl = rawUrl.trim();
    if (!cleanUrl) {
        return `<i class="fa-solid ${fallbackIcon}"></i>`;
    }
    const src = cleanUrl.startsWith('/') ? cleanUrl : '/' + cleanUrl;
    return `<img src="${src}" alt="${escapeHtml(altName || '')}" class="company-logo-img" loading="lazy" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='inline-block';"><i class="fa-solid ${fallbackIcon}" style="display:none;"></i>`;
}

function renderJobsList(jobs) {
    const jobsGrid = document.getElementById('jobsGrid');
    if (!jobsGrid) return;

    if (!jobs || jobs.length === 0) {
        jobsGrid.innerHTML = `
            <div style="grid-column: 1/-1; text-align:center; padding: 50px 20px; background: #fff; border-radius: var(--radius-lg); border: 1px dashed var(--border-light);">
                <i class="fa-solid fa-briefcase fa-3x" style="color: var(--text-light); margin-bottom: 14px;"></i>
                <h3 style="font-size: 1.2rem; color: var(--text-primary); margin-bottom: 6px;">Chưa tìm thấy việc làm phù hợp</h3>
                <p style="color: var(--text-muted); font-size: 0.9rem;">Hãy thử thay đổi từ khóa tìm kiếm hoặc bỏ bớt các tiêu chí lọc nhé.</p>
                <button class="btn btn-outline btn-sm" style="margin-top: 16px;" onclick="resetSearchFilters()">Xem tất cả việc làm</button>
            </div>
        `;
        return;
    }

    jobsGrid.innerHTML = jobs.map(job => {
        const skillsHtml = (job.skills && job.skills.length > 0)
            ? job.skills.slice(0, 4).map(s => `<span class="skill-chip">${escapeHtml(s)}</span>`).join('')
            : '';
        
        const salaryBadge = formatSalary(job);
        const deadlineDate = job.deadline ? new Date(job.deadline).toLocaleDateString('vi-VN') : 'Còn nhận';
        const isFav = isJobFavorite(job.id);
        const logoHtml = formatCompanyLogo(job.companyLogoUrl, job.companyName, 'fa-building');

        const companyLinkHtml = job.companyId
            ? `<a href="company-detail.html?id=${job.companyId}" style="text-decoration:none; color:inherit; font-weight:600;" title="Xem trang thông tin ${escapeHtml(job.companyName)}">${escapeHtml(job.companyName || 'Công ty hàng đầu')} <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:0.7rem; opacity:0.6; margin-left:3px;"></i></a>`
            : escapeHtml(job.companyName || 'Công ty hàng đầu');

        const logoClickable = job.companyId
            ? `<a href="company-detail.html?id=${job.companyId}" title="Xem trang công ty ${escapeHtml(job.companyName)}">${logoHtml}</a>`
            : logoHtml;

        const urgentTag = job.isUrgent ? `<span style="background:#ffe4e6; color:#e11d48; font-size:0.7rem; font-weight:800; padding:2px 7px; border-radius:999px; margin-left:6px;"><i class="fa-solid fa-fire"></i> HOT</span>` : '';
        const boostTag = job.isBoosted ? `<span style="background:#f5f3ff; color:#7c3aed; font-size:0.7rem; font-weight:800; padding:2px 7px; border-radius:999px; margin-left:4px;"><i class="fa-solid fa-rocket"></i> Nổi bật</span>` : '';

        return `
            <div class="job-card" data-id="${job.id}" style="${job.isBoosted ? 'border-color:#c4b5fd; box-shadow:0 4px 18px rgba(124, 58, 237, 0.08);' : ''}">
                <div>
                    <div class="job-card-top">
                        <div class="company-logo">
                            ${logoClickable}
                        </div>
                        <div class="job-main-info">
                            <div class="job-title-row">
                                <a class="job-title-link" onclick="openJobDetail(${job.id})" title="${escapeHtml(job.title)}">${escapeHtml(job.title)}${urgentTag}${boostTag}</a>
                                <button class="btn-fav ${isFav ? 'active' : ''}" onclick="toggleFavoriteJob(${job.id}, event)" title="${isFav ? 'Bỏ lưu việc làm' : 'Lưu việc làm yêu thích'}">
                                    <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
                                </button>
                            </div>
                            <div class="job-company-name">${companyLinkHtml}</div>
                            <div class="job-badges-wrap">
                                <span class="badge-salary"><i class="fa-solid fa-coins"></i> ${salaryBadge}</span>
                                <span class="badge-location"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(job.location || 'Việt Nam')}</span>
                                <span class="badge-type">${escapeHtml(job.jobType || 'Toàn thời gian')}</span>
                                ${job.experienceLevel ? `<span class="badge-exp">${escapeHtml(job.experienceLevel)}</span>` : ''}
                            </div>
                        </div>
                    </div>
                    ${skillsHtml ? `<div class="job-skills-list">${skillsHtml}</div>` : ''}
                </div>
                <div class="job-card-bottom">
                    <div class="job-deadline">
                        <i class="fa-regular fa-clock"></i> Hạn: ${deadlineDate}
                    </div>
                    <div class="job-actions">
                        <button class="btn btn-outline btn-sm" onclick="openJobDetail(${job.id})">Chi tiết</button>
                        <button class="btn btn-primary btn-sm" onclick="openApplyModal(${job.id}, '${escapeHtml(job.title)}')">Ứng tuyển</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

async function loadCompanies() {
    const grid = document.getElementById('companiesGrid');
    if (!grid) return;

    try {
        const companies = await apiFetch('/api/Companies');
        state.companies = companies || [];
        renderCompaniesList(state.companies);
    } catch (err) {
        console.error("Failed to load companies", err);
    }
}

function renderCompaniesList(companies) {
    const grid = document.getElementById('companiesGrid');
    if (!grid) return;

    if (!companies || companies.length === 0) {
        grid.innerHTML = '<p style="text-align:center; grid-column:1/-1;">Đang cập nhật danh sách công ty...</p>';
        return;
    }

    grid.innerHTML = companies.map(c => {
        const logoHtml = formatCompanyLogo(c.logoUrl, c.name, 'fa-building-user');
        const jobCount = c.jobs ? c.jobs.length : 0;
        const officialAddr = c.address || c.location || 'Hà Nội / TP.HCM';

        return `
            <div class="company-card" style="cursor:pointer;" onclick="window.location.href='company-detail.html?id=${c.id}'">
                <div class="company-avatar-lg">
                    ${logoHtml}
                </div>
                <h3 style="transition:color 0.2s;">${escapeHtml(c.name)}</h3>
                <p>${escapeHtml(c.description || 'Đối tác công nghệ hàng đầu trên CareerVibe')}</p>
                <div style="margin-bottom: 8px; display:flex; align-items:center; justify-content:center; gap:8px; flex-wrap:wrap;">
                    <span class="company-meta-badge"><i class="fa-solid fa-briefcase"></i> ${jobCount} việc làm</span>
                    <span style="font-size:0.8rem; color:var(--text-muted);"><i class="fa-solid fa-city"></i> ${escapeHtml(c.location || 'Việt Nam')}</span>
                </div>
                <div style="font-size:0.78rem; color:#475569; margin-bottom:14px; line-height:1.4; min-height:34px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;" title="${escapeHtml(officialAddr)}">
                    <i class="fa-solid fa-location-dot" style="color:#ef4444;"></i> ${escapeHtml(officialAddr)}
                </div>
                <div style="display:flex; gap:6px;">
                    <a href="company-detail.html?id=${c.id}" class="btn btn-primary btn-sm" style="flex:1; text-decoration:none; font-size:0.78rem;" onclick="event.stopPropagation()">
                        <i class="fa-solid fa-building"></i> Chi tiết
                    </a>
                    <button type="button" class="btn btn-outline btn-sm" style="font-size:0.78rem; border-color:#ef4444; color:#dc2626;" onclick="event.stopPropagation(); openCompanyMapPinModal(${c.id})" title="Xem vị trí ghim trên bản đồ">
                        <i class="fa-solid fa-map-pin"></i> Bản đồ
                    </button>
                    <button type="button" class="btn btn-outline btn-sm" style="font-size:0.78rem;" onclick="event.stopPropagation(); filterByCompany('${escapeHtml(c.name)}')">
                        Việc làm
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function openCompanyMapPinModal(companyId) {
    const c = (state.companies || []).find(x => x.id === companyId);
    if (!c) return;

    let modal = document.getElementById('companyMapPinModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'companyMapPinModal';
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-card" style="max-width: 640px;">
                <div class="modal-header">
                    <h3 class="modal-title" id="mapPinModalTitle"><i class="fa-solid fa-map-location-dot" style="color:#ef4444;"></i> Vị trí trụ sở chính thức</h3>
                    <button class="modal-close-btn" onclick="closeModal('companyMapPinModal')"><i class="fa-solid fa-xmark"></i></button>
                </div>
                <div class="modal-body" style="padding: 18px;">
                    <div id="mapPinModalAddress" style="background:#fef2f2; border:1px solid #fecaca; color:#991b1b; padding:10px 14px; border-radius:10px; font-size:0.88rem; font-weight:600; margin-bottom:14px;"></div>
                    <div style="border-radius:12px; overflow:hidden; border:1px solid #e2e8f0; margin-bottom:14px;">
                        <iframe id="mapPinModalFrame" width="100%" height="320" style="border:0; display:block;" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src=""></iframe>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                        <a id="mapPinModalDetailLink" href="#" class="btn btn-outline btn-sm" style="text-decoration:none;"><i class="fa-solid fa-building"></i> Xem trang công ty</a>
                        <a id="mapPinModalExtLink" href="#" target="_blank" rel="noopener" class="btn btn-primary btn-sm" style="background:#ef4444; text-decoration:none;"><i class="fa-solid fa-diamond-turn-right"></i> Mở Google Maps chỉ đường</a>
                    </div>
                </div>
            </div>
        `;
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal('companyMapPinModal');
        });
        document.body.appendChild(modal);
    }

    const officialAddr = c.address || c.location || 'Việt Nam';
    document.getElementById('mapPinModalTitle').innerHTML = `<i class="fa-solid fa-map-location-dot" style="color:#ef4444;"></i> ${escapeHtml(c.name)}`;
    document.getElementById('mapPinModalAddress').innerHTML = `<i class="fa-solid fa-location-dot"></i> Địa chỉ chính thức: ${escapeHtml(officialAddr)}`;
    document.getElementById('mapPinModalFrame').src = `https://maps.google.com/maps?q=${encodeURIComponent(officialAddr)}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
    document.getElementById('mapPinModalDetailLink').href = `company-detail.html?id=${c.id}`;
    document.getElementById('mapPinModalExtLink').href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.name}, ${officialAddr}`)}`;

    openModal('companyMapPinModal');
}

// ==========================================================================
// Search & Filter Listeners
// ==========================================================================
function initEventListeners() {
    // Search Form Submit
    const searchForm = document.getElementById('searchForm');
    if (searchForm) {
        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            executeSearch();
        });
    }

    // Quick tags
    document.querySelectorAll('.tag-pill').forEach(pill => {
        pill.addEventListener('click', () => {
            const keyword = pill.getAttribute('data-tag');
            const searchInput = document.getElementById('searchKeyword');
            if (searchInput) searchInput.value = keyword;
            executeSearch();
        });
    });

    // User Dropdown toggle
    const userBtn = document.getElementById('userBtn');
    const userDropdown = document.getElementById('userDropdown');
    if (userBtn && userDropdown) {
        userBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            userDropdown.classList.toggle('show');
        });
        document.addEventListener('click', () => userDropdown.classList.remove('show'));
    }

    // Modal close triggers
    document.querySelectorAll('.modal-overlay').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal(modal.id);
        });
    });

    // Live CV Inputs
    const cvInputs = document.querySelectorAll('.cv-sync-input');
    cvInputs.forEach(input => {
        input.addEventListener('input', syncCVFromForm);
    });
}

function executeSearch() {
    const keyword = document.getElementById('searchKeyword')?.value.trim() || '';
    const location = document.getElementById('filterLocation')?.value || '';
    const categoryId = document.getElementById('filterCategory')?.value || '';
    const jobType = document.getElementById('filterJobType')?.value || '';

    loadJobs({ keyword, location, categoryId, jobType });

    // Scroll to jobs section
    const jobsSec = document.getElementById('jobsSection');
    if (jobsSec) jobsSec.scrollIntoView({ behavior: 'smooth' });
}

function resetSearchFilters() {
    if (document.getElementById('searchKeyword')) document.getElementById('searchKeyword').value = '';
    if (document.getElementById('filterLocation')) document.getElementById('filterLocation').value = '';
    if (document.getElementById('filterCategory')) document.getElementById('filterCategory').value = '';
    if (document.getElementById('filterJobType')) document.getElementById('filterJobType').value = '';

    const tabs = document.querySelectorAll('.section-tabs .tab-btn');
    if (tabs.length > 0) {
        tabs.forEach(b => b.classList.remove('active'));
        tabs[0].classList.add('active');
    }
    state.activeTab = 'all';
    if (state.allJobs && state.allJobs.length > 0) {
        state.jobs = [...state.allJobs];
        renderJobsList(state.jobs);
        updateFavoritesUI();
        const jobsCount = document.getElementById('jobsCountText');
        if (jobsCount) jobsCount.textContent = `Tìm thấy ${state.jobs.length} việc làm chất lượng`;
    } else {
        loadJobs();
    }
}

function filterByCompany(companyName) {
    const searchInput = document.getElementById('searchKeyword');
    if (searchInput) searchInput.value = companyName;
    executeSearch();
}

// ==========================================================================
// Job Detail & Quick Apply
// ==========================================================================
async function openJobDetail(jobId) {
    try {
        const job = await apiFetch(`/api/Jobs/${jobId}`);
        state.currentJobDetail = job;

        document.getElementById('detailTitle').textContent = job.title;
        const compEl = document.getElementById('detailCompany');
        if (compEl) {
            compEl.innerHTML = job.companyId
                ? `<a href="company-detail.html?id=${job.companyId}" style="color:var(--primary); text-decoration:none; font-weight:600;" title="Xem trang công ty ${escapeHtml(job.companyName)}"><i class="fa-solid fa-building"></i> ${escapeHtml(job.companyName)} <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:0.75rem;"></i></a>`
                : escapeHtml(job.companyName || 'Công ty hàng đầu');
        }

        const logoWrap = document.getElementById('detailCompanyLogoWrap');
        if (logoWrap) {
            const logoInner = formatCompanyLogo(job.companyLogoUrl, job.companyName, 'fa-building');
            logoWrap.innerHTML = job.companyId
                ? `<a href="company-detail.html?id=${job.companyId}" title="Xem trang công ty ${escapeHtml(job.companyName)}">${logoInner}</a>`
                : logoInner;
        }
        document.getElementById('detailSalary').textContent = formatSalary(job);
        document.getElementById('detailLocation').textContent = job.location || 'Toàn quốc';
        document.getElementById('detailJobType').textContent = job.jobType || 'Full-time';
        document.getElementById('detailExp').textContent = job.experienceLevel || 'Không yêu cầu';
        document.getElementById('detailDeadline').textContent = job.deadline ? new Date(job.deadline).toLocaleDateString('vi-VN') : 'Đang tuyển';
        
        document.getElementById('detailDescription').innerHTML = nl2br(job.description || 'Chưa cập nhật mô tả');
        document.getElementById('detailRequirements').innerHTML = nl2br(job.requirements || 'Chưa cập nhật yêu cầu');
        document.getElementById('detailBenefits').innerHTML = nl2br(job.benefits || 'Chưa cập nhật quyền lợi');

        const skillsWrap = document.getElementById('detailSkills');
        if (skillsWrap) {
            skillsWrap.innerHTML = (job.skills && job.skills.length > 0)
                ? job.skills.map(s => `<span class="skill-chip">${escapeHtml(s)}</span>`).join('')
                : '<span style="color:var(--text-muted); font-size:0.85rem;">Theo mô tả công việc</span>';
        }

        // Apply button in detail modal
        const applyBtn = document.getElementById('detailApplyBtn');
        if (applyBtn) {
            applyBtn.onclick = () => {
                closeModal('jobDetailModal');
                openApplyModal(job.id, job.title);
            };
        }

        // Sync Favorite button in detail modal
        const favBtn = document.getElementById('detailFavBtn');
        if (favBtn) {
            const isFav = isJobFavorite(job.id);
            favBtn.innerHTML = isFav 
                ? '<i class="fa-solid fa-heart" style="color:#e11d48;"></i> Đã lưu việc làm' 
                : '<i class="fa-regular fa-heart"></i> Lưu việc làm';
            favBtn.classList.toggle('active', isFav);
        }

        openModal('jobDetailModal');
    } catch (err) {
        showToast("Không thể tải thông tin chi tiết: " + err.message, 'error');
    }
}

function toggleApplyUploadBox() {
    const uploadBox = document.getElementById('applyUploadContainer');
    if (!uploadBox) return;
    if (uploadBox.style.display === 'none') {
        uploadBox.style.display = 'block';
    } else {
        uploadBox.style.display = 'none';
    }
}

function openApplyModal(jobId, jobTitle) {
    document.getElementById('applyJobId').value = jobId;
    document.getElementById('applyJobTitleText').textContent = jobTitle;

    // Prefill with stored candidate info or logged in user (scoped per account)
    const savedName = localStorage.getItem(getUserScopedKey('careervibe_candidate_name'));
    const savedEmail = localStorage.getItem(getUserScopedKey('careervibe_candidate_email'));
    const savedPhone = localStorage.getItem(getUserScopedKey('careervibe_candidate_phone'));

    if (state.currentUser) {
        document.getElementById('applyFullName').value = savedName || state.currentUser.username || '';
        document.getElementById('applyEmail').value = savedEmail || state.currentUser.email || '';
    } else {
        document.getElementById('applyFullName').value = savedName || state.cvData.fullName || '';
        document.getElementById('applyEmail').value = savedEmail || state.cvData.email || '';
    }
    const phoneInput = document.getElementById('applyPhone');
    if (phoneInput) phoneInput.value = savedPhone || (state.currentUser?.phoneNumber) || state.cvData.phone || '';

    // Check if there is already a saved CV in localStorage for this account
    const savedCvUrl = localStorage.getItem(getUserScopedKey('careervibe_saved_cv_url'));
    const savedCvName = localStorage.getItem(getUserScopedKey('careervibe_saved_cv_name'));
    const existingBox = document.getElementById('applyExistingCvBox');
    const uploadContainer = document.getElementById('applyUploadContainer');

    if (savedCvUrl && existingBox) {
        existingBox.style.display = 'block';
        const nameText = document.getElementById('applySavedCvNameText');
        if (nameText) nameText.textContent = savedCvName || 'CV_Cua_Ban.pdf';
        if (uploadContainer) uploadContainer.style.display = 'none';
    } else {
        if (existingBox) existingBox.style.display = 'none';
        if (uploadContainer) uploadContainer.style.display = 'block';
    }

    // Load multiple CVs if logged in
    loadApplyMultiCvs();

    openModal('applyModal');
}

async function loadApplyMultiCvs() {
    const box = document.getElementById('applyMultiCvBox');
    const select = document.getElementById('applyCvSelect');
    if (!box || !select || !state.token) {
        if (box) box.style.display = 'none';
        return;
    }

    try {
        const cvs = await apiFetch('/api/Profile/cvs');
        if (cvs && cvs.length > 0) {
            box.style.display = 'block';
            select.innerHTML = '<option value="">-- Chọn phiên bản CV hoặc tải mới bên dưới --</option>' +
                cvs.map(cv => `<option value="${escapeHtml(cv.fileUrl)}" ${cv.isDefault ? 'selected' : ''}>${escapeHtml(cv.title)}${cv.isDefault ? ' (Mặc định)' : ''}</option>`).join('');

            const defCv = cvs.find(c => c.isDefault) || cvs[0];
            if (defCv) {
                onApplyCvSelectChange(defCv.fileUrl, defCv.title);
            }
        } else {
            box.style.display = 'none';
        }
    } catch (e) {
        box.style.display = 'none';
    }
}

function onApplyCvSelectChange(url, titleOpt) {
    const existingBox = document.getElementById('applyExistingCvBox');
    const nameText = document.getElementById('applySavedCvNameText');
    const uploadContainer = document.getElementById('applyUploadContainer');

    if (url) {
        localStorage.setItem(getUserScopedKey('careervibe_saved_cv_url'), url);
        const name = titleOpt || url.split('/').pop();
        localStorage.setItem(getUserScopedKey('careervibe_saved_cv_name'), name);
        if (existingBox) existingBox.style.display = 'block';
        if (nameText) nameText.textContent = name;
        if (uploadContainer) uploadContainer.style.display = 'none';
    }
}

function applyCoverLetterTemplate(tpl) {
    const box = document.getElementById('applyCoverLetter');
    if (!box || !tpl) return;
    const jobTitle = document.getElementById('applyJobTitleText')?.textContent || 'vị trí đang tuyển';
    const templates = {
        fresher: `Kính gửi Bộ phận Tuyển dụng,\n\nTôi rất ấn tượng với môi trường chuyên nghiệp của Quý công ty và mong muốn ứng tuyển vị trí ${jobTitle}. Với nền tảng kiến thức vững chắc, tinh thần ham học hỏi và sự nhiệt huyết, tôi tin mình có thể nhanh chóng hòa nhập và đóng góp tích cực cho đội ngũ.\n\nTrân trọng!`,
        dev: `Kính gửi Anh/Chị HR & Technical Lead,\n\nTôi có kinh nghiệm thực chiến trong việc phát triển và tối ưu các hệ thống phần mềm. Tôi rất quan tâm đến cơ hội tại vị trí ${jobTitle} và đính kèm CV chi tiết về các dự án đã triển khai. Rất mong có cơ hội trao đổi thêm trong buổi phỏng vấn.\n\nTrân trọng!`,
        pro: `Kính gửi Ban Tuyển dụng,\n\nVới kinh nghiệm chuyên môn và khả năng phối hợp giải quyết vấn đề hiệu quả, tôi tự tin đáp ứng tốt các yêu cầu ở vị trí ${jobTitle}. Tôi rất mong được đóng góp vào các mục tiêu tăng trưởng sắp tới của Quý công ty.\n\nTrân trọng!`
    };
    box.value = templates[tpl] || '';
}

async function runCandidateAiCvReview() {
    const jobId = parseInt(document.getElementById('applyJobId')?.value || '0');
    const coverLetter = document.getElementById('applyCoverLetter')?.value.trim() || '';
    const box = document.getElementById('aiReviewResultBox');
    if (!jobId || !box) return;

    box.style.display = 'block';
    box.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> AI đang chấm điểm CV & Thư giới thiệu của bạn với JD...';

    try {
        const candidateSkills = (state.cvData?.skills || []).join(', ');
        const res = await apiFetch('/api/Ai/review-cv', {
            method: 'POST',
            body: JSON.stringify({ jobId, candidateSkills, coverLetter })
        });
        box.innerHTML = `
            <div><strong>🎯 Điểm tương thích dự kiến: <span style="color:#059669;">${res.score}%</span></strong></div>
            ${res.missingSkills && res.missingSkills.length > 0 ? `<div style="color:#b45309; margin-top:3px;"><strong>Kỹ năng cần bổ sung:</strong> ${escapeHtml(res.missingSkills.join(', '))}</div>` : ''}
            <ul style="margin:4px 0 0 16px; padding:0;">
                ${(res.suggestions || []).map(s => `<li>${escapeHtml(s)}</li>`).join('')}
            </ul>
        `;
    } catch (err) {
        box.innerHTML = `<span style="color:#ef4444;">Lỗi: ${escapeHtml(err.message)}</span>`;
    }
}

async function handleApplySubmit(e) {
    e.preventDefault();
    const jobId = parseInt(document.getElementById('applyJobId').value);
    const fullName = document.getElementById('applyFullName').value.trim();
    const email = document.getElementById('applyEmail').value.trim();
    const phone = document.getElementById('applyPhone') ? document.getElementById('applyPhone').value.trim() : '';
    const coverLetter = document.getElementById('applyCoverLetter').value.trim();
    const fileInput = document.getElementById('applyResumeFile');
    const submitBtn = document.getElementById('applySubmitBtn');
    
    let resumeUrl = '';

    // If new file chosen, upload it to /api/Files/upload and save for reuse
    if (fileInput && fileInput.files.length > 0) {
        const file = fileInput.files[0];
        const formData = new FormData();
        formData.append('file', file);

        try {
            if (submitBtn) submitBtn.disabled = true;
            showToast("Đang tải file CV lên hệ thống...", "success");
            const uploadRes = await apiFetch('/api/Files/upload', {
                method: 'POST',
                body: formData
            });
            resumeUrl = uploadRes.fileUrl || uploadRes.relativePath;

            // Save CV into localStorage for re-using across multiple jobs (scoped per account)
            localStorage.setItem(getUserScopedKey('careervibe_saved_cv_url'), resumeUrl);
            localStorage.setItem(getUserScopedKey('careervibe_saved_cv_name'), file.name);
        } catch (uploadErr) {
            if (submitBtn) submitBtn.disabled = false;
            showToast("Lỗi tải file CV: " + uploadErr.message, 'error');
            return;
        }
    } else {
        // Reuse previously saved CV if available
        const savedCvUrl = localStorage.getItem(getUserScopedKey('careervibe_saved_cv_url'));
        if (savedCvUrl) {
            resumeUrl = savedCvUrl;
        } else {
            resumeUrl = 'CV_Online_CareerVibe';
        }
    }

    // Persist contact details for future quick applies (scoped per account)
    if (fullName) localStorage.setItem(getUserScopedKey('careervibe_candidate_name'), fullName);
    if (email) localStorage.setItem(getUserScopedKey('careervibe_candidate_email'), email);
    if (phone) localStorage.setItem(getUserScopedKey('careervibe_candidate_phone'), phone);

    try {
        if (submitBtn) submitBtn.disabled = true;
        const applyPayload = {
            jobId: jobId,
            candidateId: 0,
            fullName: fullName,
            email: email,
            phone: phone,
            coverLetter: coverLetter,
            resumeUrl: resumeUrl
        };

        await apiFetch('/api/Applications', {
            method: 'POST',
            body: JSON.stringify(applyPayload)
        });

        closeModal('applyModal');
        showToast("🎉 Nộp hồ sơ ứng tuyển thành công! Bạn có thể tiếp tục dùng CV này nộp cho các vị trí khác mà không cần tải lại file.", 'success');
    } catch (err) {
        showToast("Lỗi nộp ứng tuyển: " + err.message, 'error');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

// ==========================================================================
// Online CV Builder
// ==========================================================================
function populateCVForm() {
    const d = state.cvData;
    if (document.getElementById('cvInputName')) document.getElementById('cvInputName').value = d.fullName || '';
    if (document.getElementById('cvInputTitle')) document.getElementById('cvInputTitle').value = d.title || '';
    if (document.getElementById('cvInputEmail')) document.getElementById('cvInputEmail').value = d.email || '';
    if (document.getElementById('cvInputPhone')) document.getElementById('cvInputPhone').value = d.phone || '';
    if (document.getElementById('cvInputAddress')) document.getElementById('cvInputAddress').value = d.address || '';
    if (document.getElementById('cvInputPortfolio')) document.getElementById('cvInputPortfolio').value = d.portfolio || '';
    if (document.getElementById('cvInputSummary')) document.getElementById('cvInputSummary').value = d.summary || '';
    if (document.getElementById('cvInputSkills')) document.getElementById('cvInputSkills').value = (d.skills || []).join(', ');

    updateThemeColorUI();
    updateAvatarUI();
    renderExperienceInputs();
    renderEducationInputs();
    renderProjectInputs();
}

function syncCVFromForm() {
    state.cvData.fullName = document.getElementById('cvInputName')?.value || '';
    state.cvData.title = document.getElementById('cvInputTitle')?.value || '';
    state.cvData.email = document.getElementById('cvInputEmail')?.value || '';
    state.cvData.phone = document.getElementById('cvInputPhone')?.value || '';
    state.cvData.address = document.getElementById('cvInputAddress')?.value || '';
    state.cvData.portfolio = document.getElementById('cvInputPortfolio')?.value || '';
    state.cvData.summary = document.getElementById('cvInputSummary')?.value || '';
    
    const skillsRaw = document.getElementById('cvInputSkills')?.value || '';
    state.cvData.skills = skillsRaw.split(',').map(s => s.trim()).filter(s => s.length > 0);

    renderCVPreview();
}

// Experience items management
function renderExperienceInputs() {
    const container = document.getElementById('cvExperienceList');
    if (!container) return;

    const list = state.cvData.experiences || [];
    if (list.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding:16px; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:8px; color:#64748b; font-size:0.85rem; margin-bottom:12px;">
                Chưa có kinh nghiệm làm việc nào. Bấm <strong>+ Thêm kinh nghiệm</strong> để thêm.
            </div>
        `;
        return;
    }

    container.innerHTML = list.map((exp, i) => `
        <div class="cv-input-item-card">
            <div class="cv-input-item-card-header">
                <span class="cv-input-item-card-title"><i class="fa-solid fa-briefcase" style="color:var(--primary);"></i> Kinh nghiệm #${i + 1}</span>
                <button type="button" class="btn-remove-item" onclick="removeCvExperience(${i})" title="Xóa mục này">
                    <i class="fa-solid fa-trash-can"></i> Xóa
                </button>
            </div>
            <div class="form-row">
                <div class="form-group" style="margin-bottom:10px;">
                    <label class="form-label" style="font-size:0.8rem;">Vị trí / Chức danh</label>
                    <input type="text" class="form-control" value="${escapeHtml(exp.title || '')}" oninput="updateCvExperience(${i}, 'title', this.value)" placeholder="Ví dụ: Backend Developer">
                </div>
                <div class="form-group" style="margin-bottom:10px;">
                    <label class="form-label" style="font-size:0.8rem;">Công ty / Tổ chức</label>
                    <input type="text" class="form-control" value="${escapeHtml(exp.company || '')}" oninput="updateCvExperience(${i}, 'company', this.value)" placeholder="Ví dụ: FPT Software">
                </div>
            </div>
            <div class="form-group" style="margin-bottom:10px;">
                <label class="form-label" style="font-size:0.8rem;">Thời gian làm việc</label>
                <input type="text" class="form-control" value="${escapeHtml(exp.duration || '')}" oninput="updateCvExperience(${i}, 'duration', this.value)" placeholder="Ví dụ: 06/2022 - Hiện tại">
            </div>
            <div class="form-group" style="margin-bottom:0;">
                <label class="form-label" style="font-size:0.8rem;">Mô tả công việc & Thành tựu đạt được</label>
                <textarea class="form-control" rows="2" oninput="updateCvExperience(${i}, 'desc', this.value)" placeholder="Mô tả các đóng góp, dự án chính, công nghệ ứng dụng...">${escapeHtml(exp.desc || '')}</textarea>
            </div>
        </div>
    `).join('');
}

function addCvExperience() {
    if (!state.cvData.experiences) state.cvData.experiences = [];
    state.cvData.experiences.push({ title: '', company: '', duration: '', desc: '' });
    renderExperienceInputs();
    renderCVPreview();
}

function updateCvExperience(index, field, val) {
    if (state.cvData.experiences && state.cvData.experiences[index]) {
        state.cvData.experiences[index][field] = val;
        renderCVPreview();
    }
}

function removeCvExperience(index) {
    if (state.cvData.experiences) {
        state.cvData.experiences.splice(index, 1);
        renderExperienceInputs();
        renderCVPreview();
    }
}

// Education items management
function renderEducationInputs() {
    const container = document.getElementById('cvEducationList');
    if (!container) return;

    const list = state.cvData.educations || [];
    if (list.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding:16px; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:8px; color:#64748b; font-size:0.85rem; margin-bottom:12px;">
                Chưa có học vấn nào. Bấm <strong>+ Thêm học vấn</strong> để thêm.
            </div>
        `;
        return;
    }

    container.innerHTML = list.map((edu, i) => `
        <div class="cv-input-item-card">
            <div class="cv-input-item-card-header">
                <span class="cv-input-item-card-title"><i class="fa-solid fa-graduation-cap" style="color:var(--primary);"></i> Học vấn #${i + 1}</span>
                <button type="button" class="btn-remove-item" onclick="removeCvEducation(${i})" title="Xóa mục này">
                    <i class="fa-solid fa-trash-can"></i> Xóa
                </button>
            </div>
            <div class="form-row">
                <div class="form-group" style="margin-bottom:10px;">
                    <label class="form-label" style="font-size:0.8rem;">Bằng cấp / Ngành học</label>
                    <input type="text" class="form-control" value="${escapeHtml(edu.degree || '')}" oninput="updateCvEducation(${i}, 'degree', this.value)" placeholder="Ví dụ: Cử nhân Công nghệ Thông tin">
                </div>
                <div class="form-group" style="margin-bottom:10px;">
                    <label class="form-label" style="font-size:0.8rem;">Trường / Tổ chức đào tạo</label>
                    <input type="text" class="form-control" value="${escapeHtml(edu.school || '')}" oninput="updateCvEducation(${i}, 'school', this.value)" placeholder="Ví dụ: Đại học Bách Khoa Hà Nội">
                </div>
            </div>
            <div class="form-row">
                <div class="form-group" style="margin-bottom:0;">
                    <label class="form-label" style="font-size:0.8rem;">Niên khóa / Năm tốt nghiệp</label>
                    <input type="text" class="form-control" value="${escapeHtml(edu.year || '')}" oninput="updateCvEducation(${i}, 'year', this.value)" placeholder="Ví dụ: 2018 - 2022">
                </div>
                <div class="form-group" style="margin-bottom:0;">
                    <label class="form-label" style="font-size:0.8rem;">Xếp loại / GPA / Thành tích</label>
                    <input type="text" class="form-control" value="${escapeHtml(edu.gpa || '')}" oninput="updateCvEducation(${i}, 'gpa', this.value)" placeholder="Ví dụ: GPA 3.5/4.0 - Loại Giỏi">
                </div>
            </div>
        </div>
    `).join('');
}

function addCvEducation() {
    if (!state.cvData.educations) state.cvData.educations = [];
    state.cvData.educations.push({ degree: '', school: '', year: '', gpa: '' });
    renderEducationInputs();
    renderCVPreview();
}

function updateCvEducation(index, field, val) {
    if (state.cvData.educations && state.cvData.educations[index]) {
        state.cvData.educations[index][field] = val;
        renderCVPreview();
    }
}

function removeCvEducation(index) {
    if (state.cvData.educations) {
        state.cvData.educations.splice(index, 1);
        renderEducationInputs();
        renderCVPreview();
    }
}

// Project & Certification items management
function renderProjectInputs() {
    const container = document.getElementById('cvProjectList');
    if (!container) return;

    const list = state.cvData.projects || [];
    if (list.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding:16px; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:8px; color:#64748b; font-size:0.85rem; margin-bottom:12px;">
                Chưa có dự án nào. Bấm <strong>+ Thêm dự án</strong> để giới thiệu sản phẩm nổi bật của bạn.
            </div>
        `;
        return;
    }

    container.innerHTML = list.map((proj, i) => `
        <div class="cv-input-item-card">
            <div class="cv-input-item-card-header">
                <span class="cv-input-item-card-title"><i class="fa-solid fa-diagram-project" style="color:var(--primary);"></i> Dự án / Chứng chỉ #${i + 1}</span>
                <button type="button" class="btn-remove-item" onclick="removeCvProject(${i})" title="Xóa mục này">
                    <i class="fa-solid fa-trash-can"></i> Xóa
                </button>
            </div>
            <div class="form-row">
                <div class="form-group" style="margin-bottom:10px;">
                    <label class="form-label" style="font-size:0.8rem;">Tên dự án hoặc Chứng chỉ</label>
                    <input type="text" class="form-control" value="${escapeHtml(proj.name || '')}" oninput="updateCvProject(${i}, 'name', this.value)" placeholder="Ví dụ: Ứng dụng Thương mại điện tử E-Shop">
                </div>
                <div class="form-group" style="margin-bottom:10px;">
                    <label class="form-label" style="font-size:0.8rem;">Vai trò / Thời gian</label>
                    <input type="text" class="form-control" value="${escapeHtml(proj.role || '')}" oninput="updateCvProject(${i}, 'role', this.value)" placeholder="Ví dụ: Team Leader & Backend Dev (2023)">
                </div>
            </div>
            <div class="form-group" style="margin-bottom:0;">
                <label class="form-label" style="font-size:0.8rem;">Mô tả dự án & Công nghệ sử dụng</label>
                <textarea class="form-control" rows="2" oninput="updateCvProject(${i}, 'desc', this.value)" placeholder="Mô tả bài toán, giải pháp và kết quả (React, .NET, PostgreSQL...)">${escapeHtml(proj.desc || '')}</textarea>
            </div>
        </div>
    `).join('');
}

function addCvProject() {
    if (!state.cvData.projects) state.cvData.projects = [];
    state.cvData.projects.push({ name: '', role: '', desc: '' });
    renderProjectInputs();
    renderCVPreview();
}

function updateCvProject(index, field, val) {
    if (state.cvData.projects && state.cvData.projects[index]) {
        state.cvData.projects[index][field] = val;
        renderCVPreview();
    }
}

function removeCvProject(index) {
    if (state.cvData.projects) {
        state.cvData.projects.splice(index, 1);
        renderProjectInputs();
        renderCVPreview();
    }
}

// Avatar upload & preview
function handleCvAvatarUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        showToast("Vui lòng chọn file hình ảnh (JPG, PNG, WebP)!", "error");
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        state.cvData.avatar = e.target.result;
        updateAvatarUI();
        renderCVPreview();
        showToast("Đã tải ảnh đại diện lên CV!", "success");
    };
    reader.readAsDataURL(file);
}

function removeCvAvatar() {
    state.cvData.avatar = '';
    const fileInput = document.getElementById('cvAvatarFile');
    if (fileInput) fileInput.value = '';
    updateAvatarUI();
    renderCVPreview();
    showToast("Đã gỡ ảnh đại diện khỏi CV", "info");
}

function updateAvatarUI() {
    const wrap = document.getElementById('cvAvatarPreviewWrap');
    if (!wrap) return;

    if (state.cvData.avatar) {
        wrap.innerHTML = `<img src="${state.cvData.avatar}" alt="Avatar" style="width:100%; height:100%; object-fit:cover;">`;
    } else {
        wrap.innerHTML = `<i class="fa-solid fa-user"></i>`;
    }
}

// Theme color selection
function setThemeColor(color) {
    state.cvData.themeColor = color;
    updateThemeColorUI();
    renderCVPreview();
}

function updateThemeColorUI() {
    const currentColor = (state.cvData.themeColor || '#4f46e5').toLowerCase();
    document.querySelectorAll('#cvThemeColorPickers .theme-color-btn').forEach(btn => {
        const onclickAttr = btn.getAttribute('onclick') || '';
        const match = onclickAttr.match(/#[0-9a-fA-F]{6}/);
        if (match && match[0].toLowerCase() === currentColor) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

// Skill suggestions chip click
function addSkillChip(skillName) {
    if (!state.cvData.skills) state.cvData.skills = [];
    
    // Check if skill already exists
    const exists = state.cvData.skills.some(s => s.toLowerCase() === skillName.toLowerCase());
    if (!exists) {
        state.cvData.skills.push(skillName);
        const input = document.getElementById('cvInputSkills');
        if (input) input.value = state.cvData.skills.join(', ');
        renderCVPreview();
        showToast(`Đã thêm kỹ năng: ${skillName}`, 'success');
    } else {
        showToast(`Kỹ năng "${skillName}" đã có trong danh sách!`, 'info');
    }
}

// Fill sample data
function fillSampleCV() {
    state.cvData = {
        themeColor: "#4f46e5",
        avatar: "",
        fullName: "Nguyễn Văn Anh",
        title: "Senior Fullstack .NET & React Engineer",
        email: "vananh.nguyen@email.com",
        phone: "0912 345 678",
        address: "Hà Nội, Việt Nam",
        portfolio: "linkedin.com/in/vananh-dev",
        summary: "Kỹ sư phần mềm với hơn 4 năm kinh nghiệm phát triển hệ thống web quy mô lớn bằng ASP.NET Core và React. Đam mê thiết kế kiến trúc Microservices sạch sẽ, hiệu năng cao và giải quyết các bài toán kỹ thuật phức tạp.",
        experiences: [
            {
                title: "Senior Software Engineer",
                company: "FPT Tech Solutions",
                duration: "2023 - Hiện tại",
                desc: "Thiết kế và triển khai hệ thống Microservices backend xử lý hơn 2 triệu giao dịch/ngày. Tối ưu hóa truy vấn SQL Server giúp giảm 45% thời gian phản hồi API."
            },
            {
                title: "Software Developer",
                company: "ABC Technology",
                duration: "2021 - 2023",
                desc: "Phát triển các module ứng dụng quản trị doanh nghiệp với ASP.NET Core Web API và React/TypeScript."
            }
        ],
        educations: [
            {
                degree: "Kỹ sư Công nghệ Thông tin",
                school: "Đại học Bách Khoa Hà Nội",
                year: "2017 - 2021",
                gpa: "Tốt nghiệp loại Giỏi (GPA 3.4/4.0)"
            }
        ],
        projects: [
            {
                name: "Hệ thống sàn việc làm CareerVibe",
                role: "Fullstack Developer / Tech Lead",
                desc: "Xây dựng hệ thống web kết nối ứng viên và nhà tuyển dụng bằng ASP.NET Core Web API, Entity Framework và HTML5/CSS3 hiện đại. Tích hợp tính năng tạo CV tương tác thời gian thực."
            }
        ],
        skills: ["C#", "ASP.NET Core", "React", "TypeScript", "SQL Server", "Docker", "Microservices", "RESTful API", "Git", "Clean Architecture"]
    };

    populateCVForm();
    renderCVPreview();
    showToast("Đã điền dữ liệu mẫu CV gợi ý thành công!", "success");
}

// Clear / Reset CV Form
function clearCVForm() {
    state.cvData = {
        themeColor: "#4f46e5",
        avatar: "",
        fullName: "",
        title: "",
        email: "",
        phone: "",
        address: "",
        portfolio: "",
        summary: "",
        experiences: [{ title: '', company: '', duration: '', desc: '' }],
        educations: [{ degree: '', school: '', year: '', gpa: '' }],
        projects: [{ name: '', role: '', desc: '' }],
        skills: []
    };

    populateCVForm();
    renderCVPreview();
    showToast("Đã làm mới form tạo CV. Bạn có thể bắt đầu điền thông tin mới!", "info");
}

// Save CV locally and make it available for instant job applications
function saveCvForApplication() {
    syncCVFromForm();
    localStorage.setItem(getUserScopedKey('careervibe_cv'), JSON.stringify(state.cvData));

    const cleanName = (state.cvData.fullName || 'Candidate').trim().replace(/[^a-zA-Z0-9\u00C0-\u1EF9]/g, '_');
    const cvName = `CV_${cleanName || 'Ung_Vien'}.pdf`;

    localStorage.setItem(getUserScopedKey('careervibe_saved_cv_name'), cvName);
    localStorage.setItem(getUserScopedKey('careervibe_saved_cv_url'), `CV_Online_${cleanName || 'Ung_Vien'}`);
    if (state.cvData.fullName) localStorage.setItem(getUserScopedKey('careervibe_candidate_name'), state.cvData.fullName);
    if (state.cvData.email) localStorage.setItem(getUserScopedKey('careervibe_candidate_email'), state.cvData.email);
    if (state.cvData.phone) localStorage.setItem(getUserScopedKey('careervibe_candidate_phone'), state.cvData.phone);

    showToast(`🎉 Đã lưu "${cvName}" thành công! Khi bấm "Ứng tuyển" ở bất kỳ việc làm nào, CV này sẽ được tự động sử dụng.`, 'success');
}

function saveCVLocally() {
    saveCvForApplication();
}

function printCV() {
    window.print();
}

// Render the Live A4 Preview
function renderCVPreview() {
    const d = state.cvData;
    const paper = document.getElementById('cvA4Paper');
    if (!paper) return;

    const theme = d.themeColor || '#4f46e5';

    paper.innerHTML = `
        <div class="cv-header" style="border-bottom: 2.5px solid ${theme};">
            <div style="display:flex; align-items:center; gap:16px;">
                ${d.avatar ? `
                    <img src="${d.avatar}" alt="Avatar" style="width:72px; height:72px; border-radius:50%; object-fit:cover; border:2.5px solid ${theme}; box-shadow:0 2px 8px rgba(0,0,0,0.12);">
                ` : ''}
                <div>
                    <div class="cv-header-name">${escapeHtml(d.fullName || 'Họ và Tên')}</div>
                    <div class="cv-header-title" style="color: ${theme}; font-weight:700;">${escapeHtml(d.title || 'Vị trí công việc')}</div>
                </div>
            </div>
            <div class="cv-contact-info">
                ${d.email ? `<div><i class="fa-solid fa-envelope" style="color:${theme}; width:16px;"></i> ${escapeHtml(d.email)}</div>` : ''}
                ${d.phone ? `<div><i class="fa-solid fa-phone" style="color:${theme}; width:16px;"></i> ${escapeHtml(d.phone)}</div>` : ''}
                ${d.address ? `<div><i class="fa-solid fa-location-dot" style="color:${theme}; width:16px;"></i> ${escapeHtml(d.address)}</div>` : ''}
                ${d.portfolio ? `<div><i class="fa-solid fa-globe" style="color:${theme}; width:16px;"></i> ${escapeHtml(d.portfolio)}</div>` : ''}
            </div>
        </div>

        ${d.summary ? `
            <div class="cv-section">
                <div class="cv-section-title" style="color: ${theme}; border-bottom: 1.5px solid ${theme}25;"><i class="fa-solid fa-user"></i> Giới thiệu bản thân</div>
                <p style="color: #334155; line-height: 1.6; margin:0; white-space:pre-line;">${escapeHtml(d.summary)}</p>
            </div>
        ` : ''}

        ${(d.experiences && d.experiences.length > 0 && d.experiences.some(e => e.title || e.company)) ? `
            <div class="cv-section">
                <div class="cv-section-title" style="color: ${theme}; border-bottom: 1.5px solid ${theme}25;"><i class="fa-solid fa-briefcase"></i> Kinh nghiệm làm việc</div>
                ${d.experiences.filter(exp => exp.title || exp.company).map(exp => `
                    <div class="cv-item">
                        <div class="cv-item-header">
                            <span style="font-size:13.5px; font-weight:700; color:#0f172a;">${escapeHtml(exp.title || 'Chức vụ')}</span>
                            <span style="font-size: 11px; color: ${theme}; font-weight: 700; background:${theme}15; padding: 2px 8px; border-radius: 4px;">${escapeHtml(exp.duration || '')}</span>
                        </div>
                        <div class="cv-item-sub" style="font-weight:600; color:#475569; margin: 2px 0 4px;">${escapeHtml(exp.company || '')}</div>
                        ${exp.desc ? `<div style="color: #475569; font-size: 12px; line-height: 1.55; white-space: pre-line;">${escapeHtml(exp.desc)}</div>` : ''}
                    </div>
                `).join('')}
            </div>
        ` : ''}

        ${(d.educations && d.educations.length > 0 && d.educations.some(e => e.degree || e.school)) ? `
            <div class="cv-section">
                <div class="cv-section-title" style="color: ${theme}; border-bottom: 1.5px solid ${theme}25;"><i class="fa-solid fa-graduation-cap"></i> Học vấn & Bằng cấp</div>
                ${d.educations.filter(edu => edu.degree || edu.school).map(edu => `
                    <div class="cv-item">
                        <div class="cv-item-header">
                            <span style="font-size:13.5px; font-weight:700; color:#0f172a;">${escapeHtml(edu.degree || 'Bằng cấp')}</span>
                            <span style="font-size: 11px; color: #64748b; font-weight: 600;">${escapeHtml(edu.year || '')}</span>
                        </div>
                        <div class="cv-item-sub" style="font-weight:600; color:#475569; margin: 2px 0 2px;">${escapeHtml(edu.school || '')}</div>
                        ${edu.gpa ? `<div style="color: #475569; font-size: 12px;">${escapeHtml(edu.gpa)}</div>` : ''}
                    </div>
                `).join('')}
            </div>
        ` : ''}

        ${(d.projects && d.projects.length > 0 && d.projects.some(p => p.name || p.role)) ? `
            <div class="cv-section">
                <div class="cv-section-title" style="color: ${theme}; border-bottom: 1.5px solid ${theme}25;"><i class="fa-solid fa-diagram-project"></i> Dự án nổi bật & Hoạt động</div>
                ${d.projects.filter(p => p.name || p.role).map(proj => `
                    <div class="cv-item">
                        <div class="cv-item-header">
                            <span style="font-size:13.5px; font-weight:700; color:#0f172a;">${escapeHtml(proj.name || 'Tên dự án')}</span>
                            <span style="font-size: 11px; color: ${theme}; font-weight: 600;">${escapeHtml(proj.role || '')}</span>
                        </div>
                        ${proj.desc ? `<div style="color: #475569; font-size: 12px; line-height: 1.55; white-space: pre-line; margin-top:3px;">${escapeHtml(proj.desc)}</div>` : ''}
                    </div>
                `).join('')}
            </div>
        ` : ''}

        ${(d.skills && d.skills.length > 0) ? `
            <div class="cv-section">
                <div class="cv-section-title" style="color: ${theme}; border-bottom: 1.5px solid ${theme}25;"><i class="fa-solid fa-code"></i> Kỹ năng chuyên môn</div>
                <div class="cv-skills-chips">
                    ${d.skills.map(s => `
                        <span class="cv-skill-tag" style="background:${theme}15; color:${theme}; border:1px solid ${theme}30; font-weight:600;">${escapeHtml(s)}</span>
                    `).join('')}
                </div>
            </div>
        ` : ''}
    `;
}

// ==========================================================================
// Authentication (Login / Register / Logout)
// ==========================================================================
function openAuthModal(tab = 'login') {
    switchAuthTab(tab);
    openModal('authModal');
}

function switchAuthTab(tab) {
    const loginTabBtn = document.getElementById('authLoginTabBtn');
    const registerTabBtn = document.getElementById('authRegisterTabBtn');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');

    if (tab === 'login') {
        loginTabBtn.classList.add('active');
        registerTabBtn.classList.remove('active');
        loginForm.style.display = 'block';
        registerForm.style.display = 'none';
    } else {
        loginTabBtn.classList.remove('active');
        registerTabBtn.classList.add('active');
        loginForm.style.display = 'none';
        registerForm.style.display = 'block';
    }
}

async function handleLoginSubmit(e) {
    e.preventDefault();
    const login = document.getElementById('loginUsername').value.trim();
    const pass = document.getElementById('loginPassword').value;

    try {
        const res = await apiFetch('/api/Users/login', {
            method: 'POST',
            body: JSON.stringify({ usernameOrEmail: login, password: pass })
        });

        state.token = res.accessToken;
        state.currentUser = res.user;

        localStorage.setItem('careervibe_token', state.token);
        localStorage.setItem('careervibe_user', JSON.stringify(state.currentUser));

        closeModal('authModal');
        reloadUserScopedState();
        updateNavAuthUI();

        const userRole = (state.currentUser.role || '').toLowerCase();
        const isRecruiter = userRole === 'recruiter' || userRole === 'employer';
        const isAdmin = userRole === 'admin';

        if (isAdmin) {
            showToast(`Chào mừng Quản trị viên ${state.currentUser.username}! Đang chuyển đến Trang Quản trị...`, 'success');
            setTimeout(() => {
                window.location.href = 'admin.html';
            }, 600);
        } else if (isRecruiter) {
            showToast(`Chào mừng Nhà tuyển dụng ${state.currentUser.username}! Đang chuyển đến Kênh Tuyển dụng...`, 'success');
            setTimeout(() => {
                window.location.href = 'recruiter.html';
            }, 600);
        } else {
            showToast(`Chào mừng Ứng viên ${state.currentUser.username} quay trở lại!`, 'success');
        }
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleRegisterSubmit(e) {
    e.preventDefault();
    const username = document.getElementById('regUsername').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const phoneNumber = document.getElementById('regPhone')?.value.trim() || '';
    const password = document.getElementById('regPassword').value;
    const role = document.getElementById('regRole').value;

    try {
        await apiFetch('/api/Users/register', {
            method: 'POST',
            body: JSON.stringify({ username, email, phoneNumber, password, role })
        });

        showToast("Đăng ký thành công! Đang tự động đăng nhập...", 'success');
        
        // Auto login
        const loginRes = await apiFetch('/api/Users/login', {
            method: 'POST',
            body: JSON.stringify({ usernameOrEmail: username, password })
        });

        state.token = loginRes.accessToken;
        state.currentUser = loginRes.user;

        localStorage.setItem('careervibe_token', state.token);
        localStorage.setItem('careervibe_user', JSON.stringify(state.currentUser));

        closeModal('authModal');
        reloadUserScopedState();
        updateNavAuthUI();

        const registeredRole = (state.currentUser.role || '').toLowerCase();
        const isRecruiter = registeredRole === 'recruiter' || registeredRole === 'employer';
        const isAdmin = registeredRole === 'admin';

        if (isAdmin) {
            showToast("Đăng ký thành công! Đang chuyển đến Trang Quản trị...", 'success');
            setTimeout(() => {
                window.location.href = 'admin.html';
            }, 600);
        } else if (isRecruiter) {
            showToast("Đăng ký thành công! Đang chuyển đến Kênh Nhà tuyển dụng...", 'success');
            setTimeout(() => {
                window.location.href = 'recruiter.html';
            }, 600);
        } else {
            showToast(`Đăng ký thành công! Chào mừng bạn đến với CareerVibe.`, 'success');
        }
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function logout() {
    state.currentUser = null;
    state.token = null;
    state.currentNotifIds = [];
    localStorage.removeItem('careervibe_token');
    localStorage.removeItem('careervibe_user');
    reloadUserScopedState();
    updateNavAuthUI();
    showToast("Đã đăng xuất tài khoản", 'success');
}

// ==========================================================================
// Candidate & Recruiter Dashboards
// ==========================================================================
async function openMyApplicationsModal() {
    if (!state.currentUser) {
        openAuthModal('login');
        return;
    }

    const listContainer = document.getElementById('myApplicationsList');
    listContainer.innerHTML = '<div style="text-align:center; padding:30px;"><i class="fa-solid fa-spinner fa-spin fa-2x"></i></div>';
    openModal('myApplicationsModal');

    try {
        const apps = await apiFetch('/api/Applications/my');
        if (!apps || apps.length === 0) {
            listContainer.innerHTML = '<p style="text-align:center; padding: 30px; color:var(--text-muted);">Bạn chưa nộp hồ sơ vào công việc nào.</p>';
            return;
        }

        const statusMap = {
            'Submitted': { label: 'Đã nộp', cls: 'badge-salary' },
            'Reviewed': { label: 'Đã xem hồ sơ', cls: 'badge-type' },
            'Interview': { label: 'Mời phỏng vấn', cls: 'skill-chip' },
            'Offered': { label: 'Trúng tuyển', cls: 'badge-salary' },
            'Rejected': { label: 'Từ chối', cls: 'badge-exp' }
        };

        listContainer.innerHTML = `
            <table style="width:100%; border-collapse: collapse; font-size: 0.9rem;">
                <thead>
                    <tr style="border-bottom: 2px solid var(--border-light); text-align:left;">
                        <th style="padding: 10px;">Vị trí ứng tuyển</th>
                        <th style="padding: 10px;">Ngày nộp</th>
                        <th style="padding: 10px;">Trạng thái</th>
                        <th style="padding: 10px;">Trao đổi / Lịch PV</th>
                    </tr>
                </thead>
                <tbody>
                    ${apps.map(a => {
                        const st = statusMap[a.statusName] || { label: a.statusName, cls: 'badge-type' };
                        const canChat = a.statusName === 'Interview' || a.statusName === 'Offered' || a.statusName === 'Reviewed';
                        const interviewInfo = a.interviewDate ? `<div style="font-size:0.75rem; color:#7c3aed; margin-top:4px; font-weight:600;"><i class="fa-regular fa-calendar-check"></i> ${new Date(a.interviewDate).toLocaleString('vi-VN')}</div>` : '';
                        return `
                            <tr style="border-bottom: 1px solid var(--border-subtle);">
                                <td style="padding: 12px 10px; font-weight:600;">
                                    ${escapeHtml(a.jobTitle)}
                                    ${interviewInfo}
                                </td>
                                <td style="padding: 12px 10px; color:var(--text-muted);">${new Date(a.appliedAt).toLocaleDateString('vi-VN')}</td>
                                <td style="padding: 12px 10px;"><span class="${st.cls}">${st.label}</span></td>
                                <td style="padding: 12px 10px;">
                                    ${canChat ? `
                                        <button type="button" class="btn btn-primary btn-sm" style="padding:5px 10px; font-size:0.78rem; background:#7c3aed;" onclick="openCandidateInterviewChat(${a.id}, '${escapeHtml(a.jobTitle)}')">
                                            <i class="fa-solid fa-comments"></i> Nhắn tin chốt lịch
                                        </button>
                                    ` : '<span style="font-size:0.78rem; color:#94a3b8;">Chờ phản hồi</span>'}
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    } catch (err) {
        listContainer.innerHTML = `<p style="color:var(--accent-coral); padding:20px;">Lỗi tải dữ liệu: ${err.message}</p>`;
    }
}

function ensureCandidateChatModal() {
    if (document.getElementById('candidateInterviewChatModal')) return;
    const div = document.createElement('div');
    div.id = 'candidateInterviewChatModal';
    div.className = 'modal-overlay';
    div.innerHTML = `
        <div class="modal-card" style="max-width: 560px;">
            <div class="modal-header">
                <h3 class="modal-title" id="candChatModalTitle"><i class="fa-solid fa-comments" style="color:#7c3aed;"></i> Trao đổi lịch phỏng vấn</h3>
                <button class="modal-close-btn" onclick="closeModal('candidateInterviewChatModal')"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div class="modal-body" style="padding: 18px;">
                <div id="candChatMessagesList" style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:12px; height:260px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; margin-bottom:12px;">
                    <div style="text-align:center; color:#64748b; font-size:0.84rem;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải tin nhắn...</div>
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;">
                    <button type="button" onclick="fillCandidateChatMsg('Em xin xác nhận tham gia phỏng vấn đúng lịch hẹn ạ!')" style="background:#f5f3ff; color:#6d28d9; border:1px solid #ddd6fe; border-radius:999px; padding:4px 10px; font-size:0.75rem; font-weight:600; cursor:pointer;">+ Xác nhận tham gia</button>
                    <button type="button" onclick="toggleCandidateRescheduleBox()" style="background:#fef3c7; color:#b45309; border:1px solid #fde68a; border-radius:999px; padding:4px 10px; font-size:0.75rem; font-weight:700; cursor:pointer;"><i class="fa-regular fa-calendar-xmark"></i> Em bận, xin dời lịch</button>
                    <button type="button" onclick="fillCandidateChatMsg('Em cảm ơn anh/chị. Cho em hỏi mình phỏng vấn online hay trực tiếp tại văn phòng ạ?')" style="background:#f5f3ff; color:#6d28d9; border:1px solid #ddd6fe; border-radius:999px; padding:4px 10px; font-size:0.75rem; font-weight:600; cursor:pointer;">+ Hỏi hình thức PV</button>
                </div>
                <div id="candRescheduleBox" style="display:none; background:#fffbeb; border:1px solid #fde68a; border-radius:10px; padding:12px; margin-bottom:10px;">
                    <div style="font-size:0.8rem; font-weight:700; color:#92400e; margin-bottom:8px;"><i class="fa-regular fa-clock"></i> Đề xuất khung giờ phỏng vấn mới phù hợp với bạn:</div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-bottom:8px;">
                        <input type="datetime-local" id="candRescheduleDate" style="padding:7px 10px; border:1px solid #fcd34d; border-radius:6px; font-size:0.82rem; background:#fff;">
                        <input type="text" id="candRescheduleReason" placeholder="Lý do (VD: Em có lịch thi/bận họp...)" style="padding:7px 10px; border:1px solid #fcd34d; border-radius:6px; font-size:0.82rem; background:#fff;">
                    </div>
                    <div style="display:flex; justify-content:flex-end; gap:6px;">
                        <button type="button" onclick="toggleCandidateRescheduleBox()" style="padding:5px 10px; border:1px solid #cbd5e1; background:#fff; border-radius:6px; font-size:0.76rem; cursor:pointer;">Đóng</button>
                        <button type="button" onclick="sendCandidateRescheduleProposal()" style="padding:5px 12px; border:none; background:#d97706; color:#fff; border-radius:6px; font-size:0.76rem; font-weight:700; cursor:pointer;"><i class="fa-solid fa-paper-plane"></i> Gửi đề xuất dời lịch</button>
                    </div>
                </div>
                <div style="display:flex; gap:8px;">
                    <input type="hidden" id="candChatAppId">
                    <input type="text" id="candChatInput" placeholder="Nhập tin nhắn gửi Nhà tuyển dụng..." onkeydown="if(event.key==='Enter'){event.preventDefault(); sendCandidateChatMessage();}" style="flex:1; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.88rem;">
                    <button type="button" class="btn btn-primary btn-sm" onclick="sendCandidateChatMessage()" style="background:#7c3aed; padding:0 16px;">
                        <i class="fa-solid fa-paper-plane"></i> Gửi
                    </button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(div);
}

function fillCandidateChatMsg(text) {
    const inp = document.getElementById('candChatInput');
    if (inp) {
        inp.value = text;
        inp.focus();
    }
}

function toggleCandidateRescheduleBox() {
    const box = document.getElementById('candRescheduleBox');
    if (!box) return;
    const isHidden = box.style.display === 'none';
    box.style.display = isHidden ? 'block' : 'none';
    if (isHidden) {
        const dt = new Date(Date.now() + 48 * 3600 * 1000);
        dt.setHours(14, 0, 0, 0);
        const localIso = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        const dateInp = document.getElementById('candRescheduleDate');
        if (dateInp && !dateInp.value) dateInp.value = localIso;
    }
}

async function sendCandidateRescheduleProposal() {
    const appId = document.getElementById('candChatAppId')?.value;
    const dateVal = document.getElementById('candRescheduleDate')?.value;
    const reason = document.getElementById('candRescheduleReason')?.value.trim() || 'Em có việc bận đột xuất vào khung giờ cũ';
    if (!appId || !dateVal) {
        showToast('Vui lòng chọn ngày giờ mới bạn có thể tham gia phỏng vấn!', 'error');
        return;
    }
    const prettyDate = new Date(dateVal).toLocaleString('vi-VN');
    const content = `📅 ĐỀ XUẤT DỜI LỊCH PHỎNG VẤN\n• Lý do: ${reason}\n• Thời gian em có thể tham gia: ${prettyDate}\nMong anh/chị xem xét sắp xếp lại giúp em ạ!`;
    try {
        await apiFetch(`/api/Applications/${appId}/messages`, {
            method: 'POST',
            body: JSON.stringify({ content })
        });
        document.getElementById('candRescheduleBox').style.display = 'none';
        document.getElementById('candRescheduleReason').value = '';
        await loadCandidateChatMessages(appId);
        showToast('Đã gửi đề xuất dời lịch phỏng vấn tới Nhà tuyển dụng!', 'success');
    } catch (err) {
        showToast('Lỗi gửi đề xuất: ' + err.message, 'error');
    }
}

async function openCandidateInterviewChat(appId, jobTitle) {
    ensureCandidateChatModal();
    document.getElementById('candChatAppId').value = appId;
    document.getElementById('candChatModalTitle').innerHTML = `<i class="fa-solid fa-comments" style="color:#7c3aed;"></i> Chốt lịch PV: ${escapeHtml(jobTitle || '')}`;
    openModal('candidateInterviewChatModal');
    await loadCandidateChatMessages(appId);
}

async function loadCandidateChatMessages(appId) {
    const box = document.getElementById('candChatMessagesList');
    if (!box) return;
    try {
        const msgs = await apiFetch(`/api/Applications/${appId}/messages`);
        if (!msgs || msgs.length === 0) {
            box.innerHTML = '<div style="text-align:center; color:#94a3b8; font-size:0.84rem; padding:24px;">Chưa có tin nhắn nào. Hãy nhắn tin cho Nhà tuyển dụng để xác nhận lịch phỏng vấn!</div>';
            return;
        }
        box.innerHTML = msgs.map(m => {
            const isCand = (m.senderRole || '').toLowerCase() === 'candidate';
            const dt = m.sentAt ? new Date(m.sentAt).toLocaleString('vi-VN') : '';
            return `
                <div style="display:flex; flex-direction:column; align-items:${isCand ? 'flex-end' : 'flex-start'};">
                    <div style="max-width:82%; padding:9px 13px; border-radius:12px; font-size:0.85rem; line-height:1.45; background:${isCand ? '#7c3aed' : '#ffffff'}; color:${isCand ? '#fff' : '#0f172a'}; border:${isCand ? 'none' : '1px solid #e2e8f0'};">
                        <div style="font-size:0.7rem; font-weight:700; opacity:0.85; margin-bottom:2px;">${escapeHtml(m.senderName || (isCand ? 'Bạn' : 'Nhà tuyển dụng'))}</div>
                        <div>${escapeHtml(m.content)}</div>
                    </div>
                    <div style="font-size:0.68rem; color:#94a3b8; margin-top:2px;">${dt}</div>
                </div>
            `;
        }).join('');
        box.scrollTop = box.scrollHeight;
    } catch (err) {
        box.innerHTML = `<div style="color:#ef4444; font-size:0.84rem;">Lỗi tải tin nhắn: ${escapeHtml(err.message)}</div>`;
    }
}

async function sendCandidateChatMessage() {
    const appId = document.getElementById('candChatAppId')?.value;
    const inp = document.getElementById('candChatInput');
    if (!appId || !inp) return;
    const content = inp.value.trim();
    if (!content) return;

    inp.disabled = true;
    try {
        await apiFetch(`/api/Applications/${appId}/messages`, {
            method: 'POST',
            body: JSON.stringify({ content })
        });
        inp.value = '';
        await loadCandidateChatMessages(appId);
        showToast('Đã gửi tin nhắn tới Nhà tuyển dụng!', 'success');
    } catch (err) {
        showToast('Lỗi gửi tin nhắn: ' + err.message, 'error');
    } finally {
        inp.disabled = false;
        inp.focus();
    }
}

// ==========================================================================
// Modal Helpers & Utility
// ==========================================================================
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('active');
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
}

function scrollToSection(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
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

function nl2br(str) {
    return escapeHtml(str).replace(/\n/g, '<br>');
}

// ==========================================================================
// Favorite Jobs (Việc làm đã lưu / Yêu thích)
// ==========================================================================
function isJobFavorite(jobId) {
    return state.favoriteJobIds.includes(Number(jobId));
}

function toggleFavoriteJob(jobId, event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    const id = Number(jobId);
    if (!id) return;

    const idx = state.favoriteJobIds.indexOf(id);
    const job = (state.jobs || []).find(j => j.id === id);
    const jobTitle = job ? job.title : 'việc làm';

    if (idx > -1) {
        state.favoriteJobIds.splice(idx, 1);
        localStorage.setItem(getUserScopedKey('careervibe_favorites'), JSON.stringify(state.favoriteJobIds));
        showToast(`Đã bỏ lưu "${jobTitle}".`, 'info');
    } else {
        state.favoriteJobIds.push(id);
        localStorage.setItem(getUserScopedKey('careervibe_favorites'), JSON.stringify(state.favoriteJobIds));
        showToast(`Đã lưu "${jobTitle}" vào danh sách yêu thích!`, 'success');
    }

    updateFavoritesUI();
}

function updateFavoritesUI() {
    const count = state.favoriteJobIds.length;

    // 1. Badge on Header navigation
    const navBadge = document.getElementById('navFavBadge');
    if (navBadge) {
        navBadge.textContent = count;
        navBadge.style.display = count > 0 ? 'inline-flex' : 'none';
    }

    // 2. Count in User Dropdown
    const userCount = document.getElementById('userFavCount');
    if (userCount) userCount.textContent = count;

    // 3. Count on Section Tab
    const tabCount = document.getElementById('tabFavCount');
    if (tabCount) tabCount.textContent = count;

    // 4. Update heart button state on every rendered job card
    document.querySelectorAll('.job-card[data-id]').forEach(card => {
        const cId = Number(card.getAttribute('data-id'));
        const favBtn = card.querySelector('.btn-fav');
        if (favBtn) {
            const isFav = isJobFavorite(cId);
            favBtn.classList.toggle('active', isFav);
            favBtn.setAttribute('title', isFav ? 'Bỏ lưu việc làm' : 'Lưu việc làm yêu thích');
            const icon = favBtn.querySelector('i');
            if (icon) {
                icon.className = isFav ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
            }
        }
    });

    // 5. Update Favorite button in Job Detail modal if open
    if (state.currentJobDetail) {
        const favBtn = document.getElementById('detailFavBtn');
        if (favBtn) {
            const isFav = isJobFavorite(state.currentJobDetail.id);
            favBtn.innerHTML = isFav 
                ? '<i class="fa-solid fa-heart" style="color:#e11d48;"></i> Đã lưu việc làm' 
                : '<i class="fa-regular fa-heart"></i> Lưu việc làm';
            favBtn.classList.toggle('active', isFav);
        }
    }

    // 6. Refresh modal list if modal is currently open
    const favModal = document.getElementById('favoritesModal');
    if (favModal && favModal.classList.contains('active')) {
        renderFavoritesModalList();
    }
}

function openFavoritesModal() {
    renderFavoritesModalList();
    openModal('favoritesModal');
}

function renderFavoritesModalList() {
    const container = document.getElementById('favoritesListContainer');
    const footerCount = document.getElementById('favoritesFooterCount');
    if (!container) return;

    const favJobs = (state.jobs || []).filter(j => state.favoriteJobIds.includes(j.id));
    if (footerCount) {
        footerCount.textContent = `${favJobs.length} việc làm đã lưu`;
    }

    if (favJobs.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding: 40px 20px;">
                <div style="width:68px; height:68px; border-radius:50%; background:#ffe4e6; color:#f43f5e; display:flex; align-items:center; justify-content:center; margin:0 auto 16px; font-size:1.8rem;">
                    <i class="fa-regular fa-heart"></i>
                </div>
                <h4 style="font-size:1.15rem; color:var(--text-primary); margin-bottom:8px;">Chưa có việc làm nào được lưu</h4>
                <p style="color:var(--text-muted); font-size:0.9rem; max-width:440px; margin:0 auto 20px; line-height:1.5;">
                    Hãy bấm vào biểu tượng <strong><i class="fa-regular fa-heart" style="color:#e11d48;"></i> Trái tim</strong> ở các tin tuyển dụng bạn quan tâm để lưu lại và ứng tuyển bất cứ lúc nào!
                </p>
                <button class="btn btn-primary btn-sm" onclick="closeModal('favoritesModal'); scrollToSection('jobsSection');">
                    <i class="fa-solid fa-compass"></i> Khám phá việc làm ngay
                </button>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:14px;">
            ${favJobs.map(job => {
                const salaryBadge = formatSalary(job);
                const deadlineDate = job.deadline ? new Date(job.deadline).toLocaleDateString('vi-VN') : 'Đang tuyển';
                const logoHtml = formatCompanyLogo(job.companyLogoUrl, job.companyName, 'fa-building');
                return `
                    <div style="background:#fff; border:1px solid var(--border-light); border-radius:12px; padding:16px; display:flex; justify-content:space-between; align-items:center; gap:16px; transition:all 0.2s;" onmouseover="this.style.borderColor='rgba(79, 70, 229, 0.4)'" onmouseout="this.style.borderColor='var(--border-light)'">
                        <div style="display:flex; gap:14px; align-items:center; min-width:0;">
                            <div class="company-logo" style="width:48px; height:48px; min-width:48px; font-size:1.2rem;">
                                ${logoHtml}
                            </div>
                            <div style="min-width:0;">
                                <a onclick="closeModal('favoritesModal'); openJobDetail(${job.id})" style="font-size:1.02rem; font-weight:700; color:var(--text-primary); text-decoration:none; cursor:pointer; display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                                    ${escapeHtml(job.title)}
                                </a>
                                <div style="font-size:0.85rem; color:var(--text-secondary); margin:2px 0 6px;">
                                    ${escapeHtml(job.companyName || 'Công ty hàng đầu')}
                                </div>
                                <div style="display:flex; flex-wrap:wrap; gap:6px; font-size:0.75rem;">
                                    <span class="badge-salary"><i class="fa-solid fa-coins"></i> ${salaryBadge}</span>
                                    <span class="badge-location"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(job.location || 'Toàn quốc')}</span>
                                    <span class="badge-type">${escapeHtml(job.jobType || 'Full-time')}</span>
                                    <span style="color:var(--text-muted); display:inline-flex; align-items:center; gap:4px; margin-left:4px;">
                                        <i class="fa-regular fa-clock"></i> Hạn: ${deadlineDate}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
                            <button class="btn btn-primary btn-sm" onclick="closeModal('favoritesModal'); openApplyModal(${job.id}, '${escapeHtml(job.title)}')">
                                <i class="fa-solid fa-paper-plane"></i> Ứng tuyển ngay
                            </button>
                            <button class="btn btn-outline btn-sm" onclick="closeModal('favoritesModal'); openJobDetail(${job.id})">
                                Chi tiết
                            </button>
                            <button class="btn-fav active" onclick="toggleFavoriteJob(${job.id}, event)" title="Bỏ lưu việc làm này" style="color:#e11d48; background:#ffe4e6;">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

function switchJobFilterTab(btn, type = 'all') {
    document.querySelectorAll('.section-tabs .tab-btn').forEach(b => b.classList.remove('active'));
    if (btn && btn.classList) btn.classList.add('active');

    if (typeof type === 'object' && type !== null) {
        type = type.jobType || type.type || 'all';
    }
    state.activeTab = type;

    if (state.allJobs && state.allJobs.length > 0) {
        applyClientJobFilter();
        return;
    }

    // Map to canonical Vietnamese names for API
    let filterParams = {};
    if (type !== 'all') {
        const t = (type || '').toLowerCase();
        if (t.includes('full') || t.includes('toàn')) filterParams.jobType = 'Toàn thời gian';
        else if (t.includes('part') || t.includes('bán')) filterParams.jobType = 'Bán thời gian';
        else if (t.includes('remote') || t.includes('từ xa')) filterParams.jobType = 'Remote';
        else if (t.includes('hybrid')) filterParams.jobType = 'Hybrid';
        else if (t.includes('intern') || t.includes('thực tập')) filterParams.jobType = 'Thực tập sinh';
        else filterParams.jobType = type;
    }
    loadJobs(filterParams);
}

function socialLogin(provider) {
    showToast(`Đang kết nối xác thực qua ${provider}...`, 'info');
    setTimeout(() => {
        const demoUser = {
            id: 999,
            username: `${provider.toLowerCase()}_user`,
            email: `candidate_${provider.toLowerCase()}@careervibe.vn`,
            role: 'Candidate'
        };
        const demoToken = 'mock_social_jwt_token_' + Date.now();
        localStorage.setItem('careervibe_token', demoToken);
        localStorage.setItem('careervibe_user', JSON.stringify(demoUser));
        state.token = demoToken;
        state.currentUser = demoUser;
        reloadUserScopedState();
        updateNavAuthUI();
        closeModal('authModal');
        showToast(`Đăng nhập thành công với ${provider}!`, 'success');
        if (window.location.pathname.includes('profile.html')) {
            window.location.reload();
        }
    }, 800);
}

const FALLBACK_DIVERSE_JOBS = [
    {
        id: 9901,
        title: "Lập trình viên Frontend WordPress & React (Bán thời gian)",
        companyName: "XYZ Software",
        companyLogoUrl: "",
        location: "TP.HCM",
        jobType: "Bán thời gian",
        experienceLevel: "1 - 2 năm kinh nghiệm",
        salaryMin: 8000000,
        salaryMax: 12000000,
        salary: 10000000,
        skills: ["React", "WordPress", "JavaScript"],
        deadline: new Date(Date.now() + 30 * 86400000).toISOString()
    },
    {
        id: 9902,
        title: "Cộng tác viên Content & Social Media Marketing (Bán thời gian)",
        companyName: "VNG Talent Hub",
        companyLogoUrl: "",
        location: "Hà Nội",
        jobType: "Bán thời gian",
        experienceLevel: "Dưới 1 năm",
        salaryMin: 6000000,
        salaryMax: 9000000,
        salary: 7500000,
        skills: ["Content", "Social Media", "Canva"],
        deadline: new Date(Date.now() + 25 * 86400000).toISOString()
    },
    {
        id: 9903,
        title: "Senior Golang & Distributed Cloud Engineer (Remote 100%)",
        companyName: "VinAI & Data Labs",
        companyLogoUrl: "",
        location: "Remote",
        jobType: "Remote",
        experienceLevel: "Senior (3+ năm)",
        salaryMin: 35000000,
        salaryMax: 55000000,
        salary: 45000000,
        skills: ["Golang", "Microservices", "Docker", "Kafka"],
        deadline: new Date(Date.now() + 40 * 86400000).toISOString()
    },
    {
        id: 9904,
        title: "UI/UX Product Designer & Design System (Remote toàn quốc)",
        companyName: "VNG Talent Hub",
        companyLogoUrl: "",
        location: "Remote",
        jobType: "Remote",
        experienceLevel: "Middle (2+ năm)",
        salaryMin: 22000000,
        salaryMax: 35000000,
        salary: 28000000,
        skills: ["Figma", "Design System", "UI/UX"],
        deadline: new Date(Date.now() + 30 * 86400000).toISOString()
    },
    {
        id: 9905,
        title: "DevOps & Cloud Systems Architect (Hybrid linh hoạt)",
        companyName: "ABC Technology",
        companyLogoUrl: "",
        location: "Hà Nội",
        jobType: "Hybrid",
        experienceLevel: "Senior (3+ năm)",
        salaryMin: 30000000,
        salaryMax: 48000000,
        salary: 38000000,
        skills: ["AWS", "Kubernetes", "CI/CD", "Docker"],
        deadline: new Date(Date.now() + 45 * 86400000).toISOString()
    },
    {
        id: 9906,
        title: "Chuyên viên Phân tích Nghiệp vụ (Business Analyst - Hybrid)",
        companyName: "FPT Tech Solutions",
        companyLogoUrl: "",
        location: "Đà Nẵng",
        jobType: "Hybrid",
        experienceLevel: "Middle (2+ năm)",
        salaryMin: 20000000,
        salaryMax: 32000000,
        salary: 26000000,
        skills: ["BPMN", "SRS", "Agile/Scrum"],
        deadline: new Date(Date.now() + 35 * 86400000).toISOString()
    },
    {
        id: 9907,
        title: "Thực tập sinh Lập trình .NET Core & SQL (Có trợ cấp hàng tháng)",
        companyName: "FPT Tech Solutions",
        companyLogoUrl: "",
        location: "Hà Nội",
        jobType: "Thực tập sinh",
        experienceLevel: "Không yêu cầu kinh nghiệm",
        salaryMin: 4000000,
        salaryMax: 7000000,
        salary: 5500000,
        skills: [".NET Core", "C#", "SQL Server"],
        deadline: new Date(Date.now() + 60 * 86400000).toISOString()
    },
    {
        id: 9908,
        title: "Thực tập sinh Frontend ReactJS / TypeScript (Đào tạo lên chính thức)",
        companyName: "XYZ Software",
        companyLogoUrl: "",
        location: "TP.HCM",
        jobType: "Thực tập sinh",
        experienceLevel: "Dành cho sinh viên",
        salaryMin: 4000000,
        salaryMax: 6000000,
        salary: 5000000,
        skills: ["React", "TypeScript", "TailwindCSS"],
        deadline: new Date(Date.now() + 45 * 86400000).toISOString()
    }
];

function applyClientJobFilter() {
    if (!state.allJobs || state.allJobs.length === 0) {
        loadJobs().then(() => {
            if (state.activeTab && state.activeTab !== 'all') {
                applyClientJobFilter();
            }
        });
        return;
    }

    let list = [...(state.allJobs || [])];
    const rawType = (state.activeTab || 'all').trim();
    const type = rawType.toLowerCase();

    if (type !== 'all' && type !== '') {
        list = list.filter(j => {
            const jt = (j.jobType || '').trim().toLowerCase();
            const loc = (j.location || '').trim().toLowerCase();
            const title = (j.title || '').trim().toLowerCase();

            if (type.includes('full') || type.includes('toàn') || type.includes('toan')) {
                return jt.includes('toàn') || jt.includes('toan') || jt.includes('full');
            }
            if (type.includes('part') || type.includes('bán') || type.includes('ban')) {
                return jt.includes('bán') || jt.includes('ban') || jt.includes('part');
            }
            if (type.includes('remote') || type.includes('từ xa') || type.includes('tu xa')) {
                return jt.includes('remote') || loc.includes('remote') || jt.includes('từ xa') || jt.includes('tu xa') || loc.includes('từ xa') || title.includes('remote');
            }
            if (type.includes('hybrid') || type.includes('linh')) {
                return jt.includes('hybrid') || jt.includes('linh') || loc.includes('hybrid') || title.includes('hybrid');
            }
            if (type.includes('intern') || type.includes('thực tập') || type.includes('thuc tap')) {
                return jt.includes('intern') || jt.includes('thực tập') || jt.includes('thuc tap') || title.includes('intern') || title.includes('thực tập');
            }
            return jt.includes(type) || loc.includes(type) || title.includes(type);
        });

        // Instant Fallback if database hasn't loaded them yet
        if (list.length === 0) {
            const fallbacks = FALLBACK_DIVERSE_JOBS.filter(j => {
                const jt = j.jobType.toLowerCase();
                if (type.includes('part') || type.includes('bán')) return jt.includes('bán');
                if (type.includes('remote') || type.includes('từ xa')) return jt.includes('remote');
                if (type.includes('hybrid') || type.includes('linh')) return jt.includes('hybrid');
                if (type.includes('intern') || type.includes('thực tập')) return jt.includes('thực tập');
                return false;
            });
            if (fallbacks.length > 0) {
                list = fallbacks;
            }
        }
    }

    // Apply Salary, Experience Level, and Posted Date Filters
    const salaryFilter = document.getElementById('filterSalary')?.value || '';
    const expFilter = (document.getElementById('filterExpLevel')?.value || '').toLowerCase();
    const daysFilter = parseInt(document.getElementById('filterPostedDays')?.value || '0');

    if (salaryFilter) {
        list = list.filter(j => {
            const sal = (j.salaryMax || j.salary || j.salaryMin || 0) / 1000000;
            if (salaryFilter === 'under15') return sal > 0 && sal < 15;
            if (salaryFilter === '15to30') return sal >= 15 && sal <= 30;
            if (salaryFilter === 'over30') return sal > 30;
            return true;
        });
    }

    if (expFilter) {
        list = list.filter(j => {
            const exp = (j.experienceLevel || '').toLowerCase();
            const title = (j.title || '').toLowerCase();
            return exp.includes(expFilter) || title.includes(expFilter);
        });
    }

    if (daysFilter > 0) {
        const cutoff = Date.now() - daysFilter * 86400000;
        list = list.filter(j => {
            if (!j.createdAt) return true;
            return new Date(j.createdAt).getTime() >= cutoff;
        });
    }

    state.jobs = list;
    renderJobsList(list);
    updateFavoritesUI();
    const jobsCount = document.getElementById('jobsCountText');
    if (jobsCount) jobsCount.textContent = `Tìm thấy ${list.length} việc làm chất lượng`;
}

function subscribeJobAlert() {
    if (!state.token || !state.currentUser) {
        showToast('Vui lòng đăng nhập để đăng ký nhận thông báo việc làm riêng cho tài khoản của bạn.', 'info');
        openAuthModal('login');
        return;
    }
    const kw = document.getElementById('searchKeyword')?.value.trim() || 'Tất cả ngành nghề';
    const loc = document.getElementById('filterLocation')?.value || 'Toàn quốc';
    const alertObj = { id: 'alert-' + Date.now(), keyword: kw, location: loc, createdAt: new Date().toISOString() };
    const key = getUserScopedKey('careervibe_job_alerts');
    const alerts = JSON.parse(localStorage.getItem(key) || '[]');
    alerts.unshift(alertObj);
    localStorage.setItem(key, JSON.stringify(alerts.slice(0, 5)));
    showToast(`Đã đăng ký nhận thông báo việc làm mới khớp "${kw}" (${loc})!`, 'success');
    loadCandidateNotifications();
}

async function loadCandidateNotifications() {
    const badge = document.getElementById('navNotifBadge');
    const listEl = document.getElementById('navNotifList');
    if (!badge || !listEl) return;

    if (!state.token || !state.currentUser) {
        badge.style.display = 'none';
        listEl.innerHTML = '<div style="text-align:center; padding:16px; color:#64748b; font-size:0.82rem;">Chưa có thông báo mới.</div>';
        return;
    }

    let items = [];
    try {
        const serverNotifs = await apiFetch('/api/Applications/notifications');
        if (Array.isArray(serverNotifs)) items = serverNotifs;
    } catch (e) {}

    const alertKey = getUserScopedKey('careervibe_job_alerts');
    const alerts = JSON.parse(localStorage.getItem(alertKey) || '[]');
    alerts.forEach((a, idx) => {
        items.push({
            id: a.id || ('alert-' + idx),
            type: 'alert',
            title: 'Đăng ký thông báo việc làm',
            message: `Đang theo dõi tin mới: ${a.keyword} • ${a.location}`,
            time: a.createdAt
        });
    });

    state.notificationsList = items;
    state.currentNotifIds = items.map(i => i.id);

    if (items.length === 0) {
        badge.style.display = 'none';
        listEl.innerHTML = '<div style="text-align:center; padding:16px; color:#64748b; font-size:0.82rem;">Chưa có thông báo mới cho tài khoản này.</div>';
        return;
    }

    const readKey = getUserScopedKey('careervibe_read_notifs');
    const readIds = JSON.parse(localStorage.getItem(readKey) || '[]');
    const unreadCount = items.filter(i => !readIds.includes(i.id)).length;
    if (unreadCount > 0) {
        badge.textContent = unreadCount;
        badge.style.display = 'inline-block';
    } else {
        badge.style.display = 'none';
    }

    listEl.innerHTML = items.map((n, idx) => {
        const iconMap = {
            interview: '<i class="fa-solid fa-calendar-check" style="color:#7c3aed;"></i>',
            reviewed: '<i class="fa-solid fa-eye" style="color:#0284c7;"></i>',
            offered: '<i class="fa-solid fa-trophy" style="color:#10b981;"></i>',
            message: '<i class="fa-solid fa-comment-dots" style="color:#4f46e5;"></i>',
            alert: '<i class="fa-solid fa-bell" style="color:#f59e0b;"></i>'
        };
        const icon = iconMap[n.type] || '<i class="fa-solid fa-circle-info"></i>';
        const isUnread = !readIds.includes(n.id);
        const timeText = n.time ? new Date(n.time).toLocaleString('vi-VN') : '';
        return `
            <div class="notif-item-row ${isUnread ? 'unread' : ''}" onclick="openNotificationDetail(${idx})">
                <div style="margin-top:2px; font-size:1rem;">${icon}</div>
                <div style="flex:1; min-width:0;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                        <span style="font-weight:700; font-size:0.82rem; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(n.title)}</span>
                        ${isUnread ? '<span style="width:7px; height:7px; border-radius:50%; background:#4f46e5; flex-shrink:0;"></span>' : ''}
                    </div>
                    <div style="font-size:0.78rem; color:#475569; margin-top:2px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">${escapeHtml(n.message)}</div>
                    ${timeText ? `<div style="font-size:0.7rem; color:#94a3b8; margin-top:4px;"><i class="fa-regular fa-clock"></i> ${timeText} • Nhấn để xem chi tiết</div>` : ''}
                </div>
            </div>
        `;
    }).join('');
}

function openNotificationDetail(idx) {
    const items = state.notificationsList || [];
    const n = items[idx];
    if (!n) return;

    // Close dropdown
    const dd = document.getElementById('navNotifDropdown');
    if (dd) dd.classList.remove('show');

    // Mark this notification as read
    const readKey = getUserScopedKey('careervibe_read_notifs');
    const readIds = JSON.parse(localStorage.getItem(readKey) || '[]');
    if (!readIds.includes(n.id)) {
        readIds.push(n.id);
        localStorage.setItem(readKey, JSON.stringify(readIds));
        loadCandidateNotifications();
    }

    const typeLabels = {
        interview: { label: 'Lịch phỏng vấn', bg: '#f5f3ff', color: '#7c3aed', icon: 'fa-calendar-check' },
        reviewed: { label: 'Cập nhật hồ sơ', bg: '#e0f2fe', color: '#0284c7', icon: 'fa-eye' },
        offered: { label: 'Trúng tuyển', bg: '#dcfce7', color: '#15803d', icon: 'fa-trophy' },
        message: { label: 'Tin nhắn từ Nhà tuyển dụng', bg: '#eef2ff', color: '#4f46e5', icon: 'fa-comment-dots' },
        alert: { label: 'Thông báo việc làm', bg: '#fef3c7', color: '#b45309', icon: 'fa-bell' }
    };
    const meta = typeLabels[n.type] || { label: 'Thông báo hệ thống', bg: '#f1f5f9', color: '#334155', icon: 'fa-circle-info' };
    const timeText = n.time ? new Date(n.time).toLocaleString('vi-VN') : 'Vừa xong';

    const body = document.getElementById('notifDetailModalBody');
    const footer = document.getElementById('notifDetailModalFooter');
    if (body) {
        body.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                <span style="display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:999px; font-size:0.78rem; font-weight:700; background:${meta.bg}; color:${meta.color};">
                    <i class="fa-solid ${meta.icon}"></i> ${meta.label}
                </span>
                <span style="font-size:0.78rem; color:#64748b;"><i class="fa-regular fa-clock"></i> ${timeText}</span>
            </div>
            <h4 style="margin:0 0 10px 0; font-size:1.08rem; font-weight:800; color:#0f172a;">${escapeHtml(n.title)}</h4>
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:14px; font-size:0.92rem; color:#334155; line-height:1.6; white-space:pre-line;">${escapeHtml(n.message)}</div>
        `;
    }
    if (footer) {
        let actionBtn = '';
        if (n.type === 'alert') {
            actionBtn = `<button type="button" class="btn btn-primary btn-sm" onclick="closeModal('notificationDetailModal'); scrollToSection('jobsSection');"><i class="fa-solid fa-magnifying-glass"></i> Xem việc làm phù hợp</button>`;
        } else {
            actionBtn = `<button type="button" class="btn btn-primary btn-sm" onclick="closeModal('notificationDetailModal'); openMyApplicationsModal();"><i class="fa-solid fa-paper-plane"></i> Xem việc làm đã nộp</button>`;
        }
        footer.innerHTML = `
            <button type="button" class="btn btn-outline btn-sm" onclick="closeModal('notificationDetailModal')">Đóng</button>
            ${actionBtn}
        `;
    }

    openModal('notificationDetailModal');
}

function toggleNotificationsDropdown(e) {
    e.stopPropagation();
    const dd = document.getElementById('navNotifDropdown');
    if (dd) dd.classList.toggle('show');
}

function markAllNotifsRead() {
    const readKey = getUserScopedKey('careervibe_read_notifs');
    const currentIds = state.currentNotifIds || [];
    const existing = JSON.parse(localStorage.getItem(readKey) || '[]');
    const merged = Array.from(new Set([...existing, ...currentIds]));
    localStorage.setItem(readKey, JSON.stringify(merged));

    const badge = document.getElementById('navNotifBadge');
    if (badge) badge.style.display = 'none';
    showToast('Đã đánh dấu tất cả thông báo là đã đọc.', 'info');
}

async function openOtpLoginPrompt() {
    const phone = prompt('Nhập Số điện thoại của bạn để nhận mã OTP (VD: 0912345678):');
    if (!phone || phone.trim().length < 8) return;

    const otp = prompt(`Mã OTP xác thực đã được gửi tới ${phone.trim()}.\nNhập mã OTP (VD: 123456):`, '123456');
    if (!otp) return;

    try {
        const res = await apiFetch('/api/Auth/otp-login', {
            method: 'POST',
            body: JSON.stringify({ phoneNumber: phone.trim(), otpCode: otp.trim() })
        });
        state.token = res.accessToken;
        state.currentUser = res.user;
        localStorage.setItem('careervibe_token', state.token);
        localStorage.setItem('careervibe_user', JSON.stringify(state.currentUser));
        reloadUserScopedState();
        updateNavAuthUI();
        closeModal('authModal');
        showToast('Đăng nhập qua OTP SĐT thành công!', 'success');
    } catch (err) {
        showToast('Xác thực OTP thất bại: ' + err.message, 'error');
    }
}

let _isSeedingDiverseJobs = false;
async function ensureDiverseJobs() {
    if (_isSeedingDiverseJobs || !state.allJobs || state.allJobs.length === 0) return;

    const hasPartTime = state.allJobs.some(j => {
        const jt = (j.jobType || '').toLowerCase();
        return jt.includes('part') || jt.includes('bán thời gian') || jt.includes('ban thoi gian');
    });

    const hasRemote = state.allJobs.some(j => {
        const jt = (j.jobType || '').toLowerCase();
        const loc = (j.location || '').toLowerCase();
        return jt.includes('remote') || loc.includes('remote') || jt.includes('từ xa') || jt.includes('tu xa');
    });

    const hasHybrid = state.allJobs.some(j => {
        const jt = (j.jobType || '').toLowerCase();
        return jt.includes('hybrid') || jt.includes('linh hoạt') || jt.includes('linh hoat');
    });

    const hasIntern = state.allJobs.some(j => {
        const jt = (j.jobType || '').toLowerCase();
        const title = (j.title || '').toLowerCase();
        return jt.includes('intern') || jt.includes('thực tập') || jt.includes('thuc tap') || title.includes('intern') || title.includes('thực tập');
    });

    const toCreate = [];

    if (!hasPartTime) {
        toCreate.push(
            {
                title: "Lập trình viên Frontend WordPress & React (Bán thời gian)",
                description: "Tham gia bảo trì và nâng cấp các dự án website thương mại điện tử, landing page bằng React và WordPress. Thời gian làm việc linh động theo ca hoặc buổi tối.",
                requirements: "Có kiến thức về HTML5/CSS3, JavaScript, React cơ bản. Biết làm việc với Git và REST API.",
                benefits: "Mức lương 8 - 12 triệu/tháng theo khối lượng công việc, làm việc bán thời gian linh hoạt không gò bó.",
                salary: 10000000,
                salaryMin: 8000000,
                salaryMax: 12000000,
                companyName: "XYZ Software",
                location: "TP.HCM",
                jobType: "Bán thời gian",
                experienceLevel: "1 - 2 năm kinh nghiệm",
                isActive: true
            },
            {
                title: "Cộng tác viên Content & Social Media Marketing (Bán thời gian)",
                description: "Sáng tạo nội dung bài viết, kịch bản video TikTok và quản trị fanpage truyền thông cho sản phẩm công nghệ.",
                requirements: "Kỹ năng viết lách tốt, nhạy bén với xu hướng mạng xã hội, biết sử dụng Canva hoặc Photoshop cơ bản.",
                benefits: "Thu nhập 6 - 9 triệu/tháng + thưởng KPI theo độ viral, hỗ trợ dấu mộc thực tập nếu cần.",
                salary: 7500000,
                salaryMin: 6000000,
                salaryMax: 9000000,
                companyName: "VNG Talent Hub",
                location: "Hà Nội",
                jobType: "Bán thời gian",
                experienceLevel: "Dưới 1 năm",
                isActive: true
            }
        );
    }

    if (!hasRemote) {
        toCreate.push(
            {
                title: "Senior Golang & Distributed Cloud Engineer (Remote 100%)",
                description: "Thiết kế kiến trúc hệ thống phân tán xử lý hàng triệu requests/giây. Làm việc hoàn toàn từ xa với đội ngũ chuyên gia toàn cầu.",
                requirements: "Tối thiểu 3 năm kinh nghiệm với Golang hoặc C++, am hiểu Kafka, Redis, Docker, Microservices.",
                benefits: "Mức thu nhập hấp dẫn 35 - 55 triệu VNĐ, hỗ trợ 100% trang thiết bị làm việc tại nhà, phụ cấp internet.",
                salary: 45000000,
                salaryMin: 35000000,
                salaryMax: 55000000,
                companyName: "VinAI & Data Labs",
                location: "Remote",
                jobType: "Remote",
                experienceLevel: "Senior (3+ năm)",
                isActive: true
            },
            {
                title: "UI/UX Product Designer & Design System (Remote toàn quốc)",
                description: "Thiết kế giao diện ứng dụng web & mobile app, xây dựng component library và tối ưu trải nghiệm người dùng.",
                requirements: "Thành thạo Figma, Auto Layout, Component System, có portfolio dự án thực tế.",
                benefits: "Lương 22 - 35 triệu, làm việc tự do tại bất kỳ đâu, review lương 2 lần/năm.",
                salary: 28000000,
                salaryMin: 22000000,
                salaryMax: 35000000,
                companyName: "VNG Talent Hub",
                location: "Remote",
                jobType: "Remote",
                experienceLevel: "Middle (2+ năm)",
                isActive: true
            }
        );
    }

    if (!hasHybrid) {
        toCreate.push(
            {
                title: "DevOps & Cloud Systems Architect (Hybrid linh hoạt)",
                description: "Vận hành hệ thống CI/CD, hạ tầng Kubernetes trên AWS, làm việc 2 ngày/tuần tại văn phòng và 3 ngày tại nhà.",
                requirements: "Kinh nghiệm với AWS, Kubernetes, Terraform, Docker, giám sát Prometheus/Grafana.",
                benefits: "Lương 30 - 48 triệu, thưởng quý theo dự án, làm việc Hybrid linh hoạt, cung cấp laptop xịn.",
                salary: 38000000,
                salaryMin: 30000000,
                salaryMax: 48000000,
                companyName: "ABC Technology",
                location: "Hà Nội",
                jobType: "Hybrid",
                experienceLevel: "Senior (3+ năm)",
                isActive: true
            },
            {
                title: "Chuyên viên Phân tích Nghiệp vụ (Business Analyst - Hybrid)",
                description: "Khảo sát và phân tích yêu cầu phần mềm của khách hàng doanh nghiệp, viết tài liệu BRD/SRS và làm việc với team Dev.",
                requirements: "Tối thiểu 2 năm kinh nghiệm BA phần mềm, kỹ năng giao tiếp và mô hình hóa BPMN tốt.",
                benefits: "Lương 20 - 32 triệu, chế độ Hybrid 2 ngày Remote/tuần, môi trường làm việc trẻ trung năng động.",
                salary: 26000000,
                salaryMin: 20000000,
                salaryMax: 32000000,
                companyName: "FPT Tech Solutions",
                location: "Đà Nẵng",
                jobType: "Hybrid",
                experienceLevel: "Middle (2+ năm)",
                isActive: true
            }
        );
    }

    if (!hasIntern) {
        toCreate.push(
            {
                title: "Thực tập sinh Lập trình .NET Core & SQL (Có trợ cấp hàng tháng)",
                description: "Được tham gia dự án thực tế của công ty, được Senior Developer mentor 1-1 về ASP.NET Core Web API, Entity Framework và Clean Architecture.",
                requirements: "Sinh viên năm cuối hoặc mới tốt nghiệp ngành CNTT, nắm chắc C#, OOP và cơ sở dữ liệu SQL Server. Tinh thần ham học hỏi.",
                benefits: "Trợ cấp thực tập 4 - 7 triệu/tháng, đóng dấu mộc thực tập chuẩn, cơ hội ký hợp đồng chính thức sau 3 tháng.",
                salary: 5500000,
                salaryMin: 4000000,
                salaryMax: 7000000,
                companyName: "FPT Tech Solutions",
                location: "Hà Nội",
                jobType: "Thực tập sinh",
                experienceLevel: "Không yêu cầu kinh nghiệm",
                isActive: true
            },
            {
                title: "Thực tập sinh Frontend ReactJS / TypeScript (Đào tạo lên chính thức)",
                description: "Tham gia xây dựng giao diện ứng dụng web cho khách hàng với React, TypeScript và TailwindCSS dưới sự hướng dẫn của Tech Lead.",
                requirements: "Hiểu biết về HTML/CSS/JavaScript, React cơ bản, sẵn sàng làm việc toàn thời gian hoặc tối thiểu 4 ngày/tuần.",
                benefits: "Trợ cấp 4 - 6 triệu/tháng, miễn phí cơm trưa, teambuilding hàng tháng, đào tạo kỹ năng chuyên nghiệp.",
                salary: 5000000,
                salaryMin: 4000000,
                salaryMax: 6000000,
                companyName: "XYZ Software",
                location: "TP.HCM",
                jobType: "Thực tập sinh",
                experienceLevel: "Dành cho sinh viên",
                isActive: true
            }
        );
    }

    if (toCreate.length > 0) {
        _isSeedingDiverseJobs = true;
        try {
            for (const item of toCreate) {
                await fetch('/api/Jobs', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(item)
                });
            }
            const refreshed = await apiFetch('/api/Jobs/details');
            if (refreshed && refreshed.length > 0) {
                state.allJobs = [...refreshed];
                if (state.activeTab && state.activeTab !== 'all') {
                    applyClientJobFilter();
                }
            }
        } catch (err) {
            console.error("Auto seeding diverse jobs error:", err);
        } finally {
            _isSeedingDiverseJobs = false;
        }
    }
}

function showFavoriteJobsTab(btn) {
    document.querySelectorAll('.section-tabs .tab-btn').forEach(b => b.classList.remove('active'));
    if (btn && btn.classList) {
        btn.classList.add('active');
    } else {
        const tab = document.getElementById('tabFavJobs');
        if (tab) tab.classList.add('active');
    }

    const master = (state.allJobs && state.allJobs.length > 0) ? state.allJobs : (state.jobs || []);
    const favJobs = master.filter(j => state.favoriteJobIds.includes(j.id));
    const jobsCount = document.getElementById('jobsCountText');
    if (jobsCount) {
        jobsCount.textContent = `Có ${favJobs.length} việc làm bạn đã lưu trong danh sách yêu thích`;
    }
    renderJobsList(favJobs);
}

function clearAllFavorites() {
    if (state.favoriteJobIds.length === 0) return;
    if (confirm("Bạn có chắc chắn muốn bỏ lưu tất cả các việc làm yêu thích không?")) {
        state.favoriteJobIds = [];
        localStorage.setItem(getUserScopedKey('careervibe_favorites'), JSON.stringify([]));
        showToast("Đã xóa toàn bộ việc làm đã lưu.", "info");
        updateFavoritesUI();
    }
}
