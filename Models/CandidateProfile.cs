namespace JobApi.Models;

public class CandidateProfile
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public string FullName { get; set; } = string.Empty;

    public string Phone { get; set; } = string.Empty;

    public string Address { get; set; } = string.Empty;

    public string Avatar { get; set; } = string.Empty;

    public string Introduction { get; set; } = string.Empty;

    public int? ExperienceYears { get; set; }

    public string? JobSearchStatus { get; set; } = "Đang tìm việc";

    public string? Skills { get; set; } = "C#, React, SQL Server";

    public User? User { get; set; }
}