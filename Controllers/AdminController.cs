using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using JobApi.Data;
using JobApi.DTOs;
using JobApi.Exceptions;
using JobApi.Models;

namespace JobApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AdminController : ControllerBase
{
    private readonly AppDbContext _db;

    public AdminController(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Lấy thống kê tổng quan toàn hệ thống cho Dashboard Admin
    /// </summary>
    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        var totalJobs = await _db.Jobs.CountAsync();
        var activeJobs = await _db.Jobs.CountAsync(j => j.IsActive);
        var hiddenJobs = totalJobs - activeJobs;
        var totalCompanies = await _db.Companies.CountAsync();
        var verifiedCompanies = await _db.Companies.CountAsync(c => c.IsVerified);
        var pendingVerificationCompanies = totalCompanies - verifiedCompanies;

        var totalUsers = await _db.Users.CountAsync();
        var activeUsers = await _db.Users.CountAsync(u => u.IsActive);
        var candidateCount = await _db.Users.CountAsync(u => u.Role == "Candidate");
        var recruiterCount = await _db.Users.CountAsync(u => u.Role == "Recruiter");
        var adminCount = await _db.Users.CountAsync(u => u.Role == "Admin");
        var staffCount = await _db.Users.CountAsync(u => u.Role == "Admin" || u.Role == "Moderator" || u.Role == "Accountant");
        var totalApplications = await _db.Applications.CountAsync();
        var pendingReportsCount = await _db.ViolationReports.CountAsync(r => r.Status == "Pending");

        var statusSubmitted = await _db.Applications.CountAsync(a => a.Status == ApplicationStatus.Submitted || a.Status == ApplicationStatus.Pending);
        var statusReviewed = await _db.Applications.CountAsync(a => a.Status == ApplicationStatus.Reviewed);
        var statusInterview = await _db.Applications.CountAsync(a => a.Status == ApplicationStatus.Interview);
        var statusOffered = await _db.Applications.CountAsync(a => a.Status == ApplicationStatus.Offered);
        var statusRejected = await _db.Applications.CountAsync(a => a.Status == ApplicationStatus.Rejected);

        // Doanh thu nền tảng ước tính từ gói đăng tin nổi bật & gói xác thực / mở khóa CV
        decimal platformRevenue = (verifiedCompanies * 2500000m) + (activeJobs * 500000m) + (statusOffered * 1000000m);

        var recentJobs = await _db.Jobs.AsNoTracking()
            .OrderByDescending(j => j.CreatedAt)
            .Take(5)
            .Select(j => new { j.Id, j.Title, j.CompanyName, j.Salary, j.Location, j.IsActive, j.CreatedAt })
            .ToListAsync();

        var recentApps = await _db.Applications.AsNoTracking()
            .Include(a => a.Job)
            .Include(a => a.Candidate)
            .OrderByDescending(a => a.AppliedAt)
            .Take(5)
            .Select(a => new
            {
                a.Id,
                JobTitle = a.Job != null ? a.Job.Title : "N/A",
                CandidateName = a.Candidate != null ? a.Candidate.FullName : "Ứng viên",
                Status = a.Status.ToString(),
                a.AppliedAt
            })
            .ToListAsync();

        var monthlyGrowth = new[]
        {
            new { month = "T7", jobs = Math.Max(4, totalJobs / 6), connections = Math.Max(1, statusOffered / 4 + 2), revenueMillions = Math.Round((double)platformRevenue / 1000000.0 * 0.45, 1) },
            new { month = "T8", jobs = Math.Max(6, totalJobs / 5), connections = Math.Max(2, statusOffered / 3 + 3), revenueMillions = Math.Round((double)platformRevenue / 1000000.0 * 0.58, 1) },
            new { month = "T9", jobs = Math.Max(9, totalJobs / 4), connections = Math.Max(3, statusOffered / 2 + 4), revenueMillions = Math.Round((double)platformRevenue / 1000000.0 * 0.72, 1) },
            new { month = "T10", jobs = Math.Max(12, totalJobs / 3), connections = Math.Max(4, statusOffered + 5), revenueMillions = Math.Round((double)platformRevenue / 1000000.0 * 0.85, 1) },
            new { month = "T11", jobs = totalJobs, connections = Math.Max(5, statusOffered + statusInterview), revenueMillions = Math.Round((double)platformRevenue / 1000000.0, 1) }
        };

        return Ok(new
        {
            totalJobs,
            activeJobs,
            hiddenJobs,
            totalCompanies,
            verifiedCompanies,
            pendingVerificationCompanies,
            totalUsers,
            activeUsers,
            candidateCount,
            recruiterCount,
            adminCount,
            staffCount,
            totalApplications,
            successfulConnections = statusOffered,
            pendingReportsCount,
            platformRevenue,
            monthlyGrowth,
            applicationsByStatus = new
            {
                submitted = statusSubmitted,
                reviewed = statusReviewed,
                interview = statusInterview,
                offered = statusOffered,
                rejected = statusRejected
            },
            recentJobs,
            recentApplications = recentApps
        });
    }

