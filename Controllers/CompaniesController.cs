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
public class CompaniesController : ControllerBase
{
    private readonly AppDbContext db;

    public CompaniesController(AppDbContext db) => this.db = db;

    /// <summary>
    /// Helper tìm kiếm công ty tương ứng cho tài khoản Nhà tuyển dụng dựa trên email và username
    /// </summary>
    public static async Task<Company?> FindCompanyForUserAsync(AppDbContext db, string? email, string? username)
    {
        if (string.IsNullOrEmpty(email) && string.IsNullOrEmpty(username)) return null;

        var normUser = (username ?? "").Trim().ToLowerInvariant();
        var normEmail = (email ?? "").Trim().ToLowerInvariant();

        // 0. Khớp chính xác theo Tên công ty (khi Username chính là tên công ty tuyển dụng)
        if (!string.IsNullOrEmpty(username))
        {
            var exactComp = await db.Companies.Include(c => c.Jobs)
                .FirstOrDefaultAsync(c => c.Name == username.Trim() || c.Name.ToLower() == normUser);
            if (exactComp != null) return exactComp;
        }

        // 1. Khớp chính xác theo Email công ty
        if (!string.IsNullOrEmpty(email))
        {
            var comp = await db.Companies.Include(c => c.Jobs)
                .FirstOrDefaultAsync(c => c.Email == email.Trim() || c.Email.ToLower() == normEmail);
            if (comp != null) return comp;
        }

        // 2. Khớp theo định danh các nhà tuyển dụng phổ biến
        if (normUser.Contains("fpt software") || normEmail.Contains("fptsoftware"))
        {
            var comp = await db.Companies.Include(c => c.Jobs).FirstOrDefaultAsync(c => c.Name == "FPT Software" || c.Name.Contains("FPT Software"));
            if (comp != null) return comp;
        }
        if (normUser.Contains("vng corp") || normUser == "vng corporation" || normEmail.Contains("vng.com.vn"))
        {
            var comp = await db.Companies.Include(c => c.Jobs).FirstOrDefaultAsync(c => c.Name == "VNG Corporation" || c.Name == "VNG");
            if (comp != null) return comp;
        }
        if (normUser.Contains("viettel") || normEmail.Contains("viettel"))
        {
            var comp = await db.Companies.Include(c => c.Jobs).FirstOrDefaultAsync(c => c.Name == "Viettel Digital" || c.Name.Contains("Viettel"));
            if (comp != null) return comp;
        }
        if (normUser.Contains("vnpt") || normEmail.Contains("vnpt"))
        {
            var comp = await db.Companies.Include(c => c.Jobs).FirstOrDefaultAsync(c => c.Name == "VNPT Technology" || c.Name.Contains("VNPT"));
            if (comp != null) return comp;
        }
        if (normUser.Contains("cmc") || normEmail.Contains("cmc"))
        {
            var comp = await db.Companies.Include(c => c.Jobs).FirstOrDefaultAsync(c => c.Name == "CMC Global" || c.Name.Contains("CMC"));
            if (comp != null) return comp;
        }
        if (normUser.Contains("axon") || normEmail.Contains("axon"))
        {
            var comp = await db.Companies.Include(c => c.Jobs).FirstOrDefaultAsync(c => c.Name == "Axon Active Vietnam" || c.Name.Contains("Axon Active"));
            if (comp != null) return comp;
        }
        if (normUser.Contains("rikkei") || normEmail.Contains("rikkei"))
        {
            var comp = await db.Companies.Include(c => c.Jobs).FirstOrDefaultAsync(c => c.Name.Contains("Rikkei"));
            if (comp != null) return comp;
        }

        // FPT Tech, VNG Talent, VinAI, ABC, XYZ
        if (normUser.Contains("fpt"))
        {
            var comp = await db.Companies.Include(c => c.Jobs).FirstOrDefaultAsync(c => c.Name.Contains("FPT"));
            if (comp != null) return comp;
        }
        if (normUser.Contains("vng"))
        {
            var comp = await db.Companies.Include(c => c.Jobs).FirstOrDefaultAsync(c => c.Name.Contains("VNG"));
            if (comp != null) return comp;
        }
        if (normUser.Contains("vinai") || normEmail.Contains("vinai"))
        {
            var comp = await db.Companies.Include(c => c.Jobs).FirstOrDefaultAsync(c => c.Name.Contains("VinAI"));
            if (comp != null) return comp;
        }
        if (normUser.Contains("abc") || normEmail.Contains("abc"))
        {
            var comp = await db.Companies.Include(c => c.Jobs).FirstOrDefaultAsync(c => c.Name.Contains("ABC"));
            if (comp != null) return comp;
        }
        if (normUser.Contains("xyz") || normEmail.Contains("xyz"))
        {
            var comp = await db.Companies.Include(c => c.Jobs).FirstOrDefaultAsync(c => c.Name.Contains("XYZ"));
            if (comp != null) return comp;
        }

        // 3. Khớp tên công ty chứa username hoặc ngược lại
        if (!string.IsNullOrEmpty(username))
        {
            var comp = await db.Companies.Include(c => c.Jobs).FirstOrDefaultAsync(c => c.Name.Contains(username) || username.Contains(c.Name));
            if (comp != null) return comp;
        }

        return null;
    }

