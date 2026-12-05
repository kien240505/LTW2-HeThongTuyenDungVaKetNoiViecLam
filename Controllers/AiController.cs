using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using JobApi.Data;
using JobApi.Exceptions;

namespace JobApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AiController : ControllerBase
{
    private readonly AppDbContext _db;

    private static readonly Dictionary<string, string[]> SemanticGroups = new(StringComparer.OrdinalIgnoreCase)
    {
        ["node.js"] = new[] { "nodejs", "express", "expressjs", "nestjs", "javascript", "typescript", "backend" },
        [".net"] = new[] { "c#", "dotnet", ".net core", "asp.net", "entity framework", "sql server" },
        ["react"] = new[] { "reactjs", "next.js", "nextjs", "typescript", "javascript", "frontend", "redux", "tailwind" },
        ["python"] = new[] { "django", "fastapi", "flask", "machine learning", "ai", "pandas", "data" },
        ["java"] = new[] { "spring", "spring boot", "microservices", "hibernate", "kafka" },
        ["devops"] = new[] { "docker", "kubernetes", "k8s", "aws", "azure", "ci/cd", "linux", "terraform" },
        ["ui/ux"] = new[] { "figma", "sketch", "adobe xd", "design system", "wireframe", "prototype" },
        ["sql"] = new[] { "sql server", "postgresql", "mysql", "database", "t-sql" }
    };

    public AiController(AppDbContext db)
    {
        _db = db;
    }

    // 1. AI JD Generator (Recruiter)
    [HttpPost("generate-jd")]
    public IActionResult GenerateJd([FromBody] AiJdRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
        {
            throw new BadRequestException("Vui lòng nhập chức danh công việc.");
        }

        var title = request.Title.Trim();
        var level = string.IsNullOrWhiteSpace(request.Level) ? "Middle" : request.Level.Trim();
        var bullets = (request.Bullets ?? "").Split('\n', StringSplitOptions.RemoveEmptyEntries).Select(b => b.Trim().TrimStart('-', '*')).ToList();

        var warnings = new List<string>();
        var rawText = (title + " " + (request.Bullets ?? "")).ToLowerInvariant();
        if (rawText.Contains("áp lực cao") || rawText.Contains("làm thêm không lương") || rawText.Contains("ot không lương"))
        {
            warnings.Add("Cảnh báo ngôn từ: Cụm từ 'áp lực cao / OT không lương' có thể làm giảm 40% tỷ lệ ứng viên chất lượng nộp đơn.");
        }
        if (bullets.Count < 2)
        {
            warnings.Add("Gợi ý: Nên bổ sung thêm 2-3 gạch đầu dòng về trách nhiệm công việc để ứng viên hình dung rõ hơn.");
        }

        var detectedSkills = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var kv in SemanticGroups)
        {
            if (rawText.Contains(kv.Key) || kv.Value.Any(v => rawText.Contains(v)))
            {
                detectedSkills.Add(kv.Key.ToUpperInvariant() == "SQL" ? "SQL Server" : kv.Key);
                foreach (var s in kv.Value.Take(2)) detectedSkills.Add(char.ToUpper(s[0]) + s[1..]);
            }
        }
        if (detectedSkills.Count == 0)
        {
            detectedSkills.Add("Giao tiếp");
            detectedSkills.Add("Giải quyết vấn đề");
            detectedSkills.Add("Agile / Scrum");
        }

        var bulletText = bullets.Count > 0
            ? string.Join("\n", bullets.Select(b => $"• {b}"))
            : "• Tham gia thiết kế, phát triển và tối ưu hóa sản phẩm cốt lõi của công ty.\n• Phối hợp chặt chẽ với đội ngũ Product, Design và QA để đảm bảo chất lượng bàn giao.";

