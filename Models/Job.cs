namespace JobApi.Models;

public class Job
{
    public int Id { get; set; }

    public int? CompanyId { get; set; }

    public int? CategoryId { get; set; }

    public string Title { get; set; }

    public string Description { get; set; }

    public string Requirements { get; set; }

    public string Benefits { get; set; }

    // Thêm lại Salary để code cũ không bị lỗi
    public decimal Salary { get; set; }

    public decimal? SalaryMin { get; set; }

    public decimal? SalaryMax { get; set; }

    // Thêm lại CompanyName để code cũ không bị lỗi
    public string CompanyName { get; set; }

    public string Location { get; set; }

    public string JobType { get; set; }

    public string ExperienceLevel { get; set; }

    public DateTime Deadline { get; set; }

    public DateTime CreatedAt { get; set; }

    public bool IsActive { get; set; }

    public bool IsBoosted { get; set; } = false;

    public bool IsUrgent { get; set; } = false;

    public int ViewCount { get; set; } = 0;

    public string ApprovalStatus { get; set; } = "Approved"; // Pending | Approved | Rejected

    public string? AdminReviewNote { get; set; }

    // Quan hệ với Company
    public Company? Company { get; set; }

    // Quan hệ với JobCategory
    public JobCategory? Category { get; set; }

    // Relations
    public ICollection<JobSkill> JobSkills { get; set; } = new List<JobSkill>();

    public ICollection<Application> Applications { get; set; } = new List<Application>();
}