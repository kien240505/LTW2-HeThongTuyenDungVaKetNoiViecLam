using System.Reflection;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using JobApi.Repositories;
using JobApi.Services;
using JobApi.Data;
using JobApi.Models;
using JobApi.Middleware;
using Serilog;
using System.Linq;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateBuilder(args);

// Cấu hình Serilog đọc config từ appsettings.json, ghi Console + file Logs/log-YYYYMMDD.txt (rolling theo ngày, giữ 14 file)
builder.Host.UseSerilog((context, services, configuration) => configuration
    .ReadFrom.Configuration(context.Configuration)
    .ReadFrom.Services(services)
    .Enrich.FromLogContext()
    .WriteTo.Console()
    .WriteTo.File("Logs/log-.txt", rollingInterval: RollingInterval.Day, retainedFileCountLimit: 14));

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection") ?? "Server=.\\SQLEXPRESS;Database=JobSearchDb;Trusted_Connection=True;TrustServerCertificate=True;";

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(connectionString)
        .ConfigureWarnings(warnings =>
            warnings.Ignore(RelationalEventId.PendingModelChangesWarning)));

var jwtSettings = builder.Configuration.GetSection("JwtSettings");
var jwtSecretKey = jwtSettings["SecretKey"]
    ?? throw new InvalidOperationException("JwtSettings:SecretKey was not found.");
if (Encoding.UTF8.GetByteCount(jwtSecretKey) < 32)
{
    throw new InvalidOperationException("JwtSettings:SecretKey must be at least 32 bytes long.");
}

var jwtIssuer = jwtSettings["Issuer"]
    ?? throw new InvalidOperationException("JwtSettings:Issuer was not found.");
var jwtAudience = jwtSettings["Audience"]
    ?? throw new InvalidOperationException("JwtSettings:Audience was not found.");

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecretKey)),
            ValidateIssuer = true,
            ValidIssuer = jwtIssuer,
            ValidateAudience = true,
            ValidAudience = jwtAudience,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero,
            RoleClaimType = System.Security.Claims.ClaimTypes.Role,
            NameClaimType = System.Security.Claims.ClaimTypes.Name
        };

        options.Events = new JwtBearerEvents
        {
            OnChallenge = async context =>
            {
                context.HandleResponse();
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                context.Response.ContentType = "application/json";
                var errorResponse = new JobApi.DTOs.Common.ErrorResponse
                {
                    StatusCode = StatusCodes.Status401Unauthorized,
                    Message = "Bạn chưa đăng nhập hoặc token không hợp lệ / đã hết hạn.",
                    TraceId = context.HttpContext.TraceIdentifier,
                    Timestamp = DateTime.UtcNow
                };
                await context.Response.WriteAsJsonAsync(errorResponse);
            },
            OnForbidden = async context =>
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                context.Response.ContentType = "application/json";
                var errorResponse = new JobApi.DTOs.Common.ErrorResponse
                {
                    StatusCode = StatusCodes.Status403Forbidden,
                    Message = "Bạn không có quyền truy cập tài nguyên này.",
                    TraceId = context.HttpContext.TraceIdentifier,
                    Timestamp = DateTime.UtcNow
                };
                await context.Response.WriteAsJsonAsync(errorResponse);
            }
        };
    });

builder.Services.AddAuthorization();

// Configure Options Pattern for FileSettings
builder.Services.Configure<FileSettings>(builder.Configuration.GetSection(FileSettings.SectionName));

// Register Repositories and Services
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<IJobRepository, JobRepository>();
builder.Services.AddScoped<IJobService, JobService>();

// 5. Đăng ký 3 Lifetime Services (Transient / Scoped / Singleton)
builder.Services.AddTransient<ITransientService, TransientService>();
builder.Services.AddScoped<IScopedService, ScopedService>();
builder.Services.AddSingleton<ISingletonService, SingletonService>();

// Add Controllers
builder.Services.AddControllers();

// Add Swagger
builder.Services.AddEndpointsApiExplorer();

builder.Services.AddSwaggerGen(options =>
{
    var xmlFile = $"{Assembly.GetExecutingAssembly().GetName().Name}.xml";

    var xmlPath = Path.Combine(
        AppContext.BaseDirectory,
        xmlFile
    );

    options.IncludeXmlComments(xmlPath);

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Nhập JWT access token"
    });

    options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", document)] = []
    });
});

var app = builder.Build();

// Gắn Middleware vào đầu pipeline (trước Swagger/HTTPS/auth) để bắt lỗi và ghi log toàn bộ luồng
app.UseExceptionHandling();

