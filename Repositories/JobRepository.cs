using Microsoft.EntityFrameworkCore;
using JobApi.Data;
using JobApi.Models;

namespace JobApi.Repositories;

public class JobRepository : IJobRepository
{
    private readonly AppDbContext db;

    public JobRepository(AppDbContext db)
    {
        this.db = db;
    }

    public async Task<List<Job>> GetAllAsync(string? keyword, string? location, string? jobType, int? categoryId = null)
    {
        var query = db.Jobs
            .AsNoTracking()
            .Include(job => job.Company)
            .Include(job => job.Category)
            .Include(job => job.JobSkills).ThenInclude(js => js.Skill)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var kw = keyword.Trim().ToLower();
            query = query.Where(job =>
                job.Title.ToLower().Contains(kw) ||
                job.Description.ToLower().Contains(kw) ||
                job.CompanyName.ToLower().Contains(kw) ||
                job.Requirements.ToLower().Contains(kw));
        }

        if (!string.IsNullOrWhiteSpace(location))
        {
            var loc = location.Trim().ToLower();
            query = query.Where(job => job.Location.ToLower().Contains(loc));
        }

        if (!string.IsNullOrWhiteSpace(jobType))
        {
            query = query.Where(job => job.JobType == jobType);
        }

        if (categoryId.HasValue && categoryId.Value > 0)
        {
            query = query.Where(job => job.CategoryId == categoryId.Value);
        }

        return await query
            .OrderByDescending(job => job.Id)
            .ToListAsync();
    }

    public Task<Job?> GetByIdAsync(int id, bool tracking = false)
    {
        var query = db.Jobs
            .Include(job => job.Company)
            .Include(job => job.Category)
            .Include(job => job.JobSkills).ThenInclude(js => js.Skill)
            .AsQueryable();

        if (!tracking)
        {
            query = query.AsNoTracking();
        }

        return query.FirstOrDefaultAsync(job => job.Id == id);
    }

    public Task<Company?> GetCompanyAsync(int? companyId)
    {
        return companyId.HasValue
            ? db.Companies.FindAsync(companyId.Value).AsTask()
            : Task.FromResult<Company?>(null);
    }

    public Task AddAsync(Job job)
    {
        return db.Jobs.AddAsync(job).AsTask();
    }

    public void Remove(Job job)
    {
        db.Jobs.Remove(job);
    }

    public Task SaveChangesAsync()
    {
        return db.SaveChangesAsync();
    }
}
