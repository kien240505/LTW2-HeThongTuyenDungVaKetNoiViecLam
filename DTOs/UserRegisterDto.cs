using System.ComponentModel.DataAnnotations;

namespace JobApi.DTOs;

public class UserRegisterDto
{
    [Required(ErrorMessage = "Tên đăng nhập không được để trống"), StringLength(50, MinimumLength = 3, ErrorMessage = "Tên đăng nhập phải từ 3 đến 50 ký tự")]
    public string Username { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email không được để trống"), EmailAddress(ErrorMessage = "Địa chỉ email không đúng định dạng"), StringLength(254)]
    public string Email { get; set; } = string.Empty;

    [StringLength(20, ErrorMessage = "Số điện thoại tối đa 20 ký tự")]
    public string? PhoneNumber { get; set; }

    [Required(ErrorMessage = "Mật khẩu không được để trống"), StringLength(100, MinimumLength = 6, ErrorMessage = "Mật khẩu phải từ 6 ký tự trở lên")]
    public string Password { get; set; } = string.Empty;

    /// <summary>
    /// Vai trò của người dùng (Candidate, Employer, Admin...). Mặc định là Candidate.
    /// </summary>
    public string? Role { get; set; } = "Candidate";
}
