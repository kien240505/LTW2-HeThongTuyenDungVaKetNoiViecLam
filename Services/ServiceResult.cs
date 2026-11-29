namespace JobApi.Services;

public sealed class ServiceResult<T>
{
    public T? Data { get; init; }

    public string? Error { get; init; }

    public bool NotFound { get; init; }

    public bool IsMissing => NotFound;

    public bool IsSuccess => Error is null && !NotFound;

    public static ServiceResult<T> Success(T data) => new() { Data = data };

    public static ServiceResult<T> Failure(string error) => new() { Error = error };

    public static ServiceResult<T> Missing() => new() { NotFound = true };
}
