using System.ComponentModel.DataAnnotations;

namespace JobApi.Models;

public class ViolationReport
{
    public int Id { get; set; }

    [Required]
    [MaxLength(50)]
    public string ReporterRole { get; set; } = "Candidate"; // "Candidate" | "Recruiter"

    [Required]
    [MaxLength(150)]
    public string ReporterName { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string TargetType { get; set; } = "Job"; // "Job" | "Company" | "Candidate"

    public int? TargetId { get; set; }

    [Required]
    [MaxLength(200)]
    public string TargetTitle { get; set; } = string.Empty;

    [Required]
    [MaxLength(150)]
    public string Category { get; set; } = "Tin ảo / Lừa đảo"; // e.g. "Tin ảo / Lừa đảo", "Thu phí trái phép", "Ứng viên spam"

    [Required]
    [MaxLength(1000)]
    public string Reason { get; set; } = string.Empty;

    [Required]
    [MaxLength(30)]
    public string Status { get; set; } = "Pending"; // "Pending" | "Resolved" | "Dismissed"

    [MaxLength(500)]
    public string? AdminNote { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ResolvedAt { get; set; }
}
