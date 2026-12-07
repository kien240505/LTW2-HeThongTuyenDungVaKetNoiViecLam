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

    public async Task<List<Job>> GetAllAsync(string? keyword, string? location, string? jobType, int? categoryId = null, bool includeUnapproved = false)
    {
        var query = db.Jobs
            .AsNoTracking()
            .Include(job => job.Company)
            .Include(job => job.Category)
            .Include(job => job.JobSkills).ThenInclude(js => js.Skill)
            .AsQueryable();

        if (!includeUnapproved)
        {
            query = query.Where(job => job.IsActive && job.ApprovalStatus == "Approved");
        }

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
            var jt = jobType.Trim().ToLower();
            if (jt == "full-time" || jt == "toàn thời gian")
            {
                query = query.Where(job => job.JobType.ToLower().Contains("full") || job.JobType.ToLower().Contains("toàn thời gian") || job.JobType.ToLower().Contains("toan thoi gian"));
            }
            else if (jt == "part-time" || jt == "bán thời gian")
            {
                query = query.Where(job => job.JobType.ToLower().Contains("part") || job.JobType.ToLower().Contains("bán thời gian") || job.JobType.ToLower().Contains("ban thoi gian"));
            }
            else if (jt == "remote" || jt == "từ xa")
            {
                query = query.Where(job => job.JobType.ToLower().Contains("remote") || job.Location.ToLower().Contains("remote") || job.JobType.ToLower().Contains("từ xa") || job.Location.ToLower().Contains("từ xa"));
            }
            else if (jt == "hybrid" || jt == "linh hoạt")
            {
                query = query.Where(job => job.JobType.ToLower().Contains("hybrid") || job.JobType.ToLower().Contains("linh hoạt") || job.Location.ToLower().Contains("hybrid"));
            }
            else if (jt == "internship" || jt == "thực tập" || jt == "thực tập sinh")
            {
                query = query.Where(job => job.JobType.ToLower().Contains("intern") || job.JobType.ToLower().Contains("thực tập") || job.Title.ToLower().Contains("intern") || job.Title.ToLower().Contains("thực tập"));
            }
            else
            {
                query = query.Where(job => job.JobType.ToLower().Contains(jt));
            }
        }

        if (categoryId.HasValue && categoryId.Value > 0)
        {
            query = query.Where(job => job.CategoryId == categoryId.Value);
        }

        return await query
            .OrderByDescending(job => job.IsBoosted)
            .ThenByDescending(job => job.IsUrgent)
            .ThenByDescending(job => job.Id)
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
