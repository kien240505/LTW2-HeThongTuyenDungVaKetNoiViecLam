using JobApi.DTOs;

namespace JobApi.Services;

public interface IJobService
{
    /// <summary>
    /// Lấy danh sách 3 tên công việc theo yêu cầu bài lab
    /// </summary>
    List<string> GetAll();

    Task<IReadOnlyList<JobResponseDto>> GetAllAsync(string? keyword = null, string? location = null, string? jobType = null, int? categoryId = null, bool includeUnapproved = false);

    Task<JobResponseDto?> GetByIdAsync(int id);

    Task<ServiceResult<JobResponseDto>> CreateAsync(JobUpsertDto request);

    Task<ServiceResult<JobResponseDto>> UpdateAsync(int id, JobUpsertDto request);

    Task<ServiceResult<bool>> DeleteAsync(int id);
}
