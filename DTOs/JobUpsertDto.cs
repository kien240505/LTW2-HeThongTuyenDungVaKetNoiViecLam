using System.ComponentModel.DataAnnotations;

namespace JobApi.DTOs;

public class JobUpsertDto
{
    [Required, StringLength(100, MinimumLength = 3)]
    public string Title { get; set; } = string.Empty;

    [Required, StringLength(1000, MinimumLength = 10)]
    public string Description { get; set; } = string.Empty;

    public string Requirements { get; set; } = string.Empty;

    public string Benefits { get; set; } = string.Empty;

    [Range(0, 1000000000)]
    public decimal Salary { get; set; }

    [Range(0, 1000000000)]
    public decimal? SalaryMin { get; set; }

    [Range(0, 1000000000)]
    public decimal? SalaryMax { get; set; }

    [Required, StringLength(100)]
    public string CompanyName { get; set; } = string.Empty;

    public int? CompanyId { get; set; }

    [Required, StringLength(100)]
    public string Location { get; set; } = string.Empty;

    [Required, StringLength(50)]
    public string JobType { get; set; } = string.Empty;

    public string ExperienceLevel { get; set; } = string.Empty;

    public DateTime? Deadline { get; set; }

    public int? CategoryId { get; set; }

    public bool IsActive { get; set; } = true;
}
