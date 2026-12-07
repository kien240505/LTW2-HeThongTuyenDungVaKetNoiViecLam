using JobApi.DTOs;
using JobApi.Models;
using JobApi.Repositories;

namespace JobApi.Services;

public class JobService : IJobService
{
    private readonly IJobRepository repository;

    public JobService(IJobRepository repository)
    {
        this.repository = repository;
    }

    public List<string> GetAll()
    {
        return new List<string>
        {
            "Backend .NET Developer",
            "Frontend React Developer",
            "DevOps Engineer"
        };
    }

    public async Task<IReadOnlyList<JobResponseDto>> GetAllAsync(
        string? keyword = null,
        string? location = null,
        string? jobType = null,
        int? categoryId = null,
        bool includeUnapproved = false)
    {
        var jobs = await repository.GetAllAsync(keyword, location, jobType, categoryId, includeUnapproved);
        return jobs.Select(ToResponse).ToList();
    }

    public async Task<JobResponseDto?> GetByIdAsync(int id)
    {
        var job = await repository.GetByIdAsync(id);
        return job is null ? null : ToResponse(job);
    }

    public async Task<ServiceResult<JobResponseDto>> CreateAsync(JobUpsertDto request)
    {
        var companyResult = await GetCompanyAsync(request.CompanyId);
        if (!companyResult.IsSuccess)
        {
            return ServiceResult<JobResponseDto>.Failure(companyResult.Error!);
        }

        var job = new Job();
        ApplyRequest(job, request, companyResult.Data);
        job.ApprovalStatus = "Pending";
        job.IsActive = false;

        await repository.AddAsync(job);
        await repository.SaveChangesAsync();

        var savedJob = await repository.GetByIdAsync(job.Id);
        return ServiceResult<JobResponseDto>.Success(ToResponse(savedJob!));
    }

    public async Task<ServiceResult<JobResponseDto>> UpdateAsync(int id, JobUpsertDto request)
    {
        var job = await repository.GetByIdAsync(id, tracking: true);
        if (job is null)
        {
            return ServiceResult<JobResponseDto>.Missing();
        }

        var companyResult = await GetCompanyAsync(request.CompanyId);
        if (!companyResult.IsSuccess)
        {
            return ServiceResult<JobResponseDto>.Failure(companyResult.Error!);
        }

        ApplyRequest(job, request, companyResult.Data);
        if (job.ApprovalStatus == "Rejected")
        {
            job.ApprovalStatus = "Pending";
            job.IsActive = false;
            job.AdminReviewNote = null;
        }
        await repository.SaveChangesAsync();

        var updatedJob = await repository.GetByIdAsync(id);
        return ServiceResult<JobResponseDto>.Success(ToResponse(updatedJob!));
    }

    public async Task<ServiceResult<bool>> DeleteAsync(int id)
    {
        var job = await repository.GetByIdAsync(id, tracking: true);
        if (job is null)
        {
            return ServiceResult<bool>.Missing();
        }

        repository.Remove(job);
        await repository.SaveChangesAsync();
        return ServiceResult<bool>.Success(true);
    }

    private async Task<ServiceResult<Company?>> GetCompanyAsync(int? companyId)
    {
        var company = await repository.GetCompanyAsync(companyId);
        if (companyId.HasValue && company is null)
        {
            return ServiceResult<Company?>.Failure("CompanyId không tồn tại.");
        }

        return ServiceResult<Company?>.Success(company);
    }

    private static void ApplyRequest(Job job, JobUpsertDto request, Company? company)
    {
        job.Title = request.Title;
        job.Description = request.Description;
        job.Requirements = request.Requirements;
        job.Benefits = request.Benefits;
        job.Salary = request.Salary;
        job.SalaryMin = request.SalaryMin;
        job.SalaryMax = request.SalaryMax;
        job.CompanyId = request.CompanyId;
        job.Company = company;
        job.CompanyName = company?.Name ?? request.CompanyName;
        job.Location = request.Location;
        job.JobType = request.JobType;
        job.ExperienceLevel = request.ExperienceLevel;
        job.Deadline = request.Deadline ?? DateTime.UtcNow.AddMonths(1);
        job.CategoryId = request.CategoryId;
        job.IsActive = request.IsActive;
        job.CreatedAt = job.CreatedAt == default ? DateTime.UtcNow : job.CreatedAt;
    }

    private static JobResponseDto ToResponse(Job job) => new()
    {
        Id = job.Id,
        Title = job.Title,
        Description = job.Description,
        Requirements = job.Requirements ?? string.Empty,
        Benefits = job.Benefits ?? string.Empty,
        Salary = job.Salary,
        SalaryMin = job.SalaryMin,
        SalaryMax = job.SalaryMax,
        CompanyName = job.CompanyName,
        CompanyLogoUrl = job.Company?.LogoUrl ?? string.Empty,
        Location = job.Location,
        JobType = job.JobType,
        ExperienceLevel = job.ExperienceLevel ?? string.Empty,
        CompanyId = job.CompanyId,
        CategoryId = job.CategoryId,
        CategoryName = job.Category?.Name,
        Deadline = job.Deadline,
        CreatedAt = job.CreatedAt,
        IsActive = job.IsActive,
        IsBoosted = job.IsBoosted,
        IsUrgent = job.IsUrgent,
        ViewCount = job.ViewCount,
        ApprovalStatus = job.ApprovalStatus,
        AdminReviewNote = job.AdminReviewNote,
        Skills = job.JobSkills?.Select(js => js.Skill?.Name ?? "").Where(s => !string.IsNullOrEmpty(s)).ToList() ?? new List<string>()
    };
}
