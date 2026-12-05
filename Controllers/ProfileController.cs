using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using JobApi.Data;
using JobApi.DTOs;
using JobApi.Exceptions;
using JobApi.Models;

namespace JobApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProfileController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IWebHostEnvironment _env;

    public ProfileController(AppDbContext db, IWebHostEnvironment env)
    {
        _db = db;
        _env = env;
    }

    /// <summary>
    /// Lấy thông tin hồ sơ của người dùng hiện tại đang đăng nhập
    /// </summary>
    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<CandidateProfileResponseDto>> GetMyProfile()
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdStr, out var userId))
        {
            throw new UnauthorizedException("Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
        }

        var user = await _db.Users
            .Include(u => u.CandidateProfile)
            .FirstOrDefaultAsync(u => u.Id == userId);

        if (user is null)
        {
            throw new NotFoundException("Không tìm thấy thông tin tài khoản người dùng.");
        }

        var candidate = await _db.Candidates
            .FirstOrDefaultAsync(c => c.Email == user.Email);

        var appliedCount = await _db.Applications
            .CountAsync(a => a.Candidate != null && a.Candidate.Email == user.Email);

        var profile = user.CandidateProfile;
        if (profile is null)
        {
            profile = new CandidateProfile
            {
                UserId = user.Id,
                FullName = candidate?.FullName ?? user.Username,
                Phone = candidate?.Phone ?? "",
                Address = "",
                Avatar = "",
                Introduction = "",
                ExperienceYears = 0
            };
            _db.CandidateProfiles.Add(profile);
            await _db.SaveChangesAsync();
        }

        return Ok(new CandidateProfileResponseDto
        {
            Id = profile.Id,
            UserId = user.Id,
            Username = user.Username,
            Email = user.Email,
            FullName = !string.IsNullOrWhiteSpace(profile.FullName) ? profile.FullName : user.Username,
            Phone = profile.Phone,
            Address = profile.Address,
            Avatar = profile.Avatar,
            Introduction = profile.Introduction,
            ExperienceYears = profile.ExperienceYears,
            ResumeUrl = candidate?.ResumeUrl ?? "",
            Role = user.Role,
            JobSearchStatus = profile.JobSearchStatus ?? "Đang tìm việc",
            Skills = profile.Skills ?? "C#, React, SQL Server",
            ExpectedSalary = profile.ExpectedSalary ?? "",
            Education = profile.Education ?? "",
            Projects = profile.Projects ?? "",
            Certificates = profile.Certificates ?? "",
            HiddenCompanyNames = profile.HiddenCompanyNames ?? "",
            AppliedJobsCount = appliedCount,
            CreatedAt = user.CreatedAt
        });
    }

    /// <summary>
    /// Cập nhật thông tin hồ sơ người dùng hiện tại
    /// </summary>
    [Authorize]
    [HttpPut("me")]
    public async Task<ActionResult<CandidateProfileResponseDto>> UpdateMyProfile([FromBody] CandidateProfileUpsertDto request)
    {
        if (!ModelState.IsValid)
        {
            throw new BadRequestException("Dữ liệu cập nhật hồ sơ không hợp lệ.");
        }

        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdStr, out var userId))
        {
            throw new UnauthorizedException("Phiên đăng nhập không hợp lệ.");
        }

        var user = await _db.Users
            .Include(u => u.CandidateProfile)
            .FirstOrDefaultAsync(u => u.Id == userId);

        if (user is null)
        {
            throw new NotFoundException("Không tìm thấy thông tin tài khoản.");
        }

        var profile = user.CandidateProfile;
        if (profile is null)
        {
            profile = new CandidateProfile
            {
                UserId = user.Id
            };
            _db.CandidateProfiles.Add(profile);
        }

        profile.FullName = request.FullName.Trim();
        profile.Phone = request.Phone?.Trim() ?? "";
        profile.Address = request.Address?.Trim() ?? "";
        if (!string.IsNullOrWhiteSpace(request.Avatar))
        {
            profile.Avatar = request.Avatar.Trim();
        }
        profile.Introduction = request.Introduction?.Trim() ?? "";
        profile.ExperienceYears = request.ExperienceYears;
        if (!string.IsNullOrWhiteSpace(request.JobSearchStatus))
        {
            profile.JobSearchStatus = request.JobSearchStatus.Trim();
        }
        if (!string.IsNullOrWhiteSpace(request.Skills))
        {
            profile.Skills = request.Skills.Trim();
        }
        if (request.ExpectedSalary != null) profile.ExpectedSalary = request.ExpectedSalary.Trim();
        if (request.Education != null) profile.Education = request.Education.Trim();
        if (request.Projects != null) profile.Projects = request.Projects.Trim();
        if (request.Certificates != null) profile.Certificates = request.Certificates.Trim();
        if (request.HiddenCompanyNames != null) profile.HiddenCompanyNames = request.HiddenCompanyNames.Trim();

        // Đồng bộ sang bảng Candidate dùng cho việc nộp đơn ứng tuyển
        var candidate = await _db.Candidates.FirstOrDefaultAsync(c => c.Email == user.Email);
        if (candidate is null)
        {
            candidate = new Candidate
            {
                FullName = profile.FullName,
                Email = user.Email,
                Phone = profile.Phone,
                ResumeUrl = request.ResumeUrl ?? ""
            };
            _db.Candidates.Add(candidate);
        }
        else
        {
            candidate.FullName = profile.FullName;
            candidate.Phone = profile.Phone;
            if (!string.IsNullOrWhiteSpace(request.ResumeUrl))
            {
                candidate.ResumeUrl = request.ResumeUrl.Trim();
            }
        }

        await _db.SaveChangesAsync();

        var appliedCount = await _db.Applications
            .CountAsync(a => a.Candidate != null && a.Candidate.Email == user.Email);

        return Ok(new CandidateProfileResponseDto
        {
            Id = profile.Id,
            UserId = user.Id,
            Username = user.Username,
            Email = user.Email,
            FullName = profile.FullName,
            Phone = profile.Phone,
            Address = profile.Address,
            Avatar = profile.Avatar,
            Introduction = profile.Introduction,
            ExperienceYears = profile.ExperienceYears,
            ResumeUrl = candidate.ResumeUrl,
            Role = user.Role,
            JobSearchStatus = profile.JobSearchStatus ?? "Đang tìm việc",
            Skills = profile.Skills ?? "C#, React, SQL Server",
            ExpectedSalary = profile.ExpectedSalary ?? "",
            Education = profile.Education ?? "",
            Projects = profile.Projects ?? "",
            Certificates = profile.Certificates ?? "",
            HiddenCompanyNames = profile.HiddenCompanyNames ?? "",
            AppliedJobsCount = appliedCount,
            CreatedAt = user.CreatedAt
        });
    }

    /// <summary>
    /// Upload ảnh đại diện cá nhân
    /// </summary>
    [Authorize]
    [HttpPost("avatar")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> UploadAvatar([FromForm] IFormFile file)
    {
        if (file is null || file.Length == 0)
        {
            throw new BadRequestException("Vui lòng chọn tập tin hình ảnh đại diện.");
        }

        var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".webp" };
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!allowedExtensions.Contains(ext))
        {
            throw new BadRequestException("Định dạng ảnh không hỗ trợ. Cho phép: .jpg, .jpeg, .png, .webp");
        }

        if (file.Length > 5 * 1024 * 1024)
        {
            throw new BadRequestException("Dung lượng ảnh tối đa là 5MB.");
        }

        var uploadsFolder = Path.Combine(_env.WebRootPath, "uploads", "avatars");
        if (!Directory.Exists(uploadsFolder))
        {
            Directory.CreateDirectory(uploadsFolder);
        }

        var fileName = $"{Guid.NewGuid():N}{ext}";
        var filePath = Path.Combine(uploadsFolder, fileName);

        await using (var stream = new FileStream(filePath, FileMode.Create))
        {
            await file.CopyToAsync(stream);
        }

        var avatarUrl = $"/uploads/avatars/{fileName}";

        // Tự động lưu vào profile hiện tại
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (int.TryParse(userIdStr, out var userId))
        {
            var profile = await _db.CandidateProfiles.FirstOrDefaultAsync(cp => cp.UserId == userId);
            if (profile is not null)
            {
                profile.Avatar = avatarUrl;
                await _db.SaveChangesAsync();
            }
        }

        return Ok(new { avatarUrl });
    }

    /// <summary>
    /// Lấy hồ sơ công khai của một ứng viên theo UserId
    /// </summary>
    [HttpGet("{userId:int}")]
    public async Task<ActionResult<CandidateProfileResponseDto>> GetProfileByUserId(int userId)
    {
        var user = await _db.Users
            .Include(u => u.CandidateProfile)
            .FirstOrDefaultAsync(u => u.Id == userId);

        if (user is null)
        {
            throw new NotFoundException($"Không tìm thấy hồ sơ người dùng với Id = {userId}.");
        }

        var candidate = await _db.Candidates.FirstOrDefaultAsync(c => c.Email == user.Email);
        var appliedCount = await _db.Applications.CountAsync(a => a.Candidate != null && a.Candidate.Email == user.Email);
        var profile = user.CandidateProfile;

        return Ok(new CandidateProfileResponseDto
        {
            Id = profile?.Id ?? 0,
            UserId = user.Id,
            Username = user.Username,
            Email = user.Email,
            FullName = profile != null && !string.IsNullOrWhiteSpace(profile.FullName) ? profile.FullName : user.Username,
            Phone = profile?.Phone ?? candidate?.Phone ?? "",
            Address = profile?.Address ?? "",
            Avatar = profile?.Avatar ?? "",
            Introduction = profile?.Introduction ?? "",
            ExperienceYears = profile?.ExperienceYears ?? 0,
            ResumeUrl = candidate?.ResumeUrl ?? "",
            Role = user.Role,
            JobSearchStatus = profile?.JobSearchStatus ?? "Đang tìm việc",
            Skills = profile?.Skills ?? "C#, React, SQL Server",
            AppliedJobsCount = appliedCount,
            CreatedAt = user.CreatedAt
        });
    }

    /// <summary>
    /// Tìm kiếm hồ sơ ứng viên trong kho dữ liệu (Dành cho Nhà tuyển dụng)
    /// </summary>
    [HttpGet("search")]
    public async Task<ActionResult<List<CandidateProfileResponseDto>>> SearchCandidates(
        [FromQuery] string? keyword,
        [FromQuery] string? skill,
        [FromQuery] string? status,
        [FromQuery] string? recruiterCompany)
    {
        var query = _db.CandidateProfiles
            .Include(cp => cp.User)
            .AsNoTracking()
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(recruiterCompany))
        {
            var comp = recruiterCompany.Trim().ToLower();
            query = query.Where(cp => cp.HiddenCompanyNames == null || !cp.HiddenCompanyNames.ToLower().Contains(comp));
        }

        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var kw = keyword.Trim().ToLower();
            query = query.Where(cp =>
                cp.FullName.ToLower().Contains(kw) ||
                cp.Introduction.ToLower().Contains(kw) ||
                cp.Address.ToLower().Contains(kw) ||
                (cp.Skills != null && cp.Skills.ToLower().Contains(kw)));
        }

        if (!string.IsNullOrWhiteSpace(skill))
        {
            var sk = skill.Trim().ToLower();
            query = query.Where(cp => cp.Skills != null && cp.Skills.ToLower().Contains(sk));
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            var st = status.Trim().ToLower();
            query = query.Where(cp => cp.JobSearchStatus != null && cp.JobSearchStatus.ToLower().Contains(st));
        }

        var list = await query
            .OrderByDescending(cp => cp.Id)
            .Take(50)
            .Select(cp => new CandidateProfileResponseDto
            {
                Id = cp.Id,
                UserId = cp.UserId,
                Username = cp.User != null ? cp.User.Username : "candidate",
                Email = cp.User != null ? cp.User.Email : "",
                FullName = cp.FullName,
                Phone = cp.Phone,
                Address = cp.Address,
                Avatar = cp.Avatar,
                Introduction = cp.Introduction,
                ExperienceYears = cp.ExperienceYears,
                JobSearchStatus = cp.JobSearchStatus ?? "Đang tìm việc",
                Skills = cp.Skills ?? "C#, React",
                Role = cp.User != null ? cp.User.Role : "Candidate",
                CreatedAt = cp.User != null ? cp.User.CreatedAt : DateTime.UtcNow
            })
            .ToListAsync();

        return Ok(list);
    }

    /// <summary>
    /// Gợi ý việc làm phù hợp cho ứng viên với AI / Matching Score %
    /// </summary>
    [Authorize]
    [HttpGet("recommended-jobs")]
    public async Task<IActionResult> GetRecommendedJobs()
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdStr, out var userId))
        {
            throw new UnauthorizedException("Phiên đăng nhập không hợp lệ.");
        }

        var profile = await _db.CandidateProfiles
            .AsNoTracking()
            .FirstOrDefaultAsync(cp => cp.UserId == userId);

        var candidateSkills = (profile?.Skills ?? "C#, React, SQL Server")
            .Split(new[] { ',', ';', '|' }, StringSplitOptions.RemoveEmptyEntries)
            .Select(s => s.Trim().ToLower())
            .ToList();

        var jobs = await _db.Jobs
            .AsNoTracking()
            .Include(j => j.Company)
            .Include(j => j.JobSkills).ThenInclude(js => js.Skill)
            .Where(j => j.IsActive)
            .ToListAsync();

        var scoredJobs = jobs.Select(job =>
        {
            int matchedSkills = 0;
            var jobSkills = job.JobSkills?.Select(js => js.Skill?.Name.ToLower() ?? "").ToList() ?? new List<string>();

            foreach (var cSkill in candidateSkills)
            {
                if (jobSkills.Any(js => js.Contains(cSkill) || cSkill.Contains(js)) ||
                    job.Title.ToLower().Contains(cSkill) ||
                    job.Description.ToLower().Contains(cSkill) ||
                    job.Requirements.ToLower().Contains(cSkill))
                {
                    matchedSkills++;
                }
            }

            int score = 45;
            if (candidateSkills.Count > 0)
            {
                score = Math.Min(98, 45 + (int)((double)matchedSkills / candidateSkills.Count * 53));
            }

            return new
            {
                job.Id,
                job.Title,
                job.CompanyName,
                CompanyLogoUrl = job.Company?.LogoUrl ?? "",
                job.Location,
                job.JobType,
                job.Salary,
                job.SalaryMin,
                job.SalaryMax,
                job.ExperienceLevel,
                Skills = job.JobSkills?.Select(js => js.Skill?.Name ?? "").Where(s => !string.IsNullOrEmpty(s)).ToList() ?? new List<string>(),
                MatchingScore = score,
                job.CreatedAt
            };
        })
        .OrderByDescending(j => j.MatchingScore)
        .ThenByDescending(j => j.Id)
        .Take(12)
        .ToList();

        return Ok(scoredJobs);
    }

    // =========================================================================
    // QUẢN LÝ NHIỀU PHIÊN BẢN CV (Multi-CV Management)
    // =========================================================================
    [Authorize]
    [HttpGet("cvs")]
    public async Task<IActionResult> GetMyCvs()
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdStr, out var userId))
        {
            throw new UnauthorizedException("Phiên đăng nhập không hợp lệ.");
        }

        var cvs = await _db.CandidateCvs.AsNoTracking()
            .Where(c => c.UserId == userId)
            .OrderByDescending(c => c.IsDefault)
            .ThenByDescending(c => c.CreatedAt)
            .ToListAsync();

        return Ok(cvs);
    }

    [Authorize]
    [HttpPost("cvs")]
    public async Task<IActionResult> AddMyCv([FromBody] CandidateCvCreateDto request)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdStr, out var userId))
        {
            throw new UnauthorizedException("Phiên đăng nhập không hợp lệ.");
        }

        if (string.IsNullOrWhiteSpace(request.Title) || string.IsNullOrWhiteSpace(request.FileUrl))
        {
            throw new BadRequestException("Tiêu đề CV và đường dẫn tệp không được để trống.");
        }

        var existingCount = await _db.CandidateCvs.CountAsync(c => c.UserId == userId);
        var shouldDefault = request.IsDefault || existingCount == 0;

        if (shouldDefault)
        {
            var prevDefaults = await _db.CandidateCvs.Where(c => c.UserId == userId && c.IsDefault).ToListAsync();
            foreach (var item in prevDefaults) item.IsDefault = false;
        }

        var cv = new CandidateCv
        {
            UserId = userId,
            Title = request.Title.Trim(),
            FileUrl = request.FileUrl.Trim(),
            IsDefault = shouldDefault,
            CreatedAt = DateTime.UtcNow
        };
        _db.CandidateCvs.Add(cv);

        if (shouldDefault)
        {
            var user = await _db.Users.FindAsync(userId);
            if (user is not null)
            {
                var cand = await _db.Candidates.FirstOrDefaultAsync(c => c.Email == user.Email);
                if (cand is not null) cand.ResumeUrl = cv.FileUrl;
            }
        }

        await _db.SaveChangesAsync();
        return Ok(cv);
    }

    [Authorize]
    [HttpPut("cvs/{id:int}/default")]
    public async Task<IActionResult> SetDefaultCv(int id)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdStr, out var userId))
        {
            throw new UnauthorizedException("Phiên đăng nhập không hợp lệ.");
        }

        var cv = await _db.CandidateCvs.FirstOrDefaultAsync(c => c.Id == id && c.UserId == userId);
        if (cv is null) throw new NotFoundException("Không tìm thấy phiên bản CV.");

        var all = await _db.CandidateCvs.Where(c => c.UserId == userId).ToListAsync();
        foreach (var item in all) item.IsDefault = (item.Id == id);

        var user = await _db.Users.FindAsync(userId);
        if (user is not null)
        {
            var cand = await _db.Candidates.FirstOrDefaultAsync(c => c.Email == user.Email);
            if (cand is not null) cand.ResumeUrl = cv.FileUrl;
        }

        await _db.SaveChangesAsync();
        return Ok(cv);
    }

    [Authorize]
    [HttpDelete("cvs/{id:int}")]
    public async Task<IActionResult> DeleteCv(int id)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdStr, out var userId))
        {
            throw new UnauthorizedException("Phiên đăng nhập không hợp lệ.");
        }

        var cv = await _db.CandidateCvs.FirstOrDefaultAsync(c => c.Id == id && c.UserId == userId);
        if (cv is null) throw new NotFoundException("Không tìm thấy phiên bản CV.");

        _db.CandidateCvs.Remove(cv);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}

public class CandidateCvCreateDto
{
    public string Title { get; set; } = string.Empty;
    public string FileUrl { get; set; } = string.Empty;
    public bool IsDefault { get; set; } = false;
}