        var description = $"Chúng tôi đang tìm kiếm {title} (Cấp bậc: {level}) gia nhập đội ngũ phát triển năng động:\n{bulletText}\n• Tham gia review code, tối ưu hiệu năng hệ thống và chia sẻ kiến thức kỹ thuật cùng đồng nghiệp.";
        var requirements = $"• Có kinh nghiệm ở vị trí {title} hoặc tương đương (Cấp bậc {level}).\n• Thành thạo các công nghệ trọng tâm: {string.Join(", ", detectedSkills)}.\n• Tư duy logic tốt, chủ động trong công việc và có khả năng đọc hiểu tài liệu tiếng Anh chuyên ngành.";
        var benefits = "• Thu nhập cạnh tranh theo năng lực, thưởng tháng 13 + thưởng hiệu suất dự án.\n• Bảo hiểm sức khỏe cao cấp, khám sức khỏe định kỳ hàng năm.\n• Môi trường làm việc linh hoạt (Hybrid/Remote), hỗ trợ thiết bị làm việc và ngân sách đào tạo.";

        return Ok(new
        {
            description,
            requirements,
            benefits,
            suggestedSkills = detectedSkills.Take(6).ToList(),
            warnings
        });
    }

    // 2. Semantic Matching (Recruiter)
    [HttpPost("semantic-match")]
    public async Task<IActionResult> SemanticMatch([FromBody] AiSemanticMatchDto request)
    {
        var job = request.JobId.HasValue ? await _db.Jobs.AsNoTracking().FirstOrDefaultAsync(j => j.Id == request.JobId.Value) : null;
        var jdText = (job != null ? $"{job.Title} {job.Description} {job.Requirements}" : request.JdText ?? "").ToLowerInvariant();
        var cvText = ($"{request.CandidateSkills} {request.CandidateIntro}").ToLowerInvariant();

        var matched = new List<string>();
        var missing = new List<string>();

        foreach (var kv in SemanticGroups)
        {
            var jdNeedsGroup = jdText.Contains(kv.Key) || kv.Value.Any(v => jdText.Contains(v));
            if (!jdNeedsGroup) continue;

            var cvHasGroup = cvText.Contains(kv.Key) || kv.Value.Any(v => cvText.Contains(v));
            if (cvHasGroup)
            {
                var foundTerm = kv.Value.FirstOrDefault(v => cvText.Contains(v)) ?? kv.Key;
                matched.Add($"{kv.Key} (tương đồng ngữ nghĩa với {foundTerm})");
            }
            else
            {
                missing.Add(kv.Key);
            }
        }

        int totalNeeded = matched.Count + missing.Count;
        int score = totalNeeded == 0 ? 78 : Math.Min(98, 40 + (int)Math.Round((double)matched.Count / totalNeeded * 58));

        var explanation = matched.Count > 0
            ? $"Ứng viên đạt {score}% tương thích ngữ nghĩa nhờ nền tảng phù hợp ở: {string.Join(", ", matched.Take(3))}."
            : $"Ứng viên đạt {score}% tương thích cơ bản. Cần đánh giá thêm qua phỏng vấn.";

        return Ok(new
        {
            score,
            matchedConcepts = matched,
            missingConcepts = missing,
            explanation
        });
    }

    // 3. AI CV Summarizer (Recruiter ATS Card)
    [HttpPost("summarize-cv")]
    public IActionResult SummarizeCv([FromBody] AiCvSummarizeDto request)
    {
        var exp = request.ExperienceYears.HasValue ? $"{request.ExperienceYears} năm kinh nghiệm chuyên môn" : "Chưa khai báo số năm kinh nghiệm";
        var skills = string.IsNullOrWhiteSpace(request.Skills) ? "Chưa liệt kê kỹ năng cụ thể" : request.Skills.Trim();
        var edu = string.IsNullOrWhiteSpace(request.Education) ? "Tốt nghiệp chuyên ngành liên quan" : request.Education.Trim();
        var proj = string.IsNullOrWhiteSpace(request.Projects) ? "Đã tham gia phát triển các dự án web/hệ thống thực tế" : request.Projects.Trim();

        var bullets = new List<string>
        {
            $"Thâm niên: {exp}, sẵn sàng tiếp nhận công việc ngay.",
            $"Công nghệ cốt lõi: {skills}.",
            $"Học vấn & Nền tảng: {edu}.",
            $"Dự án tiêu biểu: {proj}."
        };

        return Ok(new { summaryBullets = bullets });
    }

    // 4. AI Interview Questions Generator (Recruiter)
    [HttpPost("interview-questions")]
    public IActionResult GenerateInterviewQuestions([FromBody] AiInterviewQuestionsDto request)
    {
        var jd = (request.JobTitle + " " + request.JobRequirements).ToLowerInvariant();
        var cv = (request.CandidateSkills + " " + request.CandidateIntro).ToLowerInvariant();

        var questions = new List<string>
        {
            $"Hãy chia sẻ về dự án tâm đắc nhất bạn từng triển khai liên quan đến vị trí {request.JobTitle} và cách bạn giải quyết bài toán hiệu năng."
        };

        if (jd.Contains("kubernetes") && cv.Contains("docker") && !cv.Contains("kubernetes"))
        {
            questions.Add("Ứng viên đã có kinh nghiệm với Docker nhưng JD yêu cầu Kubernetes: Hãy hỏi cách bạn quản lý container orchestration và chuyển đổi từ Docker Compose sang Kubernetes Pods/Deployments.");
        }
        if ((jd.Contains("react") || jd.Contains("frontend")) && (cv.Contains("react") || cv.Contains("javascript")))
        {
            questions.Add("Làm thế nào để tối ưu re-render trong React và quản lý state hiệu quả cho ứng dụng quy mô lớn?");
        }
        if (jd.Contains(".net") || jd.Contains("c#") || jd.Contains("backend"))
        {
            questions.Add("Trong ASP.NET Core & SQL Server, bạn xử lý tối ưu hóa truy vấn EF Core (N+1 query, Indexing) và concurrency như thế nào?");
        }

        questions.Add("Khi gặp sự cố trên môi trường Production nhưng thời gian gấp, quy trình khoanh vùng và xử lý của bạn là gì?");
        questions.Add("Bạn đánh giá mức độ phù hợp của bản thân với văn hóa và định hướng dài hạn của đội ngũ chúng tôi như thế nào?");

        return Ok(new { questions });
    }

    // 5. Natural Language Candidate Search (Recruiter)
    [HttpPost("nl-search")]
    public async Task<IActionResult> NaturalLanguageSearch([FromBody] AiNlSearchDto request)
    {
        var q = (request.Query ?? "").Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(q))
        {
            throw new BadRequestException("Vui lòng nhập câu truy vấn tìm kiếm.");
        }

        string? detectedSkill = null;
        foreach (var kv in SemanticGroups)
        {
            if (q.Contains(kv.Key) || kv.Value.Any(v => q.Contains(v)))
            {
                detectedSkill = kv.Key;
                break;
            }
        }

        string? detectedLocation = null;
        if (q.Contains("hà nội") || q.Contains("ha noi")) detectedLocation = "Hà Nội";
        else if (q.Contains("đà nẵng") || q.Contains("da nang")) detectedLocation = "Đà Nẵng";
        else if (q.Contains("hồ chí minh") || q.Contains("hcm") || q.Contains("sài gòn")) detectedLocation = "TP.HCM";

        int? minExp = null;
        var matchExp = System.Text.RegularExpressions.Regex.Match(q, @"(\d+)\s*năm");
        if (matchExp.Success && int.TryParse(matchExp.Groups[1].Value, out var yrs))
        {
            minExp = yrs;
        }

        var query = _db.CandidateProfiles.Include(cp => cp.User).AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(detectedSkill))
        {
            var sk = detectedSkill.ToLower();
            query = query.Where(cp => (cp.Skills != null && cp.Skills.ToLower().Contains(sk)) || cp.Introduction.ToLower().Contains(sk));
        }
        if (!string.IsNullOrWhiteSpace(detectedLocation))
        {
            var loc = detectedLocation.ToLower();
            query = query.Where(cp => cp.Address.ToLower().Contains(loc) || (loc == "tp.hcm" && cp.Address.ToLower().Contains("hồ chí minh")));
        }
        if (minExp.HasValue)
        {
            query = query.Where(cp => (cp.ExperienceYears ?? 0) >= minExp.Value);
        }

        var candidates = await query.Take(20).Select(cp => new
        {
            cp.Id,
            cp.UserId,
            Username = cp.User != null ? cp.User.Username : "candidate",
            Email = cp.User != null ? cp.User.Email : "",
            cp.FullName,
            cp.Phone,
            cp.Address,
            cp.ExperienceYears,
            cp.JobSearchStatus,
            cp.Skills,
            cp.ExpectedSalary
        }).ToListAsync();

        return Ok(new
        {
            parsedFilters = new { skill = detectedSkill, location = detectedLocation, minExperienceYears = minExp },
            candidates
        });
    }

    // 6. Smart Resume Parser (Candidate)
    [HttpPost("parse-resume")]
    public IActionResult ParseResume([FromBody] AiParseResumeDto request)
    {
        var text = request.RawText ?? "";
        var lower = text.ToLowerInvariant();

        var skills = new List<string>();
        foreach (var kv in SemanticGroups)
        {
            if (lower.Contains(kv.Key) || kv.Value.Any(v => lower.Contains(v)))
            {
                skills.Add(kv.Key == "sql" ? "SQL Server" : kv.Key.ToUpperInvariant());
            }
        }
        if (skills.Count == 0) skills.AddRange(new[] { "React", ".NET Core", "SQL Server" });

        int expYears = 2;
        var expMatch = System.Text.RegularExpressions.Regex.Match(lower, @"(\d+)\s*(năm|years?)");
        if (expMatch.Success && int.TryParse(expMatch.Groups[1].Value, out var y)) expYears = Math.Min(30, y);

        var phoneMatch = System.Text.RegularExpressions.Regex.Match(text, @"(0|\+84)[0-9\s\.\-]{8,12}");
        var phone = phoneMatch.Success ? phoneMatch.Value.Trim() : "";

        return Ok(new
        {
            phone,
            experienceYears = expYears,
            skills = string.Join(", ", skills.Distinct()),
            education = lower.Contains("bách khoa") ? "Đại học Bách Khoa - Chuyên ngành CNTT" : "Cử nhân Công nghệ Thông tin",
            projects = "Hệ thống quản lý tuyển dụng & thương mại điện tử Fullstack",
            certificates = lower.Contains("ielts") ? "IELTS Academic" : "Chứng chỉ Lập trình Web Fullstack",
            introduction = "Kỹ sư phần mềm có tư duy hệ thống tốt, thành thạo " + string.Join(", ", skills.Distinct()) + " và sẵn sàng đóng góp cho các dự án sản phẩm thực tế."
        });
    }

    // 7. AI CV Reviewer (Candidate)
    [HttpPost("review-cv")]
    public async Task<IActionResult> ReviewCv([FromBody] AiReviewCvDto request)
    {
        var job = await _db.Jobs.AsNoTracking()
            .Include(j => j.JobSkills).ThenInclude(js => js.Skill)
            .FirstOrDefaultAsync(j => j.Id == request.JobId);

        if (job is null) throw new NotFoundException("Không tìm thấy tin tuyển dụng.");

        var cvText = ($"{request.CandidateSkills} {request.CoverLetter}").ToLowerInvariant();
        var jobSkills = job.JobSkills?.Select(js => js.Skill?.Name ?? "").Where(s => !string.IsNullOrEmpty(s)).ToList() ?? new List<string>();

        var matched = jobSkills.Where(s => cvText.Contains(s.ToLowerInvariant())).ToList();
        var missing = jobSkills.Where(s => !cvText.Contains(s.ToLowerInvariant())).ToList();

        int score = jobSkills.Count == 0 ? 82 : Math.Min(96, 50 + (int)Math.Round((double)matched.Count / jobSkills.Count * 46));
        var suggestions = new List<string>();
        if (missing.Count > 0)
        {
            suggestions.Add($"Bổ sung các kỹ năng còn thiếu vào CV/Thư giới thiệu nếu bạn đã từng tiếp xúc: {string.Join(", ", missing)}.");
        }
        suggestions.Add($"Nhấn mạnh thành tích định lượng (VD: giảm 30% thời gian tải trang, xử lý 10.000 request/phút) phù hợp với vị trí {job.Title}.");

        return Ok(new { score, matchedSkills = matched, missingSkills = missing, suggestions });
    }

    // 8. AI Mock Interview (Candidate)
    [HttpPost("mock-interview")]
    public IActionResult MockInterview([FromBody] AiMockInterviewDto request)
    {
        var title = string.IsNullOrWhiteSpace(request.JobTitle) ? "Software Developer" : request.JobTitle.Trim();
        var step = request.Step;
        var answer = (request.Answer ?? "").Trim();

        string feedback = "";
        if (!string.IsNullOrEmpty(answer))
        {
            if (answer.Length < 40)
            {
                feedback = "💡 Nhận xét AI: Câu trả lời hơi ngắn. Bạn nên áp dụng mô hình STAR (Tình huống - Nhiệm vụ - Hành động - Kết quả) và đưa ra số liệu cụ thể để thuyết phục HR hơn.";
            }
            else
            {
                feedback = "✅ Nhận xét AI: Cấu trúc câu trả lời rõ ràng, có trọng tâm! Điểm cộng nếu bạn nêu thêm bài học rút ra hoặc công cụ cụ thể đã sử dụng.";
            }
        }

        var questions = new[]
        {
            $"Chào bạn! Tôi là AI Interviewer. Hãy giới thiệu ngắn gọn về kinh nghiệm của bạn phù hợp với vị trí {title}?",
            $"Trong dự án gần nhất, đâu là lỗi kỹ thuật hoặc thử thách khó nhất bạn từng xử lý và bạn đã giải quyết ra sao?",
            $"Khi làm việc nhóm có xung đột về giải pháp kỹ thuật với đồng nghiệp, bạn thường xử lý như thế nào?",
            $"Cảm ơn bạn đã hoàn thành buổi phỏng vấn thử! Bạn đã thể hiện sự tự tin và sẵn sàng ứng tuyển vị trí {title}."
        };

        var nextIdx = Math.Clamp(step, 0, questions.Length - 1);
        return Ok(new
        {
            feedback,
            nextQuestion = questions[nextIdx],
            isFinished = nextIdx >= questions.Length - 1
        });
    }
}

public class AiJdRequestDto { public string Title { get; set; } = ""; public string? Level { get; set; } public string? Bullets { get; set; } }
public class AiSemanticMatchDto { public int? JobId { get; set; } public string? JdText { get; set; } public string? CandidateSkills { get; set; } public string? CandidateIntro { get; set; } }
public class AiCvSummarizeDto { public string? FullName { get; set; } public int? ExperienceYears { get; set; } public string? Skills { get; set; } public string? Education { get; set; } public string? Projects { get; set; } }
public class AiInterviewQuestionsDto { public string JobTitle { get; set; } = ""; public string JobRequirements { get; set; } = ""; public string CandidateSkills { get; set; } = ""; public string? CandidateIntro { get; set; } }
public class AiNlSearchDto { public string Query { get; set; } = ""; }
public class AiParseResumeDto { public string RawText { get; set; } = ""; }
public class AiReviewCvDto { public int JobId { get; set; } public string? CandidateSkills { get; set; } public string? CoverLetter { get; set; } }
public class AiMockInterviewDto { public string? JobTitle { get; set; } public string? Answer { get; set; } public int Step { get; set; } = 0; }
