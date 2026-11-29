namespace JobApi.Models;

public class Recruiter
{
    public int Id { get; set; }

    public string Username { get; set; } = "";

    public string Email { get; set; } = "";

    // Store password hashes only
    public string PasswordHash { get; set; } = "";

    public int? CompanyId { get; set; }
    public Company? Company { get; set; }

    public ICollection<Job> PostedJobs { get; set; } = new List<Job>();
}
