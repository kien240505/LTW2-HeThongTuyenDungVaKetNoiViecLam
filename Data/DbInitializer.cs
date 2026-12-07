using Microsoft.EntityFrameworkCore;
using JobApi.Models;

namespace JobApi.Data;

public static class DbInitializer
{
    public static void Seed(AppDbContext db)
    {
        // 0. Ensure schema updates for ApprovalStatus, AdminReviewNote, and PaymentTransactions
        db.Database.ExecuteSqlRaw(@"
            IF COL_LENGTH('Jobs', 'ApprovalStatus') IS NULL
                ALTER TABLE Jobs ADD ApprovalStatus nvarchar(50) NOT NULL DEFAULT 'Approved';
            IF COL_LENGTH('Jobs', 'AdminReviewNote') IS NULL
                ALTER TABLE Jobs ADD AdminReviewNote nvarchar(500) NULL;
            IF OBJECT_ID('PaymentTransactions', 'U') IS NULL
            BEGIN
                CREATE TABLE PaymentTransactions (
                    Id INT IDENTITY(1,1) PRIMARY KEY,
                    CompanyId INT NOT NULL,
                    CompanyName nvarchar(200) NOT NULL DEFAULT '',
                    TransactionCode nvarchar(50) NOT NULL,
                    PlanCode nvarchar(50) NOT NULL,
                    PlanName nvarchar(150) NOT NULL DEFAULT '',
                    Amount decimal(18,2) NOT NULL,
                    PaymentMethod nvarchar(50) NOT NULL DEFAULT 'VietQR',
                    Status nvarchar(30) NOT NULL DEFAULT 'Completed',
                    Note nvarchar(500) NULL,
                    CreatedAt datetime2 NOT NULL DEFAULT GETUTCDATE(),
                    PaidAt datetime2 NULL
                );
            END
        ");

        // 1. Ensure Companies
        if (!db.Companies.Any(c => c.Name == "FPT Tech Solutions"))
        {
            db.Companies.Add(new Company
            {
                Name = "FPT Tech Solutions",
                Description = "Tập đoàn công nghệ hàng đầu Việt Nam cung cấp dịch vụ chuyển đổi số và phát triển phần mềm toàn cầu.",
                Website = "https://fpt.software",
                Location = "Hà Nội",
                Address = "Tòa nhà FPT, Phố Duy Tân, Cầu Giấy, Hà Nội",
                Email = "careers@fpt.com",
                Phone = "02473007300"
            });
        }

        if (!db.Companies.Any(c => c.Name == "VNG Talent Hub"))
        {
            db.Companies.Add(new Company
            {
                Name = "VNG Talent Hub",
                Description = "Kỳ lân công nghệ tiên phong với hệ sinh thái giải trí số Zalo, ZaloPay và Cloud Services.",
                Website = "https://vng.com.vn",
                Location = "TP.HCM",
                Address = "VNG Campus, Đường số 13, KCX Tân Thuận, Quận 7, TP.HCM",
                Email = "talent@vng.com.vn",
                Phone = "02839623888"
            });
        }

        if (!db.Companies.Any(c => c.Name == "VinAI & Data Labs"))
        {
            db.Companies.Add(new Company
            {
                Name = "VinAI & Data Labs",
                Description = "Viện nghiên cứu Trí tuệ Nhân tạo và Dữ liệu lớn đẳng cấp quốc tế.",
                Website = "https://vinai.io",
                Location = "Hà Nội",
                Address = "Times City, 458 Minh Khai, Hai Bà Trưng, Hà Nội",
                Email = "contact@vinai.io",
                Phone = "02439749999"
            });
        }

        if (!db.Companies.Any(c => c.Name == "ABC Technology"))
        {
            db.Companies.Add(new Company
            {
                Name = "ABC Technology",
                Description = "Đơn vị cung cấp giải pháp Cloud và hạ tầng DevOps tiên tiến.",
                Website = "https://abc.example.com",
                Location = "Hà Nội",
                Address = "Keangnam Landmark 72, Nam Từ Liêm, Hà Nội",
                Email = "hr@abc.example.com",
                Phone = "02411223344"
            });
        }

        if (!db.Companies.Any(c => c.Name == "XYZ Software"))
        {
            db.Companies.Add(new Company
            {
                Name = "XYZ Software",
                Description = "Công ty phần mềm chuyên phát triển các ứng dụng Web và Mobile thế hệ mới.",
                Website = "https://xyz.example.com",
                Location = "TP.HCM",
                Address = "Bitexco Financial Tower, Quận 1, TP.HCM",
                Email = "contact@xyz.example.com",
                Phone = "02899887766"
            });
        }
        db.SaveChanges();

        // 2. Ensure Categories
        var catSoftware = db.JobCategories.FirstOrDefault(c => c.Name == "IT / Phần mềm")
                       ?? db.JobCategories.FirstOrDefault(c => c.Name == "Software");
        if (catSoftware == null)
        {
            catSoftware = new JobCategory { Name = "IT / Phần mềm", Description = "Phát triển phần mềm, web, mobile, cloud" };
            db.JobCategories.Add(catSoftware);
        }

        var catDesign = db.JobCategories.FirstOrDefault(c => c.Name == "Thiết kế / UI-UX")
                     ?? db.JobCategories.FirstOrDefault(c => c.Name == "Design");
        if (catDesign == null)
        {
            catDesign = new JobCategory { Name = "Thiết kế / UI-UX", Description = "Thiết kế giao diện, trải nghiệm người dùng, đồ họa" };
            db.JobCategories.Add(catDesign);
        }

        var catMarketing = db.JobCategories.FirstOrDefault(c => c.Name == "Marketing / Truyền thông");
        if (catMarketing == null)
        {
            catMarketing = new JobCategory { Name = "Marketing / Truyền thông", Description = "Digital Marketing, SEO, Content, Growth" };
            db.JobCategories.Add(catMarketing);
        }

        var catAi = db.JobCategories.FirstOrDefault(c => c.Name == "Data & AI");
        if (catAi == null)
        {
            catAi = new JobCategory { Name = "Data & AI", Description = "Trí tuệ nhân tạo, Khoa học dữ liệu, Machine Learning" };
            db.JobCategories.Add(catAi);
        }
        db.SaveChanges();

        // 3. Ensure Skills
        string[] skillNames = { "C#", "ASP.NET Core", "React", "TypeScript", "Python", "Figma", "Docker", "DevOps", "Flutter", "SQL Server", "AI/ML", "SEO" };
        foreach (var s in skillNames)
        {
            if (!db.Skills.Any(item => item.Name == s))
            {
                db.Skills.Add(new Skill { Name = s });
            }
        }
        db.SaveChanges();

        // 4. Ensure Rich Jobs
        if (db.Jobs.Count() <= 3)
        {
            var fpt = db.Companies.First(c => c.Name == "FPT Tech Solutions");
            var vng = db.Companies.First(c => c.Name == "VNG Talent Hub");
            var vinAi = db.Companies.First(c => c.Name == "VinAI & Data Labs");

            var job1 = new Job
            {
                Title = "Senior Fullstack .NET & React Engineer",
                Description = "Tham gia thiết kế kiến trúc Microservices, xây dựng hệ sinh thái đám mây cho khách hàng quốc tế. Làm việc trực tiếp với các chuyên gia giải pháp hàng đầu.",
                Requirements = "Tối thiểu 3 năm kinh nghiệm với ASP.NET Core, C#, React/TypeScript, hiểu biết CI/CD và Clean Architecture. Kỹ năng giao tiếp tiếng Anh tốt là lợi thế lớn.",
                Benefits = "Lương thỏa thuận theo năng lực từ 28 - 45 triệu VNĐ, thưởng tháng 13, bảo hiểm PTI toàn diện, hỗ trợ 100% lệ phí thi chứng chỉ quốc tế AWS/Azure.",
                Salary = 35000000m,
                SalaryMin = 28000000m,
                SalaryMax = 45000000m,
                CompanyName = fpt.Name,
                CompanyId = fpt.Id,
                Location = "Hà Nội",
                JobType = "Full-time",
                ExperienceLevel = "Senior (3-5 năm)",
                Deadline = DateTime.UtcNow.AddDays(45),
                CategoryId = catSoftware.Id,
                CreatedAt = DateTime.UtcNow.AddDays(-2),
                IsActive = true
            };

            var job2 = new Job
            {
                Title = "Lead UI/UX Product Designer",
                Description = "Dẫn dắt thiết kế trải nghiệm người dùng cho siêu ứng dụng Zalo & hệ sinh thái số với hơn 10 triệu người dùng tích cực hàng ngày.",
                Requirements = "Thành thạo Figma, Design System, tư duy thẩm mỹ hiện đại, am hiểu Research và Usability Testing. Có portfolio thực tế chứng minh năng lực.",
                Benefits = "Mức lương hấp dẫn 25 - 38 triệu, review lương 2 lần/năm, làm việc trong Campus công nghệ Silicon Valley, miễn phí cơm trưa chuẩn 4 sao và phòng gym.",
                Salary = 30000000m,
                SalaryMin = 25000000m,
                SalaryMax = 38000000m,
                CompanyName = vng.Name,
                CompanyId = vng.Id,
                Location = "TP.HCM",
                JobType = "Full-time",
                ExperienceLevel = "Middle / Lead",
                Deadline = DateTime.UtcNow.AddDays(30),
                CategoryId = catDesign.Id,
                CreatedAt = DateTime.UtcNow.AddDays(-4),
                IsActive = true
            };

            var job3 = new Job
            {
                Title = "AI & Machine Learning Engineer (LLM/Vision)",
                Description = "Nghiên cứu và triển khai các mô hình Large Language Model (LLM) và Thị giác máy tính vào sản phẩm xe tự hành và trợ lý ảo thông minh.",
                Requirements = "Thành thạo Python, PyTorch/TensorFlow, toán xác suất thống kê và kinh nghiệm fine-tuning mô hình ngôn ngữ lớn, xử lý hình ảnh số.",
                Benefits = "Thu nhập vượt trội từ 35 - 55 triệu, môi trường học thuật đỉnh cao, cơ hội công bố bài báo khoa học quốc tế, thưởng dự án hấp dẫn và cổ phiếu ESOP.",
                Salary = 45000000m,
                SalaryMin = 35000000m,
                SalaryMax = 55000000m,
                CompanyName = vinAi.Name,
                CompanyId = vinAi.Id,
                Location = "Hà Nội",
                JobType = "Hybrid",
                ExperienceLevel = "Chuyên gia (3+ năm)",
                Deadline = DateTime.UtcNow.AddDays(60),
                CategoryId = catAi.Id,
                CreatedAt = DateTime.UtcNow.AddDays(-1),
                IsActive = true
            };

            var job4 = new Job
            {
                Title = "Mobile Flutter Developer (iOS / Android)",
                Description = "Phát triển và tối ưu hóa ứng dụng đa nền tảng, tích hợp thanh toán trực tuyến và trải nghiệm mượt mà 60 FPS.",
                Requirements = "Kinh nghiệm 1-3 năm với Flutter, BloC hoặc Riverpod, hiểu biết sâu về RESTful API, tối ưu bộ nhớ và xuất bản app lên Store.",
                Benefits = "Lương 18 - 28 triệu, làm việc từ xa (Remote) linh hoạt, hỗ trợ trang thiết bị MacBook Pro, du lịch công ty 2 lần/năm.",
                Salary = 22000000m,
                SalaryMin = 18000000m,
                SalaryMax = 28000000m,
                CompanyName = fpt.Name,
                CompanyId = fpt.Id,
                Location = "Đà Nẵng",
                JobType = "Remote",
                ExperienceLevel = "Junior / Middle",
                Deadline = DateTime.UtcNow.AddDays(25),
                CategoryId = catSoftware.Id,
                CreatedAt = DateTime.UtcNow.AddDays(-3),
                IsActive = true
            };

            var job5 = new Job
            {
                Title = "Digital Marketing & Growth Lead",
                Description = "Lên kế hoạch và triển khai các chiến dịch tiếp thị số đa kênh (SEO, Google Ads, TikTok Ads) nhằm thu hút ứng viên và đối tác doanh nghiệp.",
                Requirements = "Có từ 2 năm kinh nghiệm Growth Marketing, am hiểu SEO Onpage/Offpage, kỹ năng phân tích dữ liệu Google Analytics 4 và Data Studio.",
                Benefits = "Lương cứng 16 - 25 triệu + thưởng KPI không giới hạn theo tăng trưởng, môi trường trẻ trung 9x-2k sáng tạo.",
                Salary = 20000000m,
                SalaryMin = 16000000m,
                SalaryMax = 25000000m,
                CompanyName = vng.Name,
                CompanyId = vng.Id,
                Location = "TP.HCM",
                JobType = "Full-time",
                ExperienceLevel = "Middle (2+ năm)",
                Deadline = DateTime.UtcNow.AddDays(35),
                CategoryId = catMarketing.Id,
                CreatedAt = DateTime.UtcNow.AddDays(-5),
                IsActive = true
            };

            db.Jobs.AddRange(job1, job2, job3, job4, job5);
            db.SaveChanges();

            // Link skills
            var skCSharp = db.Skills.FirstOrDefault(s => s.Name == "C#");
            var skReact = db.Skills.FirstOrDefault(s => s.Name == "React");
            var skFigma = db.Skills.FirstOrDefault(s => s.Name == "Figma");
            var skPython = db.Skills.FirstOrDefault(s => s.Name == "Python");
            var skFlutter = db.Skills.FirstOrDefault(s => s.Name == "Flutter");
            var skSEO = db.Skills.FirstOrDefault(s => s.Name == "SEO");

            if (skCSharp != null) db.JobSkills.Add(new JobSkill { JobId = job1.Id, SkillId = skCSharp.Id });
            if (skReact != null) db.JobSkills.Add(new JobSkill { JobId = job1.Id, SkillId = skReact.Id });
            if (skFigma != null) db.JobSkills.Add(new JobSkill { JobId = job2.Id, SkillId = skFigma.Id });
            if (skPython != null) db.JobSkills.Add(new JobSkill { JobId = job3.Id, SkillId = skPython.Id });
            if (skFlutter != null) db.JobSkills.Add(new JobSkill { JobId = job4.Id, SkillId = skFlutter.Id });
            if (skSEO != null) db.JobSkills.Add(new JobSkill { JobId = job5.Id, SkillId = skSEO.Id });
            db.SaveChanges();
        }

        // Ensure Jobs for ABC Technology & XYZ Software
        var abc = db.Companies.FirstOrDefault(c => c.Name == "ABC Technology");
        if (abc != null && !db.Jobs.Any(j => j.CompanyId == abc.Id || j.CompanyName == abc.Name))
        {
            var jobAbc = new Job
            {
                Title = "DevOps & Cloud Systems Architect (AWS/K8s)",
                Description = "Thiết kế, xây dựng và vận hành hạ tầng đám mây trên AWS, Kubernetes, tự động hóa quy trình CI/CD cho các dự án quy mô lớn.",
                Requirements = "Tối thiểu 3 năm kinh nghiệm với AWS, Docker, Kubernetes, Terraform, am hiểu bảo mật và giám sát hệ thống với Prometheus/Grafana.",
                Benefits = "Lương 30 - 48 triệu, thưởng dự án, làm việc Hybrid linh hoạt, cung cấp trang thiết bị làm việc hiện đại.",
                Salary = 38000000m,
                SalaryMin = 30000000m,
                SalaryMax = 48000000m,
                CompanyName = abc.Name,
                CompanyId = abc.Id,
                Location = "Hà Nội",
                JobType = "Full-time",
                ExperienceLevel = "Senior (3+ năm)",
                Deadline = DateTime.UtcNow.AddDays(40),
                CategoryId = catSoftware.Id,
                CreatedAt = DateTime.UtcNow.AddDays(-2),
                IsActive = true
            };
            db.Jobs.Add(jobAbc);
            db.SaveChanges();
        }

        var xyz = db.Companies.FirstOrDefault(c => c.Name == "XYZ Software");
        if (xyz != null && !db.Jobs.Any(j => j.CompanyId == xyz.Id || j.CompanyName == xyz.Name))
        {
            var jobXyz = new Job
            {
                Title = "Frontend React & Vue.js Web Developer",
                Description = "Phát triển giao diện ứng dụng web tốc độ cao, tích hợp RESTful API và tối ưu trải nghiệm người dùng.",
                Requirements = "Kinh nghiệm 2 năm với ReactJS, TypeScript, TailwindCSS, hiểu biết về State Management (Redux/Zustand) và Responsive Design.",
                Benefits = "Lương 18 - 28 triệu, review lương 2 lần/năm, du lịch nghỉ dưỡng hàng năm, lộ trình thăng tiến rõ ràng.",
                Salary = 23000000m,
                SalaryMin = 18000000m,
                SalaryMax = 28000000m,
                CompanyName = xyz.Name,
                CompanyId = xyz.Id,
                Location = "TP.HCM",
                JobType = "Full-time",
                ExperienceLevel = "Middle (2+ năm)",
                Deadline = DateTime.UtcNow.AddDays(30),
                CategoryId = catSoftware.Id,
                CreatedAt = DateTime.UtcNow.AddDays(-1),
                IsActive = true
            };
            db.Jobs.Add(jobXyz);
            db.SaveChanges();
        }

        // Ensure Diverse Job Types for Part-time, Remote, Hybrid, Internship
        EnsureDiverseJobTypes(db, catSoftware, catDesign, catMarketing, catAi);

        // 5. Ensure Default Admin & All Recruiter Users
        if (!db.Users.Any(u => u.Role == "Admin"))
        {
            db.Users.Add(new User
            {
                Username = "admin",
                Email = "admin@careervibe.vn",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin@123"),
                Role = "Admin",
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            });
            db.SaveChanges();
        }

        var recruiterList = new[]
        {
            ("FPT Software", "contact@fptsoftware.com"),
            ("VNG Corporation", "contact@vng.com.vn"),
            ("Viettel Digital", "contact@viettel.com.vn"),
            ("VNPT Technology", "contact@vnpt-technology.vn"),
            ("CMC Global", "contact@cmcglobal.com.vn"),
            ("Axon Active Vietnam", "contact@axonactive.vn"),
            ("Rikkeisoft", "contact@rikkeisoft.com"),
            ("FPT Tech Solutions", "careers@fpt.com"),
            ("VNG Talent Hub", "talent@vng.com.vn"),
            ("VinAI & Data Labs", "contact@vinai.io"),
            ("ABC Technology", "hr@abc.example.com"),
            ("XYZ Software", "contact@xyz.example.com")
        };

        foreach (var (rUsername, rEmail) in recruiterList)
        {
            var existingRecruiter = db.Users.FirstOrDefault(u => u.Email == rEmail || u.Username == rUsername || u.Username.Contains(rUsername));
            if (existingRecruiter is null)
            {
                db.Users.Add(new User
                {
                    Username = rUsername,
                    Email = rEmail,
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"),
                    Role = "Recruiter",
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow
                });
            }
            else
            {
                existingRecruiter.Username = rUsername;
                existingRecruiter.PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456");
                existingRecruiter.Role = "Recruiter";
                existingRecruiter.IsActive = true;
            }
        }
        db.SaveChanges();

        // 6. Ensure Sample Candidates & Applications for all hiring companies
        var cand1 = db.Candidates.FirstOrDefault(c => c.Email == "hung.nguyen@gmail.com");
        if (cand1 is null)
        {
            cand1 = new Candidate
            {
                FullName = "Nguyễn Văn Hùng",
                Email = "hung.nguyen@gmail.com",
                Phone = "0987654321",
                ResumeUrl = "/uploads/sample_cv_nguyen_van_hung.pdf"
            };
            db.Candidates.Add(cand1);
        }

        var cand2 = db.Candidates.FirstOrDefault(c => c.Email == "quan.tran@gmail.com");
        if (cand2 is null)
        {
            cand2 = new Candidate
            {
                FullName = "Trần Minh Quân",
                Email = "quan.tran@gmail.com",
                Phone = "0912345678",
                ResumeUrl = "/uploads/sample_cv_tran_minh_quan.pdf"
            };
            db.Candidates.Add(cand2);
        }

        var cand3 = db.Candidates.FirstOrDefault(c => c.Email == "yen.le@gmail.com");
        if (cand3 is null)
        {
            cand3 = new Candidate
            {
                FullName = "Lê Hoàng Yến",
                Email = "yen.le@gmail.com",
                Phone = "0933221100",
                ResumeUrl = "/uploads/sample_cv_le_hoang_yen.pdf"
            };
            db.Candidates.Add(cand3);
        }

        var cand4 = db.Candidates.FirstOrDefault(c => c.Email == "duc.pham@gmail.com");
        if (cand4 is null)
        {
            cand4 = new Candidate
            {
                FullName = "Phạm Minh Đức",
                Email = "duc.pham@gmail.com",
                Phone = "0901234567",
                ResumeUrl = "/uploads/sample_cv_pham_minh_duc.pdf"
            };
            db.Candidates.Add(cand4);
        }

        var cand5 = db.Candidates.FirstOrDefault(c => c.Email == "anh.vu@gmail.com");
        if (cand5 is null)
        {
            cand5 = new Candidate
            {
                FullName = "Vũ Tuấn Anh",
                Email = "anh.vu@gmail.com",
                Phone = "0944556677",
                ResumeUrl = "/uploads/sample_cv_vu_tuan_anh.pdf"
            };
            db.Candidates.Add(cand5);
        }

        var cand6 = db.Candidates.FirstOrDefault(c => c.Email == "trang.ngo@gmail.com");
        if (cand6 is null)
        {
            cand6 = new Candidate
            {
                FullName = "Ngô Thu Trang",
                Email = "trang.ngo@gmail.com",
                Phone = "0966778899",
                ResumeUrl = "/uploads/sample_cv_ngo_thu_trang.pdf"
            };
            db.Candidates.Add(cand6);
        }
        db.SaveChanges();

        // Seed Sample Applications for each company if they have none
        var allJobs = db.Jobs.ToList();
        foreach (var j in allJobs)
        {
            if (!db.Applications.Any(a => a.JobId == j.Id))
            {
                Candidate chosenCand = cand1;
                string cover = "Tôi có nhiều năm kinh nghiệm và rất mong muốn được cống hiến cho công ty.";
                if (j.CompanyName.Contains("FPT"))
                {
                    chosenCand = (j.Title.Contains("Flutter")) ? cand2 : cand1;
                    cover = "Tôi có kinh nghiệm chuyên sâu về công nghệ được yêu cầu và mong muốn gia nhập đội ngũ FPT.";
                }
                else if (j.CompanyName.Contains("VNG"))
                {
                    chosenCand = cand3;
                    cover = "Tôi đã theo dõi các sản phẩm của VNG từ lâu và tự tin sẽ đóng góp giá trị cao cho dự án.";
                }
                else if (j.CompanyName.Contains("VinAI"))
                {
                    chosenCand = cand4;
                    cover = "Tôi có nền tảng toán học và kinh nghiệm nghiên cứu mô hình AI/LLM, mong muốn gia nhập VinAI.";
                }
                else if (j.CompanyName.Contains("ABC"))
                {
                    chosenCand = cand5;
                    cover = "Tôi từng vận hành hệ thống hạ tầng Kubernetes và CI/CD trên AWS cho startup công nghệ.";
                }
                else if (j.CompanyName.Contains("XYZ"))
                {
                    chosenCand = cand6;
                    cover = "Tôi có kinh nghiệm xây dựng ứng dụng web hiện đại với React, TypeScript và tối ưu hiệu năng.";
                }

                db.Applications.Add(new Application
                {
                    JobId = j.Id,
                    CandidateId = chosenCand.Id,
                    CoverLetter = cover,
                    ResumeUrl = chosenCand.ResumeUrl,
                    Status = ApplicationStatus.Submitted,
                    AppliedAt = DateTime.UtcNow.AddHours(-12)
                });
            }
        }
        db.SaveChanges();
    }

    private static void EnsureDiverseJobTypes(AppDbContext db, JobCategory catSoftware, JobCategory catDesign, JobCategory catMarketing, JobCategory catAi)
    {
        var fpt = db.Companies.FirstOrDefault(c => c.Name.Contains("FPT")) ?? db.Companies.First();
        var vng = db.Companies.FirstOrDefault(c => c.Name.Contains("VNG")) ?? db.Companies.First();
        var vinAi = db.Companies.FirstOrDefault(c => c.Name.Contains("VinAI")) ?? db.Companies.First();
        var abc = db.Companies.FirstOrDefault(c => c.Name.Contains("ABC")) ?? db.Companies.First();
        var xyz = db.Companies.FirstOrDefault(c => c.Name.Contains("XYZ")) ?? db.Companies.First();

        var newJobs = new List<Job>();

        // 1. Part-time (Bán thời gian)
        if (!db.Jobs.Any(j => j.JobType.Contains("Part") || j.JobType.Contains("Bán thời gian")))
        {
            newJobs.Add(new Job
            {
                Title = "Lập trình viên Frontend WordPress & React (Bán thời gian)",
                Description = "Tham gia bảo trì và nâng cấp các dự án website thương mại điện tử, landing page bằng React và WordPress. Thời gian làm việc linh động theo ca hoặc buổi tối.",
                Requirements = "Có kiến thức về HTML5/CSS3, JavaScript, React cơ bản. Biết làm việc với Git và REST API.",
                Benefits = "Mức lương 8 - 12 triệu/tháng theo khối lượng công việc, làm việc bán thời gian linh hoạt không gò bó.",
                Salary = 10000000m,
                SalaryMin = 8000000m,
                SalaryMax = 12000000m,
                CompanyName = xyz.Name,
                CompanyId = xyz.Id,
                Location = "TP.HCM",
                JobType = "Bán thời gian",
                ExperienceLevel = "1 - 2 năm kinh nghiệm",
                CategoryId = catSoftware.Id,
                Deadline = DateTime.UtcNow.AddDays(30),
                CreatedAt = DateTime.UtcNow.AddDays(-2),
                IsActive = true
            });

            newJobs.Add(new Job
            {
                Title = "Cộng tác viên Content & Social Media Marketing (Bán thời gian)",
                Description = "Sáng tạo nội dung bài viết, kịch bản video TikTok và quản trị fanpage truyền thông cho sản phẩm công nghệ.",
                Requirements = "Kỹ năng viết lách tốt, nhạy bén với xu hướng mạng xã hội, biết sử dụng Canva hoặc Photoshop cơ bản.",
                Benefits = "Thu nhập 6 - 9 triệu/tháng + thưởng KPI theo độ viral, hỗ trợ dấu mộc thực tập nếu cần.",
                Salary = 7500000m,
                SalaryMin = 6000000m,
                SalaryMax = 9000000m,
                CompanyName = vng.Name,
                CompanyId = vng.Id,
                Location = "Hà Nội",
                JobType = "Bán thời gian",
                ExperienceLevel = "Dưới 1 năm",
                CategoryId = catMarketing.Id,
                Deadline = DateTime.UtcNow.AddDays(25),
                CreatedAt = DateTime.UtcNow.AddDays(-1),
                IsActive = true
            });
        }

        // 2. Remote (Làm việc từ xa)
        if (!db.Jobs.Any(j => j.JobType.Contains("Remote") || j.Location.Contains("Remote")))
        {
            newJobs.Add(new Job
            {
                Title = "Senior Golang & Distributed Cloud Engineer (Remote 100%)",
                Description = "Thiết kế kiến trúc hệ thống phân tán xử lý hàng triệu requests/giây. Làm việc hoàn toàn từ xa với đội ngũ chuyên gia toàn cầu.",
                Requirements = "Tối thiểu 3 năm kinh nghiệm với Golang hoặc C++, am hiểu Kafka, Redis, Docker, Microservices.",
                Benefits = "Mức thu nhập hấp dẫn 35 - 55 triệu VNĐ, hỗ trợ 100% trang thiết bị làm việc tại nhà, phụ cấp internet.",
                Salary = 45000000m,
                SalaryMin = 35000000m,
                SalaryMax = 55000000m,
                CompanyName = vinAi.Name,
                CompanyId = vinAi.Id,
                Location = "Remote",
                JobType = "Remote",
                ExperienceLevel = "Senior (3+ năm)",
                CategoryId = catSoftware.Id,
                Deadline = DateTime.UtcNow.AddDays(40),
                CreatedAt = DateTime.UtcNow.AddDays(-3),
                IsActive = true
            });

            newJobs.Add(new Job
            {
                Title = "UI/UX Product Designer & Design System (Remote toàn quốc)",
                Description = "Thiết kế giao diện ứng dụng web & mobile app, xây dựng component library và tối ưu trải nghiệm người dùng.",
                Requirements = "Thành thạo Figma, Auto Layout, Component System, có portfolio dự án thực tế.",
                Benefits = "Lương 22 - 35 triệu, làm việc tự do tại bất kỳ đâu, review lương 2 lần/năm.",
                Salary = 28000000m,
                SalaryMin = 22000000m,
                SalaryMax = 35000000m,
                CompanyName = vng.Name,
                CompanyId = vng.Id,
                Location = "Remote",
                JobType = "Remote",
                ExperienceLevel = "Middle (2+ năm)",
                CategoryId = catDesign.Id,
                Deadline = DateTime.UtcNow.AddDays(30),
                CreatedAt = DateTime.UtcNow.AddDays(-2),
                IsActive = true
            });
        }

        // 3. Hybrid (Linh hoạt kết hợp)
        if (!db.Jobs.Any(j => j.JobType.Contains("Hybrid")))
        {
            newJobs.Add(new Job
            {
                Title = "DevOps & Cloud Systems Architect (Hybrid linh hoạt)",
                Description = "Vận hành hệ thống CI/CD, hạ tầng Kubernetes trên AWS, làm việc 2 ngày/tuần tại văn phòng và 3 ngày tại nhà.",
                Requirements = "Kinh nghiệm với AWS, Kubernetes, Terraform, Docker, giám sát Prometheus/Grafana.",
                Benefits = "Lương 30 - 48 triệu, thưởng quý theo dự án, làm việc Hybrid linh hoạt, cung cấp laptop xịn.",
                Salary = 38000000m,
                SalaryMin = 30000000m,
                SalaryMax = 48000000m,
                CompanyName = abc.Name,
                CompanyId = abc.Id,
                Location = "Hà Nội",
                JobType = "Hybrid",
                ExperienceLevel = "Senior (3+ năm)",
                CategoryId = catSoftware.Id,
                Deadline = DateTime.UtcNow.AddDays(45),
                CreatedAt = DateTime.UtcNow.AddDays(-4),
                IsActive = true
            });

            newJobs.Add(new Job
            {
                Title = "Chuyên viên Phân tích Nghiệp vụ (Business Analyst - Hybrid)",
                Description = "Khảo sát và phân tích yêu cầu phần mềm của khách hàng doanh nghiệp, viết tài liệu BRD/SRS và làm việc với team Dev.",
                Requirements = "Tối thiểu 2 năm kinh nghiệm BA phần mềm, kỹ năng giao tiếp và mô hình hóa BPMN tốt.",
                Benefits = "Lương 20 - 32 triệu, chế độ Hybrid 2 ngày Remote/tuần, môi trường làm việc trẻ trung năng động.",
                Salary = 26000000m,
                SalaryMin = 20000000m,
                SalaryMax = 32000000m,
                CompanyName = fpt.Name,
                CompanyId = fpt.Id,
                Location = "Đà Nẵng",
                JobType = "Hybrid",
                ExperienceLevel = "Middle (2+ năm)",
                CategoryId = catSoftware.Id,
                Deadline = DateTime.UtcNow.AddDays(35),
                CreatedAt = DateTime.UtcNow.AddDays(-2),
                IsActive = true
            });
        }

        // 4. Internship (Thực tập sinh)
        if (!db.Jobs.Any(j => j.JobType.Contains("Intern") || j.JobType.Contains("Thực tập")))
        {
            newJobs.Add(new Job
            {
                Title = "Thực tập sinh Lập trình .NET Core & SQL (Có trợ cấp hàng tháng)",
                Description = "Được tham gia dự án thực tế của công ty, được Senior Developer mentor 1-1 về ASP.NET Core Web API, Entity Framework và Clean Architecture.",
                Requirements = "Sinh viên năm cuối hoặc mới tốt nghiệp ngành CNTT, nắm chắc C#, OOP và cơ sở dữ liệu SQL Server. Tinh thần ham học hỏi.",
                Benefits = "Trợ cấp thực tập 4 - 7 triệu/tháng, đóng dấu mộc thực tập chuẩn, cơ hội ký hợp đồng chính thức sau 3 tháng.",
                Salary = 5500000m,
                SalaryMin = 4000000m,
                SalaryMax = 7000000m,
                CompanyName = fpt.Name,
                CompanyId = fpt.Id,
                Location = "Hà Nội",
                JobType = "Thực tập sinh",
                ExperienceLevel = "Không yêu cầu kinh nghiệm",
                CategoryId = catSoftware.Id,
                Deadline = DateTime.UtcNow.AddDays(60),
                CreatedAt = DateTime.UtcNow.AddDays(-1),
                IsActive = true
            });

            newJobs.Add(new Job
            {
                Title = "Thực tập sinh Frontend ReactJS / TypeScript (Đào tạo lên chính thức)",
                Description = "Tham gia xây dựng giao diện ứng dụng web cho khách hàng với React, TypeScript và TailwindCSS dưới sự hướng dẫn của Tech Lead.",
                Requirements = "Hiểu biết về HTML/CSS/JavaScript, React cơ bản, sẵn sàng làm việc toàn thời gian hoặc tối thiểu 4 ngày/tuần.",
                Benefits = "Trợ cấp 4 - 6 triệu/tháng, miễn phí cơm trưa, teambuilding hàng tháng, đào tạo kỹ năng chuyên nghiệp.",
                Salary = 5000000m,
                SalaryMin = 4000000m,
                SalaryMax = 6000000m,
                CompanyName = xyz.Name,
                CompanyId = xyz.Id,
                Location = "TP.HCM",
                JobType = "Thực tập sinh",
                ExperienceLevel = "Dành cho sinh viên",
                CategoryId = catSoftware.Id,
                Deadline = DateTime.UtcNow.AddDays(45),
                CreatedAt = DateTime.UtcNow.AddDays(-1),
                IsActive = true
            });
        }

        if (newJobs.Count > 0)
        {
            db.Jobs.AddRange(newJobs);
            db.SaveChanges();
        }

        // Link JobSkills for all diverse jobs
        var skills = db.Skills.ToList();
        var skReact = skills.FirstOrDefault(s => s.Name == "React" || s.Name == "ReactJS");
        var skJs = skills.FirstOrDefault(s => s.Name == "JavaScript");
        var skFigma = skills.FirstOrDefault(s => s.Name == "Figma");
        var skSeo = skills.FirstOrDefault(s => s.Name == "SEO");
        var skDocker = skills.FirstOrDefault(s => s.Name == "Docker");
        var skAws = skills.FirstOrDefault(s => s.Name == "AWS");
        var skDevOps = skills.FirstOrDefault(s => s.Name == "DevOps");
        var skSql = skills.FirstOrDefault(s => s.Name == "SQL Server" || s.Name == "SQL");
        var skCSharp = skills.FirstOrDefault(s => s.Name == "C#");
        var skTs = skills.FirstOrDefault(s => s.Name == "TypeScript");
        var skRest = skills.FirstOrDefault(s => s.Name == "REST API");

        var diverseJobs = db.Jobs.Where(j => j.JobType == "Bán thời gian" || j.JobType == "Remote" || j.JobType == "Hybrid" || j.JobType == "Thực tập sinh").ToList();
        foreach (var j in diverseJobs)
        {
            if (!db.JobSkills.Any(js => js.JobId == j.Id))
            {
                if (j.JobType == "Bán thời gian")
                {
                    if (j.Title.Contains("Frontend") && skReact != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skReact.Id });
                    if (j.Title.Contains("Frontend") && skJs != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skJs.Id });
                    if (j.Title.Contains("Marketing") && skFigma != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skFigma.Id });
                    if (j.Title.Contains("Marketing") && skSeo != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skSeo.Id });
                }
                else if (j.JobType == "Remote")
                {
                    if (j.Title.Contains("Golang") && skDocker != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skDocker.Id });
                    if (j.Title.Contains("Golang") && skAws != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skAws.Id });
                    if (j.Title.Contains("UI/UX") && skFigma != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skFigma.Id });
                }
                else if (j.JobType == "Hybrid")
                {
                    if (j.Title.Contains("DevOps") && skDevOps != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skDevOps.Id });
                    if (j.Title.Contains("DevOps") && skDocker != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skDocker.Id });
                    if (j.Title.Contains("Business Analyst") && skSql != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skSql.Id });
                    if (j.Title.Contains("Business Analyst") && skRest != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skRest.Id });
                }
                else if (j.JobType == "Thực tập sinh")
                {
                    if (j.Title.Contains(".NET") && skCSharp != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skCSharp.Id });
                    if (j.Title.Contains(".NET") && skSql != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skSql.Id });
                    if (j.Title.Contains("React") && skReact != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skReact.Id });
                    if (j.Title.Contains("React") && skTs != null) db.JobSkills.Add(new JobSkill { JobId = j.Id, SkillId = skTs.Id });
                }
            }
        }
        db.SaveChanges();

        // Ensure at least 10 featured/boosted jobs exist for the 10 Featured Ads showcase
        var boostedCount = db.Jobs.Count(j => j.IsBoosted && j.IsActive && j.ApprovalStatus == "Approved");
        if (boostedCount < 10)
        {
            var topCandidates = db.Jobs
                .Where(j => !j.IsBoosted && j.IsActive && j.ApprovalStatus == "Approved")
                .OrderByDescending(j => j.SalaryMax ?? j.Salary)
                .ThenByDescending(j => j.Id)
                .Take(10 - boostedCount)
                .ToList();
            foreach (var job in topCandidates)
            {
                job.IsBoosted = true;
            }
            if (topCandidates.Count > 0) db.SaveChanges();
        }
    }
}
