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
public class ApplicationsController : ControllerBase
{
    private readonly AppDbContext _db;

    public ApplicationsController(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Lấy toàn bộ đơn ứng tuyển trong hệ thống (Dành cho Quản trị viên)
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<List<ApplicationResponseDto>>> GetAll()
    {
        var list = await _db.Applications.AsNoTracking()
            .Include(a => a.Job)
            .Include(a => a.Candidate)
            .OrderByDescending(a => a.AppliedAt)
            .Select(a => new ApplicationResponseDto
            {
                Id = a.Id,
                JobId = a.JobId,
                JobTitle = a.Job != null ? a.Job.Title : "Công việc",
                CandidateId = a.CandidateId,
                CandidateName = a.Candidate != null ? a.Candidate.FullName : "Ứng viên",
                CandidateEmail = a.Candidate != null ? a.Candidate.Email : null,
                CandidatePhone = a.Candidate != null ? a.Candidate.Phone : null,
                CoverLetter = a.CoverLetter,
                ResumeUrl = a.ResumeUrl,
                Status = a.Status,
                Notes = a.Notes,
                InterviewDate = a.InterviewDate,
                InterviewLocation = a.InterviewLocation,
                InterviewStatus = a.InterviewStatus,
                CandidateResponseNote = a.CandidateResponseNote,
                AppliedAt = a.AppliedAt
            })
            .ToListAsync();

        return Ok(list);
    }

    /// <summary>
    /// Nộp đơn ứng tuyển cho một công việc (Quick Apply)
    /// </summary>
    [HttpPost]
    public async Task<ActionResult<ApplicationResponseDto>> Apply([FromBody] ApplicationCreateDto request)
    {
        if (!ModelState.IsValid)
        {
            throw new BadRequestException("Dữ liệu ứng tuyển không hợp lệ.");
        }

        var job = await _db.Jobs.FindAsync(request.JobId);
        if (job is null)
        {
            throw new NotFoundException($"Không tìm thấy công việc với Id = {request.JobId}.");
        }

        // Nếu người dùng đã đăng nhập thì lấy Candidate liên kết, hoặc tạo nếu chưa có
        int candidateId = request.CandidateId;
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (int.TryParse(userIdStr, out var userId))
        {
            var user = await _db.Users.FindAsync(userId);
            if (user is not null)
            {
                var candidate = await _db.Candidates.FirstOrDefaultAsync(c => c.Email == user.Email);
                if (candidate is null)
                {
                    candidate = new Candidate
                    {
                        FullName = !string.IsNullOrWhiteSpace(request.FullName) ? request.FullName.Trim() : user.Username,
                        Email = user.Email,
                        Phone = request.Phone ?? "",
                        ResumeUrl = request.ResumeUrl ?? ""
                    };
                    _db.Candidates.Add(candidate);
                    await _db.SaveChangesAsync();
                }
                else
                {
                    if (!string.IsNullOrWhiteSpace(request.FullName)) candidate.FullName = request.FullName.Trim();
                    if (!string.IsNullOrWhiteSpace(request.ResumeUrl)) candidate.ResumeUrl = request.ResumeUrl;
                    if (!string.IsNullOrWhiteSpace(request.Phone)) candidate.Phone = request.Phone;
                    await _db.SaveChangesAsync();
                }
                candidateId = candidate.Id;
            }
        }
        else
        {
            var email = !string.IsNullOrWhiteSpace(request.Email) ? request.Email.Trim() : "ungvien@careervibe.vn";
            var fullName = !string.IsNullOrWhiteSpace(request.FullName) ? request.FullName.Trim() : "Ứng viên Tự do";
            var candidate = await _db.Candidates.FirstOrDefaultAsync(c => c.Email == email);
            if (candidate is null)
            {
                candidate = new Candidate
                {
                    FullName = fullName,
                    Email = email,
                    Phone = request.Phone ?? "",
                    ResumeUrl = request.ResumeUrl ?? ""
                };
                _db.Candidates.Add(candidate);
                await _db.SaveChangesAsync();
            }
            else
            {
                candidate.FullName = fullName;
                if (!string.IsNullOrWhiteSpace(request.ResumeUrl)) candidate.ResumeUrl = request.ResumeUrl;
                if (!string.IsNullOrWhiteSpace(request.Phone)) candidate.Phone = request.Phone;
                await _db.SaveChangesAsync();
            }
            candidateId = candidate.Id;
        }

        var application = new Application
        {
            JobId = request.JobId,
            CandidateId = candidateId,
            CoverLetter = request.CoverLetter,
            ResumeUrl = request.ResumeUrl,
            Status = ApplicationStatus.Submitted,
            AppliedAt = DateTime.UtcNow
        };

        _db.Applications.Add(application);
        await _db.SaveChangesAsync();

        var candidateEntity = await _db.Candidates.FindAsync(candidateId);

        return Ok(new ApplicationResponseDto
        {
            Id = application.Id,
            JobId = application.JobId,
            JobTitle = job.Title,
            CandidateId = application.CandidateId,
            CandidateName = candidateEntity?.FullName ?? "Ứng viên",
            CandidateEmail = candidateEntity?.Email,
            CandidatePhone = candidateEntity?.Phone,
            CoverLetter = application.CoverLetter,
            ResumeUrl = application.ResumeUrl,
            Status = application.Status,
            AppliedAt = application.AppliedAt
        });
    }

    /// <summary>
    /// Lấy danh sách việc làm mà ứng viên đã nộp
    /// </summary>
    [HttpGet("my")]
    public async Task<ActionResult<List<ApplicationResponseDto>>> GetMyApplications()
    {
        var query = _db.Applications.AsNoTracking()
            .Include(a => a.Job)
            .Include(a => a.Candidate)
            .AsQueryable();

        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (int.TryParse(userIdStr, out var userId))
        {
            var user = await _db.Users.FindAsync(userId);
            if (user is not null)
            {
                query = query.Where(a => a.Candidate != null && a.Candidate.Email == user.Email);
            }
        }

        var list = await query
            .OrderByDescending(a => a.AppliedAt)
            .Select(a => new ApplicationResponseDto
            {
                Id = a.Id,
                JobId = a.JobId,
                JobTitle = a.Job != null ? a.Job.Title : "Công việc",
                CandidateId = a.CandidateId,
                CandidateName = a.Candidate != null ? a.Candidate.FullName : "Ứng viên",
                CandidateEmail = a.Candidate != null ? a.Candidate.Email : null,
                CandidatePhone = a.Candidate != null ? a.Candidate.Phone : null,
                CoverLetter = a.CoverLetter,
                ResumeUrl = a.ResumeUrl,
                Status = a.Status,
                Notes = a.Notes,
                InterviewDate = a.InterviewDate,
                InterviewLocation = a.InterviewLocation,
                InterviewStatus = a.InterviewStatus,
                CandidateResponseNote = a.CandidateResponseNote,
                AppliedAt = a.AppliedAt
            })
            .ToListAsync();

        return Ok(list);
    }

    /// <summary>
    /// Lấy danh sách hồ sơ ứng tuyển nộp vào công ty của Nhà tuyển dụng hiện tại
    /// </summary>
    [HttpGet("recruiter")]
    public async Task<ActionResult<List<ApplicationResponseDto>>> GetRecruiterApplications()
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
            return Ok(new List<ApplicationResponseDto>());
        }

