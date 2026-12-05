using System.ComponentModel.DataAnnotations;

namespace JobApi.Models;

public class ApplicationMessage
{
    public int Id { get; set; }

    public int ApplicationId { get; set; }

    [Required]
    [MaxLength(30)]
    public string SenderRole { get; set; } = "Candidate"; // "Candidate" | "Recruiter"

    [Required]
    [MaxLength(120)]
    public string SenderName { get; set; } = string.Empty;

    [Required]
    [MaxLength(1000)]
    public string Content { get; set; } = string.Empty;

    public DateTime SentAt { get; set; } = DateTime.UtcNow;
}
