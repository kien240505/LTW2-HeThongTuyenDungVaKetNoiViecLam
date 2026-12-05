using System.ComponentModel.DataAnnotations;
using JobApi.Models;

namespace JobApi.DTOs;

public class ApplicationResponseDto
{
    public int Id { get; set; }
    public int JobId { get; set; }
    public string JobTitle { get; set; } = string.Empty;
    public int CandidateId { get; set; }
    public string CandidateName { get; set; } = string.Empty;
    public string? CandidateEmail { get; set; }
    public string? CandidatePhone { get; set; }
    public string CoverLetter { get; set; } = string.Empty;
    public string? ResumeUrl { get; set; }
    public ApplicationStatus Status { get; set; }
    public string StatusName => Status.ToString();
    public string? Notes { get; set; }
    public DateTime? InterviewDate { get; set; }
    public string? InterviewLocation { get; set; }
    public string? InterviewStatus { get; set; }
    public string? CandidateResponseNote { get; set; }
    public DateTime AppliedAt { get; set; }
}

public class ApplicationCreateDto
{
    [Required(ErrorMessage = "Mã công việc không được để trống")]
    public int JobId { get; set; }

    public int CandidateId { get; set; }

    [StringLength(2000, ErrorMessage = "Thư giới thiệu không được vượt quá 2000 ký tự")]
    public string CoverLetter { get; set; } = string.Empty;

    public string? ResumeUrl { get; set; }

    public string? FullName { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
}

public class ApplicationUpdateStatusDto
{
    [Required]
    public ApplicationStatus Status { get; set; }

    public string? Notes { get; set; }

    public DateTime? InterviewDate { get; set; }

    public string? InterviewLocation { get; set; }
}

public class CandidateInterviewResponseDto
{
    [Required]
    public string InterviewStatus { get; set; } = "Confirmed"; // Confirmed | RescheduleRequested

    public string? CandidateResponseNote { get; set; }
}

