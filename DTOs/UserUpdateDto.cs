using System.ComponentModel.DataAnnotations;

namespace JobApi.DTOs;

public class UserUpdateDto
{
    [EmailAddress(ErrorMessage = "Email không hợp lệ")]
    [StringLength(254)]
    public string? Email { get; set; }

    [StringLength(50)]
    public string? Role { get; set; }

    public bool? IsActive { get; set; }

    [MinLength(8, ErrorMessage = "Mật khẩu tối thiểu 8 ký tự")]
    public string? NewPassword { get; set; }
}

