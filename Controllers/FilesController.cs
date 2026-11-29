using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using JobApi.DTOs;
using JobApi.Exceptions;
using JobApi.Models;

namespace JobApi.Controllers;

/// <summary>
/// Controller xử lý tải lên tập tin và thông tin môi trường
/// </summary>
[ApiController]
[Route("api/[controller]")]
public class FilesController : ControllerBase
{
    private readonly IWebHostEnvironment _environment;
    private readonly FileSettings _fileSettings;

    public FilesController(
        IWebHostEnvironment environment,
        IOptions<FileSettings> fileSettingsOptions)
    {
        _environment = environment;
        _fileSettings = fileSettingsOptions.Value;
    }

    /// <summary>
    /// Tải lên một tập tin lên hệ thống (ảnh, Word, Excel, PowerPoint, PDF...)
    /// </summary>
    /// <param name="file">Tập tin tải lên</param>
    [HttpPost("upload")]
    [Consumes("multipart/form-data")]
    [ProducesResponseType(typeof(FileUploadResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> UploadFile(IFormFile? file)
    {
        // Kiểm tra bắt buộc chọn file và kích thước > 0
        if (file == null || file.Length == 0)
        {
            throw new BadRequestException("Vui lòng chọn file và kích thước file phải lớn hơn 0.");
        }

        // Kiểm tra định dạng đuôi file
        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (string.IsNullOrEmpty(extension) || !_fileSettings.AllowedExtensions.Contains(extension))
        {
            throw new BadRequestException(
                $"Chỉ cho phép tải lên tập tin có định dạng: {string.Join(", ", _fileSettings.AllowedExtensions)}. Định dạng hiện tại: '{extension}' không hợp lệ.");
        }

        // Kiểm tra kích thước tối đa qua cấu hình Options Pattern
        if (file.Length > _fileSettings.MaxImageSize)
        {
            throw new BadRequestException(
                $"Kích thước file ({FormatFileSize(file.Length)}) vượt quá giới hạn cho phép là {_fileSettings.MaxImageSizeInMB} MB ({_fileSettings.MaxImageSize:N0} bytes).");
        }

        // Lấy tên file gốc an toàn (tránh path traversal)
        var fileName = Path.GetFileName(file.FileName);
        var uploadFolder = GetOrCreateUploadDirectory();
        var destinationPath = Path.Combine(uploadFolder, fileName);

        // Nếu file đã tồn tại trên server, tái sử dụng file đó cho các vị trí ứng tuyển tiếp theo mà không chặn
        if (System.IO.File.Exists(destinationPath))
        {
            var existingRelPath = $"/{_fileSettings.UploadFolder}/{fileName}";
            var existingFullUrl = $"{Request.Scheme}://{Request.Host}{existingRelPath}";
            return Ok(new FileUploadResponseDto
            {
                OriginalFileName = file.FileName,
                FileName = fileName,
                RelativePath = existingRelPath,
                FileUrl = existingFullUrl,
                FileSizeBytes = new FileInfo(destinationPath).Length,
                FileSizeFormatted = FormatFileSize(new FileInfo(destinationPath).Length),
                ContentType = file.ContentType,
                UploadedAt = DateTime.UtcNow
            });
        }

        using (var stream = new FileStream(destinationPath, FileMode.Create))
        {
            await file.CopyToAsync(stream);
        }

        var relativePath = $"/{_fileSettings.UploadFolder}/{fileName}";
        var fullUrl = $"{Request.Scheme}://{Request.Host}{relativePath}";

        return Ok(new FileUploadResponseDto
        {
            OriginalFileName = file.FileName,
            FileName = fileName,
            RelativePath = relativePath,
            FileUrl = fullUrl,
            FileSizeBytes = file.Length,
            FileSizeFormatted = FormatFileSize(file.Length),
            ContentType = file.ContentType,
            UploadedAt = DateTime.UtcNow
        });
    }

    /// <summary>
    /// Đọc cấu hình và trả về tên môi trường đang chạy
    /// </summary>
    [HttpGet("environment")]
    [HttpGet("/api/environment")]
    [ProducesResponseType(typeof(EnvironmentInfoResponseDto), StatusCodes.Status200OK)]
    public IActionResult GetEnvironment()
    {
        return Ok(new EnvironmentInfoResponseDto
        {
            EnvironmentName = _environment.EnvironmentName,
            IsDevelopment = _environment.IsDevelopment(),
            IsProduction = _environment.IsProduction(),
            IsStaging = _environment.IsStaging(),
            ApplicationName = _environment.ApplicationName
        });
    }

    /// <summary>
    /// Tải lên nhiều tập tin cùng lúc (ảnh, Word, Excel, PowerPoint, PDF...)
    /// </summary>
    /// <param name="files">Danh sách tập tin tải lên</param>
    [HttpPost("upload-multiple")]
    [Consumes("multipart/form-data")]
    [ProducesResponseType(typeof(MultipleFileUploadResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> UploadMultipleFiles([FromForm] List<IFormFile>? files)
    {
        // Kiểm tra danh sách file
        if (files == null || files.Count == 0)
        {
            throw new BadRequestException("Vui lòng chọn ít nhất một file để tải lên.");
        }

        // Kiểm tra trùng lặp ngay trong danh sách gửi lên
        var duplicateNamesInBatch = files
            .GroupBy(f => Path.GetFileName(f.FileName), StringComparer.OrdinalIgnoreCase)
            .Where(g => g.Count() > 1)
            .Select(g => g.Key)
            .ToList();

        if (duplicateNamesInBatch.Count > 0)
        {
            throw new BadRequestException(
                $"Danh sách tải lên chứa các tập tin trùng tên nhau: {string.Join(", ", duplicateNamesInBatch)}.");
        }

        var uploadFolder = GetOrCreateUploadDirectory();
        var validationErrors = new List<string>();

        for (int i = 0; i < files.Count; i++)
        {
            var file = files[i];
            var fileName = Path.GetFileName(file.FileName);
            var fileLabel = string.IsNullOrWhiteSpace(fileName) ? $"File #{i + 1}" : $"'{fileName}'";

            if (file.Length <= 0)
            {
                validationErrors.Add($"{fileLabel}: File rỗng (kích thước = 0). Yêu cầu kích thước phải > 0.");
                continue;
            }

            var extension = Path.GetExtension(fileName).ToLowerInvariant();
            if (string.IsNullOrEmpty(extension) || !_fileSettings.AllowedExtensions.Contains(extension))
            {
                validationErrors.Add($"{fileLabel}: Định dạng '{extension}' không hợp lệ. Chỉ chấp nhận: {string.Join(", ", _fileSettings.AllowedExtensions)}.");
            }

            if (file.Length > _fileSettings.MaxImageSize)
            {
                validationErrors.Add($"{fileLabel}: Kích thước ({FormatFileSize(file.Length)}) vượt quá mức tối đa {_fileSettings.MaxImageSizeInMB} MB ({_fileSettings.MaxImageSize:N0} bytes).");
            }

            // Cho phép tái sử dụng hoặc cập nhật file đã tồn tại trên server mà không báo lỗi chặn người dùng
            var destinationPath = Path.Combine(uploadFolder, fileName);
        }

        if (validationErrors.Count > 0)
        {
            throw new BadRequestException(
                $"Một hoặc nhiều file không đáp ứng tiêu chuẩn validation: {string.Join("; ", validationErrors)}");
        }

        // Lưu tất cả các file vào thư mục upload
        var uploadedResults = new List<FileUploadResponseDto>();

        foreach (var file in files)
        {
            var fileName = Path.GetFileName(file.FileName);
            var destinationPath = Path.Combine(uploadFolder, fileName);

            using (var stream = new FileStream(destinationPath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            var relativePath = $"/{_fileSettings.UploadFolder}/{fileName}";
            var fullUrl = $"{Request.Scheme}://{Request.Host}{relativePath}";

            uploadedResults.Add(new FileUploadResponseDto
            {
                OriginalFileName = file.FileName,
                FileName = fileName,
                RelativePath = relativePath,
                FileUrl = fullUrl,
                FileSizeBytes = file.Length,
                FileSizeFormatted = FormatFileSize(file.Length),
                ContentType = file.ContentType,
                UploadedAt = DateTime.UtcNow
            });
        }

        return Ok(new MultipleFileUploadResponseDto
        {
            Message = $"Đã tải lên thành công {uploadedResults.Count}/{files.Count} tập tin.",
            TotalFiles = files.Count,
            SuccessCount = uploadedResults.Count,
            FailedCount = 0,
            UploadedFiles = uploadedResults,
            Errors = []
        });
    }

    /// <summary>
    /// Helper: Lấy hoặc tạo thư mục lưu trữ tập tin trong wwwroot
    /// </summary>
    private string GetOrCreateUploadDirectory()
    {
        var webRoot = _environment.WebRootPath;
        if (string.IsNullOrWhiteSpace(webRoot))
        {
            webRoot = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot");
        }

        var folderPath = Path.Combine(webRoot, _fileSettings.UploadFolder);
        if (!Directory.Exists(folderPath))
        {
            Directory.CreateDirectory(folderPath);
        }

        return folderPath;
    }

    /// <summary>
    /// Helper: Format kích thước file hiển thị thân thiện (KB, MB, Bytes)
    /// </summary>
    private static string FormatFileSize(long bytes)
    {
        if (bytes >= 1024 * 1024)
            return $"{bytes / (1024.0 * 1024.0):0.##} MB";
        if (bytes >= 1024)
            return $"{bytes / 1024.0:0.##} KB";
        return $"{bytes} bytes";
    }
}
