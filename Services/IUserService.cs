using JobApi.DTOs;
using JobApi.DTOs.Common;

namespace JobApi.Services;

public interface IUserService
{
    // Task<List<UserResponseDto>> GetAllAsync();
    Task<PagedResult<UserResponseDto>> GetAllAsync(UserQueryParameters queryParams);
    Task<UserResponseDto?> GetByIdAsync(int id);
}

