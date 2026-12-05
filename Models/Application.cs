using System;

namespace JobApi.Models;

public enum ApplicationStatus
{
    Submitted = 0,
    Pending = 0,
    Reviewed = 1,
    Interview = 2,
    Offered = 3,
    Rejected = 4
}

public class Application
{
    public int Id { get; set; }

    public int JobId { get; set; }
    public Job? Job { get; set; }

    public int CandidateId { get; set; }
    public Candidate? Candidate { get; set; }

    public string CoverLetter { get; set; } = "";

    public string? ResumeUrl { get; set; }

    public ApplicationStatus Status { get; set; } = ApplicationStatus.Submitted;

    public string? Notes { get; set; }

    public DateTime? InterviewDate { get; set; }

    public string? InterviewLocation { get; set; }

    public string? InterviewStatus { get; set; } = "Pending"; // Pending, Confirmed, RescheduleRequested

    public string? CandidateResponseNote { get; set; }

    public DateTime AppliedAt { get; set; } = DateTime.UtcNow;
}
