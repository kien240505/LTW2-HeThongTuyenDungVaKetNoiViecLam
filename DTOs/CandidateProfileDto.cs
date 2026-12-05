using System.ComponentModel.DataAnnotations;

namespace JobApi.DTOs;

public class CandidateProfileResponseDto
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string Avatar { get; set; } = string.Empty;
    public string Introduction { get; set; } = string.Empty;
    public int? ExperienceYears { get; set; }
    public string ResumeUrl { get; set; } = string.Empty;
    public string Role { get; set; } = "Candidate";
    public string JobSearchStatus { get; set; } = "Đang tìm việc";
    public string Skills { get; set; } = "C#, React, SQL Server";
    public string ExpectedSalary { get; set; } = string.Empty;
    public string Education { get; set; } = string.Empty;
    public string Projects { get; set; } = string.Empty;
    public string Certificates { get; set; } = string.Empty;
    public string HiddenCompanyNames { get; set; } = string.Empty;
    public int AppliedJobsCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CandidateProfileUpsertDto
{
    [Required(ErrorMessage = "Họ và tên không được để trống")]
    [StringLength(100)]
    public string FullName { get; set; } = string.Empty;

    [StringLength(20)]
    public string Phone { get; set; } = string.Empty;

    [StringLength(200)]
    public string Address { get; set; } = string.Empty;

    public string Avatar { get; set; } = string.Empty;

    [StringLength(1000)]
    public string Introduction { get; set; } = string.Empty;

    [Range(0, 50, ErrorMessage = "Số năm kinh nghiệm từ 0 đến 50")]
    public int? ExperienceYears { get; set; }

    public string? ResumeUrl { get; set; }

    public string? JobSearchStatus { get; set; }

    public string? Skills { get; set; }

    public string? ExpectedSalary { get; set; }

    public string? Education { get; set; }

    public string? Projects { get; set; }

    public string? Certificates { get; set; }

    public string? HiddenCompanyNames { get; set; }
}