        var apps = await _db.Applications.AsNoTracking()
            .Include(a => a.Job)
            .Include(a => a.Candidate)
            .Where(a => a.Job != null && (a.Job.CompanyId == company.Id || a.Job.CompanyName == company.Name || a.Job.CompanyName.Contains(company.Name) || company.Name.Contains(a.Job.CompanyName)))
            .OrderByDescending(a => a.AppliedAt)
            .Select(a => new ApplicationResponseDto
            {
                Id = a.Id,
                JobId = a.JobId,
                JobTitle = a.Job != null ? a.Job.Title : "Công việc",
                CandidateId = a.CandidateId,
                CandidateName = a.Candidate != null ? a.Candidate.FullName : "Ứng viên",
                CandidateEmail = a.Candidate != null ? a.Candidate.Email : null,
                CandidatePhone = a.Candidate != null ? a.Candidate.Phone : null,
                CoverLetter = a.CoverLetter,
                ResumeUrl = a.ResumeUrl,
                Status = a.Status,
                Notes = a.Notes,
                InterviewDate = a.InterviewDate,
                InterviewLocation = a.InterviewLocation,
                InterviewStatus = a.InterviewStatus,
                CandidateResponseNote = a.CandidateResponseNote,
                AppliedAt = a.AppliedAt
            })
            .ToListAsync();

