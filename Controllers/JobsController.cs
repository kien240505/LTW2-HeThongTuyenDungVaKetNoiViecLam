using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using JobApi.Data;
using JobApi.DTOs;
using JobApi.Exceptions;
using JobApi.Models;
using JobApi.Services;

namespace JobApi.Controllers;

[ApiController]
[Route("api/[controller]")]
[Route("api/job")]
public class JobsController : ControllerBase
{
    private readonly IJobService _jobService;
    private readonly AppDbContext _db;

    public JobsController(IJobService jobService, AppDbContext db)
    {
        _jobService = jobService;
        _db = db;
    }

    /// <summary>
    /// Lấy danh sách việc làm riêng do công ty của Nhà tuyển dụng hiện tại đăng
    /// </summary>
    [HttpGet("my")]
    public async Task<ActionResult<List<JobResponseDto>>> GetMyJobs()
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

        if (company is null)
        {
            return Ok(new List<JobResponseDto>());
        }

        var jobs = await _db.Jobs.AsNoTracking()
            .Include(j => j.Category)
            .Where(j => j.CompanyId == company.Id || j.CompanyName == company.Name || j.CompanyName.Contains(company.Name) || company.Name.Contains(j.CompanyName))
            .OrderByDescending(j => j.CreatedAt)
            .Select(j => new JobResponseDto
            {
                Id = j.Id,
                Title = j.Title,
                Description = j.Description,
                Salary = j.Salary,
                SalaryMin = j.SalaryMin,
                SalaryMax = j.SalaryMax,
                CompanyName = j.CompanyName,
                Location = j.Location,
                JobType = j.JobType,
                ExperienceLevel = j.ExperienceLevel,
                CompanyId = j.CompanyId,
                CategoryId = j.CategoryId,
                CategoryName = j.Category != null ? j.Category.Name : null,
                Deadline = j.Deadline,
                CreatedAt = j.CreatedAt,
                IsActive = j.IsActive,
                IsBoosted = j.IsBoosted,
                IsUrgent = j.IsUrgent,
                ViewCount = j.ViewCount,
                ApprovalStatus = j.ApprovalStatus,
                AdminReviewNote = j.AdminReviewNote
            })
            .ToListAsync();

