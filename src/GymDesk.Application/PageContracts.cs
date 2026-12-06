namespace GymDesk.Application;

public record PageImageDto(Guid Id, int Order, string Url, double FocusX, double FocusY, string AltText);

public record PageSectionDto(
    Guid Id,
    int Order,
    string TemplateType,
    bool IsVisible,
    string Title,
    string TitleTh,
    string Body,
    string BodyTh,
    string SettingsJson,
    List<PageImageDto> Images);

public record ReviewDto(Guid Id, string Quote, string QuoteTh, string Author);

public record PublicPageDto(
    string Name,
    string Slug,
    bool SatCertified,
    bool DtvOffered,
    string? RefundEn,
    string? RefundTh,
    List<ReviewDto> Reviews,
    List<PageSectionDto> Sections);

public record PageSectionWrite(string? TemplateType, bool IsVisible, string? Title, string? TitleTh, string? Body, string? BodyTh, string? SettingsJson);

public record ReviewWrite(string? Quote, string? QuoteTh, string? Author);

public record PageTrustWrite(string? RefundEn, string? RefundTh, List<ReviewWrite> Reviews);

public interface IPageService
{
    Task<PublicPageDto> PublicAsync(string slug, CancellationToken ct);
    Task<PublicPageDto> EditorAsync(CancellationToken ct);
    Task<PublicPageDto> SaveSectionAsync(Guid id, PageSectionWrite request, CancellationToken ct);
    Task<PublicPageDto> AddAsync(string template, CancellationToken ct);
    Task<PublicPageDto> MoveAsync(Guid id, int direction, CancellationToken ct);
    Task<PageImageDto> AddImageAsync(Guid sectionId, Stream content, string fileName, string contentType, string? alt, CancellationToken ct);
    Task<PageImageDto> ReplaceImageAsync(Guid imageId, Stream content, string fileName, string contentType, CancellationToken ct);
    Task FocusAsync(Guid imageId, double focusX, double focusY, string? alt, CancellationToken ct);
    Task SaveTrustAsync(PageTrustWrite request, CancellationToken ct);
    Task<(Stream Stream, string Type)?> OpenMediaAsync(string key, CancellationToken ct);
}
