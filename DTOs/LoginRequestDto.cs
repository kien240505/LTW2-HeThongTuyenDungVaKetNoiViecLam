using System.ComponentModel.DataAnnotations;

namespace JobApi.DTOs;

public class LoginRequestDto
{
    [Required]
    public string UsernameOrEmail { get; set; } = string.Empty;

    [Required]
    public string Password { get; set; } = string.Empty;
}
