using System.ComponentModel.DataAnnotations;

namespace JobApi.DTOs;

public class CandidateProfileResponseDto
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string Avatar { get; set; } = string.Empty;
    public string Introduction { get; set; } = string.Empty;
    public int? ExperienceYears { get; set; }
}

public class CandidateProfileUpsertDto
{
    [Required(ErrorMessage = "Họ và tên không được để trống")]
    [StringLength(100)]
    public string FullName { get; set; } = string.Empty;

    [Phone(ErrorMessage = "Số điện thoại không hợp lệ")]
    [StringLength(20)]
    public string Phone { get; set; } = string.Empty;

    [StringLength(200)]
    public string Address { get; set; } = string.Empty;

    public string Avatar { get; set; } = string.Empty;

    [StringLength(1000)]
    public string Introduction { get; set; } = string.Empty;

    [Range(0, 50, ErrorMessage = "Số năm kinh nghiệm từ 0 đến 50")]
    public int? ExperienceYears { get; set; }
}

