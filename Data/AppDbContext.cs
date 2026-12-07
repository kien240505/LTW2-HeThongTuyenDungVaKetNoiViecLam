using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using JobApi.Models;

namespace JobApi.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Job> Jobs => Set<Job>();
    public DbSet<Company> Companies => Set<Company>();
    public DbSet<Candidate> Candidates => Set<Candidate>();
    public DbSet<Recruiter> Recruiters => Set<Recruiter>();
    public DbSet<Application> Applications => Set<Application>();
    public DbSet<Skill> Skills => Set<Skill>();
    public DbSet<JobSkill> JobSkills => Set<JobSkill>();
    public DbSet<User> Users => Set<User>();
    public DbSet<CandidateProfile> CandidateProfiles => Set<CandidateProfile>();
    public DbSet<JobCategory> JobCategories => Set<JobCategory>();
    public DbSet<ViolationReport> ViolationReports => Set<ViolationReport>();
    public DbSet<MasterDataItem> MasterDataItems => Set<MasterDataItem>();
    public DbSet<CandidateCv> CandidateCvs => Set<CandidateCv>();
    public DbSet<ApplicationMessage> ApplicationMessages => Set<ApplicationMessage>();
    public DbSet<SubscriptionPlan> SubscriptionPlans => Set<SubscriptionPlan>();
    public DbSet<CompanySubscription> CompanySubscriptions => Set<CompanySubscription>();
    public DbSet<UnlockedCandidate> UnlockedCandidates => Set<UnlockedCandidate>();
    public DbSet<PaymentTransaction> PaymentTransactions => Set<PaymentTransaction>();

    public static ApplicationStatus ParseStatus(string? val)
    {
        if (string.IsNullOrWhiteSpace(val)) return ApplicationStatus.Submitted;
        var norm = val.Trim().ToLowerInvariant();
        if (norm == "submitted" || norm == "pending" || norm == "0" || norm == "new")
            return ApplicationStatus.Submitted;
        if (norm == "reviewed" || norm == "reviewing" || norm == "approved" || norm == "1")
            return ApplicationStatus.Reviewed;
        if (norm == "interview" || norm == "2")
            return ApplicationStatus.Interview;
        if (norm == "offered" || norm == "offer" || norm == "3")
            return ApplicationStatus.Offered;
        if (norm == "rejected" || norm == "reject" || norm == "4")
            return ApplicationStatus.Rejected;

        if (Enum.TryParse<ApplicationStatus>(val, true, out var result))
        {
            return result;
        }
        return ApplicationStatus.Submitted;
    }
    
     


    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Job>(entity =>
        {
            entity.ToTable("Jobs");
            entity.Property(job => job.Title).HasMaxLength(100).IsRequired();
            entity.Property(job => job.Description).HasMaxLength(1000).IsRequired();
            entity.Property(job => job.Salary).HasColumnType("decimal(18, 2)");
            entity.Property(job => job.SalaryMin).HasColumnType("decimal(18, 2)");
            entity.Property(job => job.SalaryMax).HasColumnType("decimal(18, 2)");
            entity.Property(job => job.CompanyName).HasMaxLength(100).IsRequired();
            entity.Property(job => job.Location).HasMaxLength(100).IsRequired();
            entity.Property(job => job.JobType).HasMaxLength(50).IsRequired();
            entity.HasOne(job => job.Company)
                .WithMany(c => c.Jobs)
                .HasForeignKey(job => job.CompanyId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(job => job.Category)
                .WithMany(c => c.Jobs)
                .HasForeignKey(job => job.CategoryId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<JobCategory>(entity =>
        {
            entity.ToTable("JobCategory");
        });

        modelBuilder.Entity<Company>(entity =>
        {
            entity.HasIndex(c => c.Name).IsUnique();
        });

        modelBuilder.Entity<Candidate>(entity =>
        {
            entity.HasIndex(c => c.Email).IsUnique();
        });

        modelBuilder.Entity<Recruiter>(entity =>
        {
            entity.HasIndex(r => r.Username).IsUnique();
            entity.HasIndex(r => r.Email).IsUnique();
        });

        modelBuilder.Entity<JobSkill>(entity =>
        {
            entity.HasKey(js => new { js.JobId, js.SkillId });
            entity.HasOne(js => js.Job).WithMany(j => j.JobSkills).HasForeignKey(js => js.JobId);
            entity.HasOne(js => js.Skill).WithMany(s => s.JobSkills).HasForeignKey(js => js.SkillId);
        });

        var statusConverter = new ValueConverter<ApplicationStatus, string>(
            v => v.ToString(),
            v => ParseStatus(v)
        );

        modelBuilder.Entity<Application>(entity =>
        {
            entity.Property(a => a.Status)
                  .HasConversion(statusConverter)
                  .HasMaxLength(50);
            entity.HasOne(a => a.Job).WithMany(j => j.Applications).HasForeignKey(a => a.JobId);
            entity.HasOne(a => a.Candidate).WithMany(c => c.Applications).HasForeignKey(a => a.CandidateId);
        });

        modelBuilder.Entity<CandidateProfile>(entity =>
        {
            entity.HasOne(cp => cp.User)
                  .WithOne(u => u.CandidateProfile)
                  .HasForeignKey<CandidateProfile>(cp => cp.UserId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasIndex(u => u.Username).IsUnique();
            entity.HasIndex(u => u.Email).IsUnique();
        });
    }
}