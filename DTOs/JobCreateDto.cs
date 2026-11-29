using System.ComponentModel.DataAnnotations;

namespace JobApi.DTOs;

public class JobCreateDto
{
    [Required(ErrorMessage = "Tên công việc không được để trống")]
    [StringLength(
        100,
        MinimumLength = 3,
        ErrorMessage = "Tên công việc phải từ 3 đến 100 ký tự"
    )]
    public string Title { get; set; } = "";

    [Required(ErrorMessage = "Mô tả công việc không được để trống")]
    [StringLength(
        1000,
        MinimumLength = 10,
        ErrorMessage = "Mô tả phải từ 10 đến 1000 ký tự"
    )]
    public string Description { get; set; } = "";

    [Range(
        0,
        1000000000,
        ErrorMessage = "Mức lương không hợp lệ"
    )]
    public decimal Salary { get; set; }

    [Required(ErrorMessage = "Tên công ty không được để trống")]
    [StringLength(100,
        ErrorMessage = "Tên công ty tối đa 100 ký tự")]
    public string CompanyName { get; set; } = "";

    [Required(ErrorMessage = "Địa điểm không được để trống")]
    [StringLength(100,
        ErrorMessage = "Địa điểm tối đa 100 ký tự")]
    public string Location { get; set; } = "";

    [Required(ErrorMessage = "Loại công việc không được để trống")]
    public string JobType { get; set; } = "";
}