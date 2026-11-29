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
        var totalCompanies = await _db.Companies.CountAsync();
        var totalUsers = await _db.Users.CountAsync();
        var candidateCount = await _db.Users.CountAsync(u => u.Role == "Candidate");
        var recruiterCount = await _db.Users.CountAsync(u => u.Role == "Recruiter");
        var adminCount = await _db.Users.CountAsync(u => u.Role == "Admin");
        var totalApplications = await _db.Applications.CountAsync();

        var statusSubmitted = await _db.Applications.CountAsync(a => a.Status == ApplicationStatus.Submitted || a.Status == ApplicationStatus.Pending);
        var statusReviewed = await _db.Applications.CountAsync(a => a.Status == ApplicationStatus.Reviewed);
        var statusInterview = await _db.Applications.CountAsync(a => a.Status == ApplicationStatus.Interview);
        var statusOffered = await _db.Applications.CountAsync(a => a.Status == ApplicationStatus.Offered);
        var statusRejected = await _db.Applications.CountAsync(a => a.Status == ApplicationStatus.Rejected);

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

        return Ok(new
        {
            totalJobs,
            activeJobs,
            totalCompanies,
            totalUsers,
            candidateCount,
            recruiterCount,
            adminCount,
            totalApplications,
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
}
