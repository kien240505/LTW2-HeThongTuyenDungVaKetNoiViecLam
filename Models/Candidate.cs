namespace JobApi.Models;

public class Candidate
{
    public int Id { get; set; }

    public string FullName { get; set; } = "";

    public string Email { get; set; } = "";

    public string Phone { get; set; } = "";

    public string ResumeUrl { get; set; } = "";

    public ICollection<Application> Applications { get; set; } = new List<Application>();
}
