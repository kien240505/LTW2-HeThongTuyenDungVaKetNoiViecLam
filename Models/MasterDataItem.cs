using System.ComponentModel.DataAnnotations;

namespace JobApi.Models;

public class MasterDataItem
{
    public int Id { get; set; }

    [Required]
    [MaxLength(50)]
    public string Type { get; set; } = "Level"; // "Level" | "Location"

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(250)]
    public string? Description { get; set; }

    public int DisplayOrder { get; set; } = 0;
}
