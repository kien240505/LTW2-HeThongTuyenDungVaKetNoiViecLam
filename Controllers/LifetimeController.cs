using Microsoft.AspNetCore.Mvc;
using JobApi.Services;

namespace JobApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class LifetimeController : ControllerBase
{
    private readonly ITransientService _transient1;
    private readonly ITransientService _transient2;
    private readonly IScopedService _scoped1;
    private readonly IScopedService _scoped2;
    private readonly ISingletonService _singleton1;
    private readonly ISingletonService _singleton2;

    public LifetimeController(
        ITransientService transient1,
        ITransientService transient2,
        IScopedService scoped1,
        IScopedService scoped2,
        ISingletonService singleton1,
        ISingletonService singleton2)
    {
        _transient1 = transient1;
        _transient2 = transient2;
        _scoped1 = scoped1;
        _scoped2 = scoped2;
        _singleton1 = singleton1;
        _singleton2 = singleton2;
    }

    /// <summary>
    /// Minh họa vòng đời của 3 loại Service: Transient, Scoped, Singleton
    /// Gọi 2 lần trong cùng 1 request, in Id ra Console và trả về JSON quan sát
    /// </summary>
    [HttpGet]
    public IActionResult Get()
    {
        // 5. In ra Console để quan sát theo yêu cầu mục 5 bài lab
        Console.WriteLine("\n=================== DEMO SERVICE LIFETIME ===================");
        Console.WriteLine($"[Transient 1]: {_transient1.Id}");
        Console.WriteLine($"[Transient 2]: {_transient2.Id}");
        Console.WriteLine("-> Nhận xét: KHÁC NHAU vì Transient tạo đối tượng mới mỗi lần inject.\n");

        Console.WriteLine($"[Scoped 1]:    {_scoped1.Id}");
        Console.WriteLine($"[Scoped 2]:    {_scoped2.Id}");
        Console.WriteLine("-> Nhận xét: GIỐNG NHAU vì Scoped dùng chung 1 đối tượng trong cùng 1 request.\n");

        Console.WriteLine($"[Singleton 1]: {_singleton1.Id}");
        Console.WriteLine($"[Singleton 2]: {_singleton2.Id}");
        Console.WriteLine("-> Nhận xét: GIỐNG NHAU xuyên suốt toàn bộ ứng dụng.\n");
        Console.WriteLine("=============================================================\n");

        return Ok(new
        {
            Transient = new
            {
                FirstCall = _transient1.Id,
                SecondCall = _transient2.Id,
                IsEqual = _transient1.Id == _transient2.Id,
                Description = "Khác nhau: Mỗi lần inject tạo một instance mới hoàn toàn."
            },
            Scoped = new
            {
                FirstCall = _scoped1.Id,
                SecondCall = _scoped2.Id,
                IsEqual = _scoped1.Id == _scoped2.Id,
                Description = "Giống nhau: Dùng chung một instance trong suốt vòng đời của một HTTP Request."
            },
            Singleton = new
            {
                FirstCall = _singleton1.Id,
                SecondCall = _singleton2.Id,
                IsEqual = _singleton1.Id == _singleton2.Id,
                Description = "Giống nhau: Dùng duy nhất một instance trong toàn bộ thời gian ứng dụng chạy."
            }
        });
    }
}