    /// <summary>
    /// Lấy thông tin công ty riêng của Nhà tuyển dụng đang đăng nhập
    /// </summary>
    [HttpGet("my")]
    public async Task<ActionResult<CompanyResponseDto>> GetMyCompany()
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        User? user = null;
        if (int.TryParse(userIdStr, out var uid))
        {
            user = await db.Users.FindAsync(uid);
        }

        var email = user?.Email ?? User.FindFirstValue(ClaimTypes.Email);
        var username = user?.Username ?? User.Identity?.Name;

        var company = await FindCompanyForUserAsync(db, email, username);

        if (company is null)
        {
            return NoContent();
        }

        return Ok(new CompanyResponseDto
        {
            Id = company.Id,
            Name = company.Name,
            Description = company.Description,
            Website = company.Website,
            Location = company.Location,
            Address = company.Address,
            Email = company.Email,
            Phone = company.Phone,
            LogoUrl = company.LogoUrl
        });
    }

    /// <summary>
    /// Tạo hoặc cập nhật thông tin công ty riêng của Nhà tuyển dụng
    /// </summary>
    [HttpPost("my")]
    public async Task<ActionResult<CompanyResponseDto>> SaveMyCompany([FromBody] CompanyUpsertDto request)
    {
        if (!ModelState.IsValid)
        {
            throw new BadRequestException("Dữ liệu công ty không hợp lệ.");
        }

        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        User? user = null;
        if (int.TryParse(userIdStr, out var uid))
        {
            user = await db.Users.FindAsync(uid);
        }

        var email = user?.Email ?? User.FindFirstValue(ClaimTypes.Email) ?? request.Email.Trim();

        Company? company = null;
        if (!string.IsNullOrEmpty(email))
        {
            company = await db.Companies.FirstOrDefaultAsync(c => c.Email == email);
        }
        if (company == null)
        {
            company = await db.Companies.FirstOrDefaultAsync(c => c.Name == request.Name.Trim());
        }

        if (company is null)
        {
            company = new Company
            {
                Name = request.Name.Trim(),
                Description = request.Description.Trim(),
                Website = request.Website.Trim(),
                Location = request.Location.Trim(),
                Address = request.Address.Trim(),
                Email = email,
                Phone = request.Phone.Trim(),
                LogoUrl = request.LogoUrl?.Trim() ?? string.Empty
            };
            db.Companies.Add(company);
        }
        else
        {
            company.Name = request.Name.Trim();
            company.Description = request.Description.Trim();
            company.Website = request.Website.Trim();
            company.Location = request.Location.Trim();
            company.Address = request.Address.Trim();
            company.Email = email;
            company.Phone = request.Phone.Trim();
            if (!string.IsNullOrEmpty(request.LogoUrl))
            {
                company.LogoUrl = request.LogoUrl.Trim();
            }
        }

        await db.SaveChangesAsync();

        return Ok(new CompanyResponseDto
        {
            Id = company.Id,
            Name = company.Name,
            Description = company.Description,
            Website = company.Website,
            Location = company.Location,
            Address = company.Address,
            Email = company.Email,
            Phone = company.Phone,
            LogoUrl = company.LogoUrl
        });
    }

    /// <summary>
    /// Lấy danh sách tất cả các công ty hàng đầu
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<List<CompanyResponseDto>>> GetAll()
    {
        var companies = await db.Companies.AsNoTracking()
            .Include(item => item.Jobs)
            .Select(company => new CompanyResponseDto
            {
                Id = company.Id,
                Name = company.Name,
                Description = company.Description,
                Website = company.Website,
                Location = company.Location,
                Address = company.Address,
                Email = company.Email,
                Phone = company.Phone,
                LogoUrl = company.LogoUrl,
                IsVerified = company.IsVerified,
                BusinessLicenseUrl = company.BusinessLicenseUrl,
                Jobs = company.Jobs.Select(job => new JobResponseDto
                {
                    Id = job.Id,
                    Title = job.Title,
                    Description = job.Description,
                    Salary = job.Salary,
                    SalaryMin = job.SalaryMin,
                    SalaryMax = job.SalaryMax,
                    CompanyName = job.CompanyName,
                    CompanyLogoUrl = company.LogoUrl,
                    Location = job.Location,
                    JobType = job.JobType,
                    ExperienceLevel = job.ExperienceLevel,
                    CompanyId = job.CompanyId,
                    Deadline = job.Deadline,
                    IsActive = job.IsActive
                }).ToList()
            })
            .ToListAsync();

        return Ok(companies);
    }

    /// <summary>
    /// Lấy chi tiết công ty và các công việc đang tuyển
    /// </summary>
    [HttpGet("{id:int}")]
    public async Task<ActionResult<CompanyResponseDto>> GetById(int id)
    {
        var company = await db.Companies.AsNoTracking()
            .Include(item => item.Jobs)
                .ThenInclude(job => job.Category)
            .Include(item => item.Jobs)
                .ThenInclude(job => job.JobSkills)
                .ThenInclude(js => js.Skill)
            .FirstOrDefaultAsync(item => item.Id == id);

        if (company is null)
        {
            throw new NotFoundException($"Không tìm thấy công ty với Id = {id}.");
        }

        return Ok(new CompanyResponseDto
        {
            Id = company.Id,
            Name = company.Name,
            Description = company.Description,
            Website = company.Website,
            Location = company.Location,
            Address = company.Address,
            Email = company.Email,
            Phone = company.Phone,
            LogoUrl = company.LogoUrl,
            IsVerified = company.IsVerified,
            BusinessLicenseUrl = company.BusinessLicenseUrl,
            Jobs = company.Jobs.Select(job => new JobResponseDto
            {
                Id = job.Id,
                Title = job.Title,
                Description = job.Description,
                Salary = job.Salary,
                SalaryMin = job.SalaryMin,
                SalaryMax = job.SalaryMax,
                CompanyName = !string.IsNullOrWhiteSpace(job.CompanyName) ? job.CompanyName : company.Name,
                CompanyLogoUrl = company.LogoUrl,
                Location = job.Location,
                JobType = job.JobType,
                ExperienceLevel = job.ExperienceLevel,
                CompanyId = job.CompanyId,
                CategoryName = job.Category?.Name,
                Skills = job.JobSkills.Where(js => js.Skill != null).Select(js => js.Skill!.Name).ToList(),
                Deadline = job.Deadline,
                IsActive = job.IsActive,
                CreatedAt = job.CreatedAt
            }).ToList()
        });
    }

    /// <summary>
    /// Lấy danh sách việc làm của một công ty
    /// </summary>
    [HttpGet("{id:int}/jobs")]
    public Task<ActionResult<CompanyResponseDto>> GetCompanyJobs(int id) => GetById(id);

    /// <summary>
    /// Thêm công ty mới
    /// </summary>
    [HttpPost]
    public async Task<ActionResult<CompanyResponseDto>> Create([FromBody] CompanyUpsertDto request)
    {
        if (!ModelState.IsValid)
        {
            throw new BadRequestException("Dữ liệu công ty không hợp lệ.");
        }

        var company = new Company
        {
            Name = request.Name.Trim(),
            Description = request.Description.Trim(),
            Website = request.Website.Trim(),
            Location = request.Location.Trim(),
            Address = request.Address.Trim(),
            Email = request.Email.Trim(),
            Phone = request.Phone.Trim()
        };

        db.Companies.Add(company);
        await db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetById), new { id = company.Id }, new CompanyResponseDto
        {
            Id = company.Id,
            Name = company.Name,
            Description = company.Description,
            Website = company.Website,
            Location = company.Location,
            Address = company.Address,
            Email = company.Email,
            Phone = company.Phone,
            LogoUrl = company.LogoUrl
        });
    }

    /// <summary>
    /// Cập nhật thông tin công ty
    /// </summary>
    [HttpPut("{id:int}")]
    public async Task<ActionResult<CompanyResponseDto>> Update(int id, [FromBody] CompanyUpsertDto request)
    {
        var company = await db.Companies.FindAsync(id);
        if (company is null)
        {
            throw new NotFoundException($"Không tìm thấy công ty với Id = {id}.");
        }

        company.Name = request.Name.Trim();
        company.Description = request.Description.Trim();
        company.Website = request.Website.Trim();
        company.Location = request.Location.Trim();
        company.Address = request.Address.Trim();
        company.Email = request.Email.Trim();
        company.Phone = request.Phone.Trim();

        await db.SaveChangesAsync();
        return Ok(new CompanyResponseDto
        {
            Id = company.Id,
            Name = company.Name,
            Description = company.Description,
            Website = company.Website,
            Location = company.Location,
            Address = company.Address,
            Email = company.Email,
            Phone = company.Phone,
            LogoUrl = company.LogoUrl
        });
    }

    /// <summary>
    /// Xóa công ty khỏi hệ thống
    /// </summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var company = await db.Companies.FindAsync(id);
        if (company is null)
        {
            throw new NotFoundException($"Không tìm thấy công ty với Id = {id}.");
        }

        db.Companies.Remove(company);
        await db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>
    /// Duyệt / Xác thực doanh nghiệp (Dành cho Quản trị viên)
    /// </summary>
    [HttpPut("{id:int}/verify")]
    public async Task<IActionResult> ToggleVerify(int id, [FromBody] VerifyCompanyDto? req)
    {
        var company = await db.Companies.FindAsync(id);
        if (company is null)
        {
            throw new NotFoundException($"Không tìm thấy công ty với Id = {id}.");
        }

        company.IsVerified = req != null ? req.IsVerified : !company.IsVerified;
        await db.SaveChangesAsync();

        return Ok(new { message = $"Đã cập nhật trạng thái xác thực của {company.Name}.", isVerified = company.IsVerified });
    }
}
