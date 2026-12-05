namespace JobApi.Models;

public class User
{
    public int Id { get; set; }

    public string Username { get; set; }

    public string Email { get; set; }

    public string? PhoneNumber { get; set; }

    public string PasswordHash { get; set; }

    public string Role { get; set; } // Candidate, Employer, Admin

    public bool IsActive { get; set; }

    public DateTime CreatedAt { get; set; }

    public CandidateProfile? CandidateProfile { get; set; }
}