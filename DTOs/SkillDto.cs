using System.ComponentModel.DataAnnotations;

namespace JobApi.DTOs;

public class SkillResponseDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
}

public class SkillUpsertDto
{
    [Required(ErrorMessage = "Tên kỹ năng không được để trống")]
    [StringLength(50, ErrorMessage = "Tên kỹ năng không được quá 50 ký tự")]
    public string Name { get; set; } = string.Empty;
}

public class JobSkillDto
{
    public int SkillId { get; set; }
    public string SkillName { get; set; } = string.Empty;
}