        return Ok(jobs);
    }

    /// <summary>
    /// Endpoint GET /api/job. Trả về List 3 tên công việc theo yêu cầu bài lab
    /// </summary>
    [HttpGet]
    public ActionResult<List<string>> GetAll()
    {
        var jobs = _jobService.GetAll();
        return Ok(jobs);
    }

    /// <summary>
    /// Endpoint GET chi tiết đầy đủ danh sách công việc
    /// </summary>
    [HttpGet("details")]
    public async Task<ActionResult<IReadOnlyList<JobResponseDto>>> GetAllDetails(
        [FromQuery] string? keyword,
        [FromQuery] string? location,
        [FromQuery] string? jobType,
        [FromQuery] int? categoryId,
        [FromQuery] bool includeUnapproved = false)
    {
        var allowUnapproved = includeUnapproved && (User.IsInRole("Admin") || User.IsInRole("Moderator"));
        var jobs = await _jobService.GetAllAsync(keyword, location, jobType, categoryId, allowUnapproved);
        return Ok(jobs);
    }

    /// <summary>
    /// Lấy top 10 tin tuyển dụng nổi bật (Quảng cáo / Sponsored)
    /// </summary>
    [HttpGet("featured")]
    public async Task<ActionResult<IReadOnlyList<JobResponseDto>>> GetFeaturedAds()
    {
        var allApproved = await _jobService.GetAllAsync(includeUnapproved: false);
        var featured = allApproved
            .OrderByDescending(j => j.IsBoosted)
            .ThenByDescending(j => j.IsUrgent)
            .ThenByDescending(j => j.SalaryMax ?? j.Salary)
            .ThenByDescending(j => j.Id)
            .Take(10)
            .ToList();
        return Ok(featured);
    }

    /// <summary>
    /// Lấy số liệu thống kê thời gian thực từ Database cho trang chủ
    /// </summary>
    [HttpGet("stats")]
    public async Task<IActionResult> GetPublicStats()
    {
        var totalJobs = await _db.Jobs.CountAsync(j => j.IsActive && j.ApprovalStatus == "Approved");
        var activeJobs = totalJobs;
        var totalCompanies = await _db.Companies.CountAsync();
        var totalUsers = await _db.Users.CountAsync();
        var totalApplications = await _db.Applications.CountAsync();
        var totalCategories = await _db.JobCategories.CountAsync();

        return Ok(new
        {
            totalJobs,
            activeJobs,
            totalCompanies,
            totalUsers,
            totalApplications,
            totalCategories
        });
    }

    /// <summary>
    /// Lấy chi tiết công việc theo ID
    /// </summary>
    [HttpGet("{id:int}")]
    public async Task<ActionResult<JobResponseDto>> GetById(int id)
    {
        var job = await _jobService.GetByIdAsync(id);
        if (job is null)
        {
            throw new NotFoundException($"Không tìm thấy công việc với Id = {id}.");
        }
        return Ok(job);
    }

    /// <summary>
    /// Lấy danh mục ngành nghề
    /// </summary>
    [HttpGet("categories")]
    public async Task<ActionResult<List<JobCategoryResponseDto>>> GetCategories()
    {
        var categories = await _db.JobCategories
            .AsNoTracking()
            .Select(c => new JobCategoryResponseDto
            {
                Id = c.Id,
                Name = c.Name,
                Description = c.Description
            })
            .ToListAsync();
        return Ok(categories);
    }

    /// <summary>
    /// Lấy danh sách kỹ năng
    /// </summary>
    [HttpGet("skills")]
    public async Task<ActionResult<List<SkillResponseDto>>> GetSkills()
    {
        var skills = await _db.Skills
            .AsNoTracking()
            .Select(s => new SkillResponseDto
            {
                Id = s.Id,
                Name = s.Name
            })
            .ToListAsync();
        return Ok(skills);
    }

    /// <summary>
    /// Đăng tin tuyển dụng mới
    /// </summary>
    [HttpPost]
    public async Task<ActionResult<JobResponseDto>> Create([FromBody] JobUpsertDto request)
    {
        if (User.IsInRole("Admin") || User.IsInRole("Moderator") || User.IsInRole("Accountant"))
        {
            throw new ForbiddenException("Quản trị viên không được phép đăng hoặc sửa tin tuyển dụng, chỉ được kiểm duyệt và gán quyền.");
        }

        if (!ModelState.IsValid)
        {
            throw new BadRequestException("Dữ liệu đăng tin không hợp lệ.");
        }

        var result = await _jobService.CreateAsync(request);
        if (!result.IsSuccess)
        {
            throw new BadRequestException(result.Error ?? "Không thể tạo công việc.");
        }

        return CreatedAtAction(nameof(GetById), new { id = result.Data!.Id }, result.Data);
    }

    /// <summary>
    /// Cập nhật tin tuyển dụng
    /// </summary>
    [HttpPut("{id:int}")]
    public async Task<ActionResult<JobResponseDto>> Update(int id, [FromBody] JobUpsertDto request)
    {
        if (User.IsInRole("Admin") || User.IsInRole("Moderator") || User.IsInRole("Accountant"))
        {
            throw new ForbiddenException("Quản trị viên không được phép sửa nội dung tin tuyển dụng, chỉ được kiểm duyệt (ẩn/gỡ) và gán quyền.");
        }

        if (!ModelState.IsValid)
        {
            throw new BadRequestException("Dữ liệu cập nhật không hợp lệ.");
        }

        var result = await _jobService.UpdateAsync(id, request);
        if (result.IsMissing)
        {
            throw new NotFoundException($"Không tìm thấy công việc với Id = {id}.");
        }
        if (!result.IsSuccess)
        {
            throw new BadRequestException(result.Error ?? "Không thể cập nhật công việc.");
        }

        return Ok(result.Data);
    }

    /// <summary>
    /// Xóa tin tuyển dụng
    /// </summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var result = await _jobService.DeleteAsync(id);
        if (result.IsMissing)
        {
            throw new NotFoundException($"Không tìm thấy công việc với Id = {id}.");
        }
        return NoContent();
    }

    /// <summary>
    /// Bật / Tắt trạng thái hoạt động của tin tuyển dụng
    /// </summary>
    [HttpPatch("{id:int}/toggle-active")]
    public async Task<IActionResult> ToggleActive(int id)
    {
        var job = await _db.Jobs.FindAsync(id);
        if (job is null)
        {
            throw new NotFoundException($"Không tìm thấy công việc với Id = {id}.");
        }

        job.IsActive = !job.IsActive;
        await _db.SaveChangesAsync();
        return Ok(new { id = job.Id, isActive = job.IsActive });
    }
}
