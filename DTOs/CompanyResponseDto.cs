namespace JobApi.DTOs;

public class CompanyResponseDto
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    public string Website { get; set; } = string.Empty;

    public string Location { get; set; } = string.Empty;

    public string Address { get; set; } = string.Empty;

    public string Email { get; set; } = string.Empty;

    public string Phone { get; set; } = string.Empty;

    public string? LogoUrl { get; set; } = string.Empty;

    public bool IsVerified { get; set; } = true;

    public string? BusinessLicenseUrl { get; set; }

    public List<JobResponseDto> Jobs { get; set; } = new();
}