    /// <summary>
    /// Thêm danh mục ngành nghề mới
    /// </summary>
    [HttpPost("categories")]
    public async Task<IActionResult> CreateCategory([FromBody] JobCategoryUpsertDto request)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            throw new BadRequestException("Tên ngành nghề không được để trống.");
        }

        var cat = new JobCategory
        {
            Name = request.Name.Trim(),
            Description = request.Description?.Trim() ?? ""
        };
        _db.JobCategories.Add(cat);
        await _db.SaveChangesAsync();
        return Ok(new JobCategoryResponseDto { Id = cat.Id, Name = cat.Name, Description = cat.Description });
    }

    /// <summary>
    /// Xóa danh mục ngành nghề
    /// </summary>
    [HttpDelete("categories/{id:int}")]
    public async Task<IActionResult> DeleteCategory(int id)
    {
        var cat = await _db.JobCategories.FindAsync(id);
        if (cat is null)
        {
            throw new NotFoundException("Không tìm thấy danh mục ngành.");
        }

        _db.JobCategories.Remove(cat);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>
    /// Thêm kỹ năng mới
    /// </summary>
    [HttpPost("skills")]
    public async Task<IActionResult> CreateSkill([FromBody] SkillUpsertDto request)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            throw new BadRequestException("Tên kỹ năng không được để trống.");
        }

        var skill = new Skill { Name = request.Name.Trim() };
        _db.Skills.Add(skill);
        await _db.SaveChangesAsync();
        return Ok(new SkillResponseDto { Id = skill.Id, Name = skill.Name });
    }

    /// <summary>
    /// Xóa kỹ năng
    /// </summary>
    [HttpDelete("skills/{id:int}")]
    public async Task<IActionResult> DeleteSkill(int id)
    {
        var skill = await _db.Skills.FindAsync(id);
        if (skill is null)
        {
            throw new NotFoundException("Không tìm thấy kỹ năng.");
        }

        _db.Skills.Remove(skill);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // =========================================================================
    // BÁO CÁO VI PHẠM (Moderation & Reports)
    // =========================================================================
    [HttpGet("reports")]
    public async Task<IActionResult> GetReports([FromQuery] string? reporterRole, [FromQuery] string? status)
    {
        var query = _db.ViolationReports.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(reporterRole))
        {
            query = query.Where(r => r.ReporterRole == reporterRole.Trim());
        }
        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(r => r.Status == status.Trim());
        }

        var list = await query.OrderByDescending(r => r.CreatedAt).ToListAsync();
        return Ok(list);
    }

    [HttpPost("reports")]
    public async Task<IActionResult> CreateReport([FromBody] ViolationReportUpsertDto request)
    {
        if (string.IsNullOrWhiteSpace(request.TargetTitle) || string.IsNullOrWhiteSpace(request.Reason))
        {
            throw new BadRequestException("Vui lòng nhập đầy đủ đối tượng và lý do báo cáo vi phạm.");
        }

        var report = new ViolationReport
        {
            ReporterRole = string.IsNullOrWhiteSpace(request.ReporterRole) ? "Candidate" : request.ReporterRole.Trim(),
            ReporterName = string.IsNullOrWhiteSpace(request.ReporterName) ? "Người dùng ẩn danh" : request.ReporterName.Trim(),
            TargetType = string.IsNullOrWhiteSpace(request.TargetType) ? "Job" : request.TargetType.Trim(),
            TargetId = request.TargetId,
            TargetTitle = request.TargetTitle.Trim(),
            Category = string.IsNullOrWhiteSpace(request.Category) ? "Sai phạm chính sách" : request.Category.Trim(),
            Reason = request.Reason.Trim(),
            Status = "Pending",
            CreatedAt = DateTime.UtcNow
        };

        _db.ViolationReports.Add(report);
        await _db.SaveChangesAsync();
        return Ok(report);
    }

    [HttpPut("reports/{id:int}/resolve")]
    public async Task<IActionResult> ResolveReport(int id, [FromBody] ResolveReportDto request)
    {
        var report = await _db.ViolationReports.FindAsync(id);
        if (report is null)
        {
            throw new NotFoundException($"Không tìm thấy báo cáo vi phạm Id = {id}.");
        }

        var newStatus = string.IsNullOrWhiteSpace(request.Status) ? "Resolved" : request.Status.Trim();
        if (newStatus != "Resolved" && newStatus != "Dismissed" && newStatus != "Pending")
        {
            throw new BadRequestException("Trạng thái xử lý không hợp lệ.");
        }

        report.Status = newStatus;
        report.AdminNote = request.AdminNote?.Trim();
        report.ResolvedAt = newStatus == "Pending" ? null : DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return Ok(report);
    }

    // =========================================================================
    // CHUẨN HÓA DANH MỤC DỮ LIỆU (Cấp bậc & Khu vực địa lý)
    // =========================================================================
    [HttpGet("master-data")]
    public async Task<IActionResult> GetMasterData([FromQuery] string? type)
    {
        var query = _db.MasterDataItems.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(type))
        {
            query = query.Where(m => m.Type == type.Trim());
        }

        var items = await query.OrderBy(m => m.Type).ThenBy(m => m.DisplayOrder).ThenBy(m => m.Name).ToListAsync();
        return Ok(items);
    }

    [HttpPost("master-data")]
    public async Task<IActionResult> CreateMasterData([FromBody] MasterDataUpsertDto request)
    {
        if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Type))
        {
            throw new BadRequestException("Loại danh mục và tên giá trị không được để trống.");
        }

        var type = request.Type.Trim();
        if (type != "Level" && type != "Location")
        {
            throw new BadRequestException("Loại danh mục chỉ hỗ trợ 'Level' hoặc 'Location'.");
        }

        var item = new MasterDataItem
        {
            Type = type,
            Name = request.Name.Trim(),
            Description = request.Description?.Trim(),
            DisplayOrder = request.DisplayOrder ?? 0
        };

        _db.MasterDataItems.Add(item);
        await _db.SaveChangesAsync();
        return Ok(item);
    }

    [HttpDelete("master-data/{id:int}")]
    public async Task<IActionResult> DeleteMasterData(int id)
    {
        var item = await _db.MasterDataItems.FindAsync(id);
        if (item is null)
        {
            throw new NotFoundException($"Không tìm thấy danh mục Id = {id}.");
        }

        _db.MasterDataItems.Remove(item);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}

public class ViolationReportUpsertDto
{
    public string ReporterRole { get; set; } = "Candidate";
    public string ReporterName { get; set; } = string.Empty;
    public string TargetType { get; set; } = "Job";
    public int? TargetId { get; set; }
    public string TargetTitle { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
}

public class ResolveReportDto
{
    public string Status { get; set; } = "Resolved";
    public string? AdminNote { get; set; }
}

public class MasterDataUpsertDto
{
    public string Type { get; set; } = "Level";
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int? DisplayOrder { get; set; }
}