// 4. In console: [LOG] Request: {Method} {Path} cho mỗi request. Đăng ký bằng app.Use() trong Program.cs.
app.Use(async (context, next) =>
{
    Console.WriteLine($"[LOG] Request: {context.Request.Method} {context.Request.Path}");
    await next();
});

app.UseRequestLogging();

app.UseAuthentication();
app.UseAuthorization();

// Seed initial data into the database (if empty)
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    try
    {
        var db = services.GetRequiredService<AppDbContext>();
        // Ensure database is created and migrations are applied
        db.Database.Migrate();
        DbInitializer.Seed(db);

        // Seed only when tables are empty
        if (!db.Companies.Any())
        {
            var c1 = new Company
            {
                Name = "ABC Technology",
                Description = "Software development company",
                Website = "https://abc.example.com",
                Location = "Da Nang",
                Address = "123 Main St",
                Email = "hr@abc.example.com",
                Phone = "0123456789"
            };

            var c2 = new Company
            {
                Name = "XYZ Software",
                Description = "Frontend and mobile apps",
                Website = "https://xyz.example.com",
                Location = "Ha Noi",
                Address = "456 Second Ave",
                Email = "contact@xyz.example.com",
                Phone = "0987654321"
            };

            db.Companies.AddRange(c1, c2);
            db.SaveChanges();

            var cat1 = new JobCategory { Name = "Software", Description = "Software development" };
            var cat2 = new JobCategory { Name = "Design", Description = "UI/UX and graphic design" };
            db.JobCategories.AddRange(cat1, cat2);
            db.SaveChanges();

            var s1 = new Skill { Name = "C#" };
            var s2 = new Skill { Name = "React" };
            var s3 = new Skill { Name = "SQL" };
            db.Skills.AddRange(s1, s2, s3);
            db.SaveChanges();

            var r1 = new Recruiter { Username = "recruiter1", Email = "r1@abc.example.com", PasswordHash = "HASH", CompanyId = c1.Id };
            var r2 = new Recruiter { Username = "recruiter2", Email = "r2@xyz.example.com", PasswordHash = "HASH", CompanyId = c2.Id };
            db.Recruiters.AddRange(r1, r2);
            db.SaveChanges();

            var cand1 = new Candidate { FullName = "Nguyen Van A", Email = "a@example.com", Phone = "0909000001", ResumeUrl = "" };
            var cand2 = new Candidate { FullName = "Tran Thi B", Email = "b@example.com", Phone = "0909000002", ResumeUrl = "" };
            db.Candidates.AddRange(cand1, cand2);
            db.SaveChanges();

            var job1 = new Job
            {
                Title = "Backend Developer",
                Description = "Develop REST APIs with .NET",
                Salary = 15000000m,
                CompanyName = c1.Name,
                CompanyId = c1.Id,
                Location = "Da Nang",
                JobType = "Full-time",
                CategoryId = cat1.Id
            };

            var job2 = new Job
            {
                Title = "Frontend Developer",
                Description = "Develop SPA with React",
                Salary = 12000000m,
                CompanyName = c2.Name,
                CompanyId = c2.Id,
                Location = "Ha Noi",
                JobType = "Full-time",
                CategoryId = cat1.Id
            };

            db.Jobs.AddRange(job1, job2);
            db.SaveChanges();

            db.JobSkills.Add(new JobSkill { JobId = job1.Id, SkillId = s1.Id });
            db.JobSkills.Add(new JobSkill { JobId = job1.Id, SkillId = s3.Id });
            db.JobSkills.Add(new JobSkill { JobId = job2.Id, SkillId = s2.Id });
            db.SaveChanges();

            var app1 = new Application
            {
                JobId = job1.Id,
                CandidateId = cand1.Id,
                CoverLetter = "I am interested in this position.",
                ResumeUrl = cand1.ResumeUrl,
                Status = ApplicationStatus.Submitted
            };

            db.Applications.Add(app1);
            db.SaveChanges();
        }
    }
    catch (Exception ex)
    {
        // In seeding, avoid throwing to prevent app crash; log if logger available
        var logger = services.GetService<ILogger<Program>>();
        logger?.LogError(ex, "An error occurred while seeding the database.");
    }
}

// Swagger
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();

    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        var path = ctx.File.Name.ToLowerInvariant();
        if (path.EndsWith(".html") || path.EndsWith(".js") || path.EndsWith(".css"))
        {
            ctx.Context.Response.Headers["Cache-Control"] = "no-cache, no-store, must-revalidate";
            ctx.Context.Response.Headers["Pragma"] = "no-cache";
            ctx.Context.Response.Headers["Expires"] = "0";
        }
    }
});

app.MapControllers();

app.Run();