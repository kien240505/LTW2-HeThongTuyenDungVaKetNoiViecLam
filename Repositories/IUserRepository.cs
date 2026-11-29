using JobApi.DTOs.Common;
using JobApi.Models;

namespace JobApi.Repositories;

public interface IUserRepository
{
    // Task<List<User>> GetAllAsync();
    Task<PagedResult<User>> GetAllAsync(UserQueryParameters queryParams);
    Task<User?> GetByIdAsync(int id);
}