        return Ok(apps);
    }

    /// <summary>
    /// Lấy danh sách ứng viên nộp cho một công việc cụ thể (Dành cho Nhà tuyển dụng)
    /// </summary>
    [HttpGet("job/{jobId:int}")]
    public async Task<ActionResult<List<ApplicationResponseDto>>> GetApplicationsByJob(int jobId)
    {
        var list = await _db.Applications.AsNoTracking()
            .Include(a => a.Job)
            .Include(a => a.Candidate)
            .Where(a => a.JobId == jobId)
            .OrderByDescending(a => a.AppliedAt)
            .Select(a => new ApplicationResponseDto
            {
                Id = a.Id,
                JobId = a.JobId,
                JobTitle = a.Job != null ? a.Job.Title : "Công việc",
                CandidateId = a.CandidateId,
                CandidateName = a.Candidate != null ? a.Candidate.FullName : "Ứng viên",
                CandidateEmail = a.Candidate != null ? a.Candidate.Email : null,
                CandidatePhone = a.Candidate != null ? a.Candidate.Phone : null,
                CoverLetter = a.CoverLetter,
                ResumeUrl = a.ResumeUrl,
                Status = a.Status,
                Notes = a.Notes,
                InterviewDate = a.InterviewDate,
                InterviewLocation = a.InterviewLocation,
                InterviewStatus = a.InterviewStatus,
                CandidateResponseNote = a.CandidateResponseNote,
                AppliedAt = a.AppliedAt
            })
            .ToListAsync();

        return Ok(list);
    }

    /// <summary>
    /// Cập nhật trạng thái ứng tuyển (Dành cho Nhà tuyển dụng / Quản trị viên)
    /// </summary>
    [HttpPut("{id:int}/status")]
    public async Task<IActionResult> UpdateStatus(int id, [FromBody] ApplicationUpdateStatusDto request)
    {
        var application = await _db.Applications.FindAsync(id);
        if (application is null)
        {
            throw new NotFoundException($"Không tìm thấy đơn ứng tuyển với Id = {id}.");
        }

        application.Status = request.Status;
        if (request.Notes != null)
        {
            application.Notes = request.Notes.Trim();
        }
        if (request.InterviewDate != null)
        {
            application.InterviewDate = request.InterviewDate;
        }
        if (request.InterviewLocation != null)
        {
            application.InterviewLocation = request.InterviewLocation.Trim();
        }
        await _db.SaveChangesAsync();

        return Ok(new { 
            message = "Đã cập nhật trạng thái ứng tuyển thành công.", 
            status = application.Status.ToString(),
            notes = application.Notes,
            interviewDate = application.InterviewDate,
            interviewLocation = application.InterviewLocation
        });
    }

    /// <summary>
    /// Ứng viên rút đơn ứng tuyển trước khi vòng tuyển dụng kết thúc
    /// </summary>
    [Authorize]
    [HttpDelete("{id:int}/withdraw")]
    public async Task<IActionResult> WithdrawApplication(int id)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdStr, out var userId))
        {
            throw new UnauthorizedException("Phiên đăng nhập không hợp lệ.");
        }

        var user = await _db.Users.FindAsync(userId);
        var application = await _db.Applications
            .Include(a => a.Candidate)
            .FirstOrDefaultAsync(a => a.Id == id);

        if (application is null)
        {
            throw new NotFoundException($"Không tìm thấy đơn ứng tuyển với Id = {id}.");
        }

        if (user is not null && application.Candidate != null &&
            !string.Equals(application.Candidate.Email, user.Email, StringComparison.OrdinalIgnoreCase))
        {
            throw new ForbiddenException("Bạn không có quyền rút đơn ứng tuyển của người khác.");
        }

        if (application.Status == ApplicationStatus.Offered || application.Status == ApplicationStatus.Rejected)
        {
            throw new BadRequestException("Không thể rút đơn khi vòng tuyển dụng đã kết thúc.");
        }

        _db.Applications.Remove(application);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Đã rút đơn ứng tuyển thành công." });
    }

    /// <summary>
    /// Ứng viên xác nhận tham gia hoặc yêu cầu dời lịch phỏng vấn
    /// </summary>
    [Authorize]
    [HttpPut("{id:int}/interview-response")]
    public async Task<IActionResult> RespondToInterview(int id, [FromBody] CandidateInterviewResponseDto request)
    {
        var application = await _db.Applications.FindAsync(id);
        if (application is null)
        {
            throw new NotFoundException($"Không tìm thấy đơn ứng tuyển với Id = {id}.");
        }

        var st = request.InterviewStatus?.Trim() ?? "Confirmed";
        if (st != "Confirmed" && st != "RescheduleRequested")
        {
            throw new BadRequestException("Trạng thái phản hồi không hợp lệ.");
        }

        application.InterviewStatus = st;
        if (!string.IsNullOrWhiteSpace(request.CandidateResponseNote))
        {
            application.CandidateResponseNote = request.CandidateResponseNote.Trim();
        }

        await _db.SaveChangesAsync();
        return Ok(new
        {
            interviewStatus = application.InterviewStatus,
            candidateResponseNote = application.CandidateResponseNote
        });
    }

    /// <summary>
    /// Lấy danh sách tin nhắn trao đổi trực tiếp trong một đơn ứng tuyển
    /// </summary>
    [Authorize]
    [HttpGet("{id:int}/messages")]
    public async Task<IActionResult> GetMessages(int id)
    {
        var msgs = await _db.ApplicationMessages.AsNoTracking()
            .Where(m => m.ApplicationId == id)
            .OrderBy(m => m.SentAt)
            .ToListAsync();
        return Ok(msgs);
    }

    /// <summary>
    /// Gửi tin nhắn trực tiếp giữa Ứng viên và Nhà tuyển dụng
    /// </summary>
    [Authorize]
    [HttpPost("{id:int}/messages")]
    public async Task<IActionResult> SendMessage(int id, [FromBody] ApplicationMessageCreateDto request)
    {
        if (string.IsNullOrWhiteSpace(request.Content))
        {
            throw new BadRequestException("Nội dung tin nhắn không được để trống.");
        }

        var app = await _db.Applications.FindAsync(id);
        if (app is null)
        {
            throw new NotFoundException($"Không tìm thấy đơn ứng tuyển Id = {id}.");
        }

        var role = User.IsInRole("Recruiter") || User.IsInRole("Admin") ? "Recruiter" : "Candidate";
        var senderName = User.Identity?.Name ?? (role == "Recruiter" ? "Nhà tuyển dụng" : "Ứng viên");

        var msg = new ApplicationMessage
        {
            ApplicationId = id,
            SenderRole = role,
            SenderName = senderName,
            Content = request.Content.Trim(),
            SentAt = DateTime.UtcNow
        };

        _db.ApplicationMessages.Add(msg);
        await _db.SaveChangesAsync();
        return Ok(msg);
    }

    /// <summary>
    /// Lấy thông báo đẩy cho ứng viên hiện tại (HR xem CV, lịch phỏng vấn, tin nhắn mới)
    /// </summary>
    [Authorize]
    [HttpGet("notifications")]
    public async Task<IActionResult> GetMyNotifications()
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdStr, out var userId))
        {
            return Ok(new List<object>());
        }

        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user is null) return Ok(new List<object>());

        var apps = await _db.Applications.AsNoTracking()
            .Include(a => a.Job)
            .Include(a => a.Candidate)
            .Where(a => a.Candidate != null && a.Candidate.Email == user.Email)
            .OrderByDescending(a => a.AppliedAt)
            .ToListAsync();

        var notifications = new List<object>();

        foreach (var app in apps)
        {
            var jobTitle = app.Job?.Title ?? "Vị trí ứng tuyển";
            if (app.Status == ApplicationStatus.Reviewed)
            {
                notifications.Add(new { id = $"rev-{app.Id}", type = "reviewed", title = "Nhà tuyển dụng đã xem CV", message = $"Hồ sơ vị trí \"{jobTitle}\" đã được HR tiếp nhận và xem xét.", time = app.AppliedAt });
            }
            else if (app.Status == ApplicationStatus.Interview)
            {
                var dateText = app.InterviewDate.HasValue ? app.InterviewDate.Value.ToString("dd/MM/yyyy HH:mm") : "sắp tới";
                notifications.Add(new { id = $"int-{app.Id}", type = "interview", title = "Lời mời phỏng vấn mới!", message = $"Vị trí \"{jobTitle}\" mời bạn phỏng vấn vào {dateText}.", time = app.InterviewDate ?? app.AppliedAt });
            }
            else if (app.Status == ApplicationStatus.Offered)
            {
                notifications.Add(new { id = $"off-{app.Id}", type = "offered", title = "Chúc mừng! Đề nghị nhận việc", message = $"Bạn đã nhận được Offer cho vị trí \"{jobTitle}\".", time = app.AppliedAt });
            }
        }

        var appIds = apps.Select(a => a.Id).ToList();
        if (appIds.Count > 0)
        {
            var recruiterMsgs = await _db.ApplicationMessages.AsNoTracking()
                .Where(m => appIds.Contains(m.ApplicationId) && m.SenderRole == "Recruiter")
                .OrderByDescending(m => m.SentAt)
                .Take(5)
                .ToListAsync();

            foreach (var msg in recruiterMsgs)
            {
                notifications.Add(new { id = $"msg-{msg.Id}", type = "message", title = $"Tin nhắn mới từ {msg.SenderName}", message = msg.Content, time = msg.SentAt });
            }
        }

        return Ok(notifications);
    }

    /// <summary>
    /// Xóa đơn ứng tuyển
    /// </summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var application = await _db.Applications.FindAsync(id);
        if (application is null)
        {
            throw new NotFoundException($"Không tìm thấy đơn ứng tuyển với Id = {id}.");
        }

        _db.Applications.Remove(application);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}

public class ApplicationMessageCreateDto
{
    public string Content { get; set; } = string.Empty;
}
