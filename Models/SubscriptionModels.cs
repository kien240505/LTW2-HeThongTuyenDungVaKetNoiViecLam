using System.ComponentModel.DataAnnotations;

namespace JobApi.Models;

public class SubscriptionPlan
{
    public int Id { get; set; }

    [Required, MaxLength(30)]
    public string Code { get; set; } = "Free"; // Free | Pro | Enterprise

    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public decimal PriceMonthly { get; set; }

    public int MaxActiveJobs { get; set; } // -1 = Unlimited

    public int MaxSeats { get; set; } // -1 = Unlimited

    public int MonthlyCvCredits { get; set; }

    public int MonthlyBoosts { get; set; }

    public int MonthlyAiQuota { get; set; }

    [MaxLength(500)]
    public string Description { get; set; } = string.Empty;
}

public class CompanySubscription
{
    public int Id { get; set; }

    public int CompanyId { get; set; }

    [Required, MaxLength(30)]
    public string PlanCode { get; set; } = "Free";

    public int CvCreditsRemaining { get; set; } = 5;

    public int BoostsRemaining { get; set; } = 0;

    public int AiQuotaRemaining { get; set; } = 5;

    [MaxLength(2000)]
    public string? TeamSeatsJson { get; set; }

    public DateTime StartedAt { get; set; } = DateTime.UtcNow;

    public DateTime? ExpiresAt { get; set; }
}

public class UnlockedCandidate
{
    public int Id { get; set; }

    public int CompanyId { get; set; }

    public int CandidateProfileId { get; set; }

    public DateTime UnlockedAt { get; set; } = DateTime.UtcNow;
}

public class PaymentTransaction
{
    public int Id { get; set; }

    public int CompanyId { get; set; }

    [MaxLength(200)]
    public string CompanyName { get; set; } = string.Empty;

    [Required, MaxLength(50)]
    public string TransactionCode { get; set; } = string.Empty;

    [Required, MaxLength(50)]
    public string PlanCode { get; set; } = string.Empty;

    [MaxLength(150)]
    public string PlanName { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    [Required, MaxLength(50)]
    public string PaymentMethod { get; set; } = "VietQR"; // VietQR | MoMo | VNPay

    [Required, MaxLength(30)]
    public string Status { get; set; } = "Completed"; // Pending | Completed | Failed

    [MaxLength(500)]
    public string? Note { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? PaidAt { get; set; }
}
