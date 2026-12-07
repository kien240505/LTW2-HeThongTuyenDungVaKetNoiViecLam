namespace JobApi.DTOs;

public class JobResponseDto
{
    public int Id { get; set; }
    public string Title { get; set; } = "";
    public string Description { get; set; } = "";
    public string Requirements { get; set; } = "";
    public string Benefits { get; set; } = "";
    public decimal Salary { get; set; }
    public decimal? SalaryMin { get; set; }
    public decimal? SalaryMax { get; set; }
    public string CompanyName { get; set; } = "";
    public string? CompanyLogoUrl { get; set; } = "";
    public string Location { get; set; } = "";
    public string JobType { get; set; } = "";
    public string ExperienceLevel { get; set; } = "";
    public int? CompanyId { get; set; }
    public int? CategoryId { get; set; }
    public string? CategoryName { get; set; }
    public DateTime? Deadline { get; set; }
    public DateTime CreatedAt { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsBoosted { get; set; } = false;
    public bool IsUrgent { get; set; } = false;
    public int ViewCount { get; set; } = 0;
    public string ApprovalStatus { get; set; } = "Approved";
    public string? AdminReviewNote { get; set; }
    public List<string> Skills { get; set; } = new();
}
