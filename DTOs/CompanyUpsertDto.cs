using System.ComponentModel.DataAnnotations;

namespace JobApi.DTOs;

public class CompanyUpsertDto
{
    [Required(ErrorMessage = "Tên công ty không được để trống")]
    [StringLength(100, ErrorMessage = "Tên công ty không được vượt quá 100 ký tự")]
    public string Name { get; set; } = string.Empty;

    [StringLength(1000, ErrorMessage = "Mô tả không được vượt quá 1000 ký tự")]
    public string Description { get; set; } = string.Empty;

    public string Website { get; set; } = string.Empty;

    [StringLength(100)]
    public string Location { get; set; } = string.Empty;

    [StringLength(200)]
    public string Address { get; set; } = string.Empty;

    [EmailAddress(ErrorMessage = "Email không hợp lệ")]
    public string Email { get; set; } = string.Empty;

    [Phone(ErrorMessage = "Số điện thoại không hợp lệ")]
    public string Phone { get; set; } = string.Empty;

    public string? LogoUrl { get; set; } = string.Empty;

    public bool IsVerified { get; set; } = true;

    public string? BusinessLicenseUrl { get; set; }
}

public class VerifyCompanyDto
{
    public bool IsVerified { get; set; }
}

