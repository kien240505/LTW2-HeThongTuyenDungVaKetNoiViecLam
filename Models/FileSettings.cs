namespace JobApi.Models;

/// <summary>
/// Cấu hình cho việc tải lên tập tin sử dụng Options Pattern từ appsettings.json
/// </summary>
public class FileSettings
{
    public const string SectionName = "FileSettings";

    /// <summary>
    /// Kích thước file tối đa tính bằng bytes. Mặc định 10MB = 10 * 1024 * 1024 = 10,485,760 bytes.
    /// </summary>
    public long MaxImageSize { get; set; } = 10 * 1024 * 1024;

    /// <summary>
    /// Kích thước file tối đa tính bằng bytes (alias cho MaxImageSize để dùng chung cho mọi định dạng).
    /// </summary>
    public long MaxFileSize => MaxImageSize;

    /// <summary>
    /// Danh sách đuôi mở rộng file hợp lệ (ảnh, Word, Excel, PowerPoint, PDF...).
    /// </summary>
    public string[] AllowedExtensions { get; set; } = [
        ".jpg", ".jpeg", ".png",
        ".doc", ".docx",
        ".xls", ".xlsx",
        ".ppt", ".pptx",
        ".pdf"
    ];

    /// <summary>
    /// Thư mục lưu file bên trong wwwroot (mặc định: uploads).
    /// </summary>
    public string UploadFolder { get; set; } = "uploads";

    /// <summary>
    /// Chống upload trùng file (nếu file đã tồn tại thì báo lỗi khi upload lần 2). Mặc định là true.
    /// </summary>
    public bool PreventDuplicateFiles { get; set; } = true;

    /// <summary>
    /// Dung lượng tối đa tính theo Megabytes (MB) để hiển thị thân thiện trong thông báo lỗi.
    /// </summary>
    public double MaxImageSizeInMB => Math.Round((double)MaxImageSize / (1024 * 1024), 2);

    /// <summary>
    /// Dung lượng tối đa tính theo Megabytes (MB) (alias).
    /// </summary>
    public double MaxFileSizeInMB => MaxImageSizeInMB;
}
