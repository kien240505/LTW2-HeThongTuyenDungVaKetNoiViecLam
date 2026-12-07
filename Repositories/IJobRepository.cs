using JobApi.Models;

namespace JobApi.Repositories;

public interface IJobRepository
{
    Task<List<Job>> GetAllAsync(string? keyword, string? location, string? jobType, int? categoryId = null, bool includeUnapproved = false);

    Task<Job?> GetByIdAsync(int id, bool tracking = false);

    Task<Company?> GetCompanyAsync(int? companyId);

    Task AddAsync(Job job);

    void Remove(Job job);

    Task SaveChangesAsync();
}
