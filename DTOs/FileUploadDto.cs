namespace JobApi.DTOs;

/// <summary>
/// Kết quả phản hồi sau khi upload 1 tập tin
/// </summary>
public class FileUploadResponseDto
{
    /// <summary>
    /// Tên gốc của file do Client gửi lên
    /// </summary>
    public string OriginalFileName { get; set; } = string.Empty;

    /// <summary>
    /// Tên file mới được sinh ngẫu nhiên (GUID) để chống ghi đè
    /// </summary>
    public string FileName { get; set; } = string.Empty;

    /// <summary>
    /// Đường dẫn tương đối từ wwwroot
    /// </summary>
    public string RelativePath { get; set; } = string.Empty;

    /// <summary>
    /// URL đầy đủ để truy cập trực tiếp file qua trình duyệt
    /// </summary>
    public string FileUrl { get; set; } = string.Empty;

    /// <summary>
    /// Kích thước file tính bằng byte
    /// </summary>
    public long FileSizeBytes { get; set; }

    /// <summary>
    /// Kích thước file hiển thị dễ đọc (ví dụ: 1.25 MB)
    /// </summary>
    public string FileSizeFormatted { get; set; } = string.Empty;

    /// <summary>
    /// Định dạng MIME type của file
    /// </summary>
    public string ContentType { get; set; } = string.Empty;

    /// <summary>
    /// Thời điểm upload (UTC)
    /// </summary>
    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Kết quả phản hồi sau khi upload nhiều tập tin
/// </summary>
public class MultipleFileUploadResponseDto
{
    public string Message { get; set; } = string.Empty;
    public int TotalFiles { get; set; }
    public int SuccessCount { get; set; }
    public int FailedCount { get; set; }
    public List<FileUploadResponseDto> UploadedFiles { get; set; } = [];
    public List<string> Errors { get; set; } = [];
}

/// <summary>
/// Thông tin môi trường đang chạy
/// </summary>
public class EnvironmentInfoResponseDto
{
    /// <summary>
    /// Tên môi trường (Development, Staging, Production, ...)
    /// </summary>
    public string EnvironmentName { get; set; } = string.Empty;

    public bool IsDevelopment { get; set; }
    public bool IsProduction { get; set; }
    public bool IsStaging { get; set; }
    public string ApplicationName { get; set; } = string.Empty;
}
