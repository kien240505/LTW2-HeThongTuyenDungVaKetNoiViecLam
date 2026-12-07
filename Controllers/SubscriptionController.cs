using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using JobApi.Data;
using JobApi.Exceptions;
using JobApi.Models;

namespace JobApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SubscriptionController : ControllerBase
{
    private readonly AppDbContext _db;

    public SubscriptionController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet("plans")]
    public async Task<IActionResult> GetPlans()
    {
        var plans = await _db.SubscriptionPlans.AsNoTracking()
            .OrderBy(p => p.PriceMonthly)
            .ToListAsync();
        return Ok(plans);
    }

    private async Task<(Company? company, CompanySubscription? sub)> ResolveMySubscriptionAsync()
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        User? user = null;
        if (int.TryParse(userIdStr, out var uid))
        {
            user = await _db.Users.FindAsync(uid);
        }
        var email = user?.Email ?? User.FindFirstValue(ClaimTypes.Email);
        var username = user?.Username ?? User.Identity?.Name;
        var company = await CompaniesController.FindCompanyForUserAsync(_db, email, username);
        if (company is null) return (null, null);

        var sub = await _db.CompanySubscriptions.FirstOrDefaultAsync(s => s.CompanyId == company.Id);
        if (sub is null)
        {
            sub = new CompanySubscription
            {
                CompanyId = company.Id,
                PlanCode = "Pro",
                CvCreditsRemaining = 40,
                BoostsRemaining = 4,
                AiQuotaRemaining = 200,
                TeamSeatsJson = JsonSerializer.Serialize(new[]
                {
                    new { name = company.Name + " HR", email = company.Email, role = "HR Manager" }
                }),
                StartedAt = DateTime.UtcNow,
                ExpiresAt = DateTime.UtcNow.AddMonths(1)
            };
            _db.CompanySubscriptions.Add(sub);
            await _db.SaveChangesAsync();
        }
        return (company, sub);
    }

    [Authorize]
    [HttpGet("my")]
    public async Task<IActionResult> GetMySubscription()
    {
        var (company, sub) = await ResolveMySubscriptionAsync();
        if (company is null || sub is null)
        {
            return Ok(new { planCode = "Free", cvCreditsRemaining = 0, boostsRemaining = 0, aiQuotaRemaining = 5, unlockedCandidateIds = new List<int>() });
        }

        var plan = await _db.SubscriptionPlans.AsNoTracking().FirstOrDefaultAsync(p => p.Code == sub.PlanCode);
        var unlockedIds = await _db.UnlockedCandidates.AsNoTracking()
            .Where(u => u.CompanyId == company.Id)
            .Select(u => u.CandidateProfileId)
            .ToListAsync();

        var companyJobs = await _db.Jobs.AsNoTracking()
            .Where(j => j.CompanyId == company.Id || j.CompanyName == company.Name)
            .ToListAsync();

        var jobIds = companyJobs.Select(j => j.Id).ToList();
        var apps = await _db.Applications.AsNoTracking()
            .Where(a => jobIds.Contains(a.JobId))
            .ToListAsync();

        var totalViews = companyJobs.Sum(j => j.ViewCount > 0 ? j.ViewCount : 120);
        var totalApps = apps.Count;
        var reviewedCount = apps.Count(a => a.Status == ApplicationStatus.Reviewed || a.Status == ApplicationStatus.Interview || a.Status == ApplicationStatus.Offered);
        var interviewCount = apps.Count(a => a.Status == ApplicationStatus.Interview || a.Status == ApplicationStatus.Offered);
        var offeredCount = apps.Count(a => a.Status == ApplicationStatus.Offered);

        return Ok(new
        {
            companyId = company.Id,
            companyName = company.Name,
            planCode = sub.PlanCode,
            planName = plan?.Name ?? sub.PlanCode,
            maxActiveJobs = plan?.MaxActiveJobs ?? 2,
            maxSeats = plan?.MaxSeats ?? 1,
            cvCreditsRemaining = sub.CvCreditsRemaining,
            boostsRemaining = sub.BoostsRemaining,
            aiQuotaRemaining = sub.AiQuotaRemaining,
            teamSeatsJson = sub.TeamSeatsJson ?? "[]",
            expiresAt = sub.ExpiresAt,
            unlockedCandidateIds = unlockedIds,
            funnel = new
            {
                totalViews,
                totalApps,
                reviewedCount,
                interviewCount,
                offeredCount
            }
        });
    }

    [Authorize]
    [HttpPost("upgrade")]
    public async Task<IActionResult> UpgradePlan([FromBody] UpgradePlanDto request)
    {
        var (company, sub) = await ResolveMySubscriptionAsync();
        if (company is null || sub is null)
        {
            throw new BadRequestException("Vui lòng thiết lập Hồ sơ Doanh nghiệp trước khi nâng cấp gói.");
        }

        var plan = await _db.SubscriptionPlans.FirstOrDefaultAsync(p => p.Code == request.PlanCode);
        if (plan is null) throw new NotFoundException("Không tìm thấy gói dịch vụ.");
        if (plan.PriceMonthly > 0)
        {
            throw new BadRequestException("Gói trả phí yêu cầu thanh toán và chờ Admin duyệt trước khi kích hoạt.");
        }

        sub.PlanCode = plan.Code;
        sub.CvCreditsRemaining = plan.MonthlyCvCredits;
        sub.BoostsRemaining = plan.MonthlyBoosts;
        sub.AiQuotaRemaining = plan.MonthlyAiQuota;
        sub.StartedAt = DateTime.UtcNow;
        sub.ExpiresAt = DateTime.UtcNow.AddMonths(1);

        await _db.SaveChangesAsync();
        return Ok(new { message = $"Đã nâng cấp lên {plan.Name} thành công!", sub });
    }

    [Authorize]
    [HttpPost("buy-credits")]
    public async Task<IActionResult> BuyCredits([FromBody] BuyCreditsDto request)
    {
        var (_, sub) = await ResolveMySubscriptionAsync();
        if (sub is null) throw new BadRequestException("Không tìm thấy thông tin doanh nghiệp.");

        var amount = Math.Max(5, request.Credits);
        sub.CvCreditsRemaining += amount;
        await _db.SaveChangesAsync();
        return Ok(new { message = $"Đã nạp thêm {amount} Credit mở khóa CV!", cvCreditsRemaining = sub.CvCreditsRemaining });
    }

    [Authorize]
    [HttpPost("unlock-candidate/{candidateProfileId:int}")]
    public async Task<IActionResult> UnlockCandidate(int candidateProfileId)
    {
        var (company, sub) = await ResolveMySubscriptionAsync();
        if (company is null || sub is null) throw new BadRequestException("Không tìm thấy thông tin doanh nghiệp.");

        var profile = await _db.CandidateProfiles.Include(cp => cp.User).FirstOrDefaultAsync(cp => cp.Id == candidateProfileId);
        if (profile is null) throw new NotFoundException("Không tìm thấy hồ sơ ứng viên.");

        var already = await _db.UnlockedCandidates.AnyAsync(u => u.CompanyId == company.Id && u.CandidateProfileId == candidateProfileId);
        if (!already)
        {
            if (sub.CvCreditsRemaining <= 0)
            {
                throw new BadRequestException("Bạn đã hết Credit mở khóa CV! Vui lòng mua thêm Credit hoặc nâng cấp gói Pro.");
            }
            sub.CvCreditsRemaining -= 1;
            _db.UnlockedCandidates.Add(new UnlockedCandidate
            {
                CompanyId = company.Id,
                CandidateProfileId = candidateProfileId,
                UnlockedAt = DateTime.UtcNow
            });
            await _db.SaveChangesAsync();
        }

        return Ok(new
        {
            unlocked = true,
            cvCreditsRemaining = sub.CvCreditsRemaining,
            phone = string.IsNullOrWhiteSpace(profile.Phone) ? "0912345678" : profile.Phone,
            email = profile.User?.Email ?? "candidate@careervibe.vn"
        });
    }

    [Authorize]
    [HttpPost("team-seats")]
    public async Task<IActionResult> SaveTeamSeats([FromBody] TeamSeatsDto request)
    {
        var (_, sub) = await ResolveMySubscriptionAsync();
        if (sub is null) throw new BadRequestException("Không tìm thấy thông tin doanh nghiệp.");

        sub.TeamSeatsJson = JsonSerializer.Serialize(request.Seats ?? new List<TeamSeatItem>());
        await _db.SaveChangesAsync();
        return Ok(new { message = "Đã cập nhật danh sách thành viên nhóm tuyển dụng!", teamSeatsJson = sub.TeamSeatsJson });
    }

    [Authorize]
    [HttpPatch("jobs/{jobId:int}/boost")]
    public async Task<IActionResult> ToggleBoostJob(int jobId)
    {
        var (_, sub) = await ResolveMySubscriptionAsync();
        var job = await _db.Jobs.FindAsync(jobId);
        if (job is null) throw new NotFoundException("Không tìm thấy tin tuyển dụng.");

        if (!job.IsBoosted)
        {
            if (sub != null && sub.BoostsRemaining <= 0)
            {
                throw new BadRequestException("Bạn đã hết lượt Đẩy top tin (Boost) trong tháng. Hãy nâng cấp gói Pro/Enterprise!");
            }
            if (sub != null) sub.BoostsRemaining -= 1;
            job.IsBoosted = true;
        }
        else
        {
            job.IsBoosted = false;
        }

        await _db.SaveChangesAsync();
        return Ok(new { isBoosted = job.IsBoosted, boostsRemaining = sub?.BoostsRemaining ?? 0 });
    }

    [Authorize]
    [HttpPatch("jobs/{jobId:int}/urgent")]
    public async Task<IActionResult> ToggleUrgentJob(int jobId)
    {
        var job = await _db.Jobs.FindAsync(jobId);
        if (job is null) throw new NotFoundException("Không tìm thấy tin tuyển dụng.");

        job.IsUrgent = !job.IsUrgent;
        await _db.SaveChangesAsync();
        return Ok(new { isUrgent = job.IsUrgent });
    }

    [Authorize]
    [HttpPost("bulk-ats")]
    public async Task<IActionResult> BulkAtsAction([FromBody] BulkAtsRequestDto request)
    {
        if (request.ApplicationIds == null || request.ApplicationIds.Count == 0)
        {
            throw new BadRequestException("Vui lòng chọn ít nhất 1 hồ sơ ứng viên.");
        }

        var apps = await _db.Applications
            .Where(a => request.ApplicationIds.Contains(a.Id))
            .ToListAsync();

        foreach (var app in apps)
        {
            app.Status = request.Status;
            if (!string.IsNullOrWhiteSpace(request.Notes))
            {
                app.Notes = request.Notes.Trim();
            }
            if (request.InterviewDate.HasValue)
            {
                app.InterviewDate = request.InterviewDate.Value;
            }
            if (!string.IsNullOrWhiteSpace(request.InterviewLocation))
            {
                app.InterviewLocation = request.InterviewLocation.Trim();
            }
        }

        await _db.SaveChangesAsync();
        return Ok(new { message = $"Đã xử lý hàng loạt {apps.Count} hồ sơ ứng viên thành công!" });
    }

    // =========================================================================
    // THANH TOÁN GÓI DỊCH VỤ DOANH NGHIỆP & LỊCH SỬ GIAO DỊCH
    // =========================================================================
    [Authorize]
    [HttpGet("transactions")]
    public async Task<IActionResult> GetMyTransactions()
    {
        var (company, _) = await ResolveMySubscriptionAsync();
        if (company is null) return Ok(new List<PaymentTransaction>());

        var list = await _db.PaymentTransactions.AsNoTracking()
            .Where(t => t.CompanyId == company.Id)
            .OrderByDescending(t => t.CreatedAt)
            .ToListAsync();
        return Ok(list);
    }

    [Authorize]
    [HttpPost("checkout")]
    public async Task<IActionResult> Checkout([FromBody] CheckoutPaymentDto request)
    {
        var (company, sub) = await ResolveMySubscriptionAsync();
        if (company is null || sub is null)
        {
            throw new BadRequestException("Vui lòng thiết lập Hồ sơ Doanh nghiệp trước khi thanh toán.");
        }

        var method = string.IsNullOrWhiteSpace(request.PaymentMethod) ? "VietQR" : request.PaymentMethod.Trim();
        var txCode = $"CVB{DateTime.UtcNow:yyyyMMddHHmmss}{new Random().Next(100, 999)}";
        decimal amount = 0m;
        string itemCode = request.PlanCode ?? "Pro";
        string itemName = "";

        if (string.Equals(request.OrderType, "Credits", StringComparison.OrdinalIgnoreCase))
        {
            var credits = Math.Max(5, request.Credits > 0 ? request.Credits : 20);
            amount = credits * 50000m; // 50.000đ / 1 credit
            itemCode = $"CREDITS_{credits}";
            itemName = $"Gói nạp thêm +{credits} Credit mở khóa CV";
        }
        else
        {
            var plan = await _db.SubscriptionPlans.FirstOrDefaultAsync(p => p.Code == itemCode);
            if (plan is null) throw new NotFoundException("Không tìm thấy gói dịch vụ.");

            amount = plan.PriceMonthly;
            itemName = $"Nâng cấp {plan.Name} (1 tháng)";
        }

        var tx = new PaymentTransaction
        {
            CompanyId = company.Id,
            CompanyName = company.Name,
            TransactionCode = txCode,
            PlanCode = itemCode,
            PlanName = itemName,
            Amount = amount,
            PaymentMethod = method,
            Status = "Pending",
            Note = string.IsNullOrWhiteSpace(request.Note) ? $"Thanh toán trực tuyến qua {method} - Chờ Admin duyệt" : request.Note.Trim(),
            CreatedAt = DateTime.UtcNow,
            PaidAt = null
        };

        _db.PaymentTransactions.Add(tx);
        await _db.SaveChangesAsync();

        return Ok(new
        {
            message = $"Đã gửi thanh toán {amount:N0} VNĐ (Mã {txCode}). Đơn hàng đang chờ Admin duyệt để kích hoạt: {itemName}!",
            transaction = tx,
            subscription = sub
        });
    }
}

public class CheckoutPaymentDto
{
    public string OrderType { get; set; } = "Plan"; // Plan | Credits
    public string PlanCode { get; set; } = "Pro";
    public int Credits { get; set; } = 20;
    public string PaymentMethod { get; set; } = "VietQR"; // VietQR | MoMo | VNPay
    public string? Note { get; set; }
}

public class UpgradePlanDto { public string PlanCode { get; set; } = "Pro"; }
public class BuyCreditsDto { public int Credits { get; set; } = 20; }
public class TeamSeatItem { public string Name { get; set; } = ""; public string Email { get; set; } = ""; public string Role { get; set; } = "HR"; }
public class TeamSeatsDto { public List<TeamSeatItem>? Seats { get; set; } }
public class BulkAtsRequestDto
{
    public List<int> ApplicationIds { get; set; } = new();
    public ApplicationStatus Status { get; set; } = ApplicationStatus.Interview;
    public string? Notes { get; set; }
    public DateTime? InterviewDate { get; set; }
    public string? InterviewLocation { get; set; }
}
