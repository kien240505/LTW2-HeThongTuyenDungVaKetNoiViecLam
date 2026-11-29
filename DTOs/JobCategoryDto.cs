using System.ComponentModel.DataAnnotations;

namespace JobApi.DTOs;

public class JobCategoryResponseDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
}

public class JobCategoryUpsertDto
{
    [Required(ErrorMessage = "Tên ngành nghề/danh mục không được để trống")]
    [StringLength(100, ErrorMessage = "Tên ngành nghề không được quá 100 ký tự")]
    public string Name { get; set; } = string.Empty;

    [StringLength(500, ErrorMessage = "Mô tả không được vượt quá 500 ký tự")]
    public string Description { get; set; } = string.Empty;
}

