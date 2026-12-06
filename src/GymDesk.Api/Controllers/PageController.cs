using GymDesk.Application;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymDesk.Api.Controllers;

[ApiController]
[Authorize(Roles = "Owner")]
[Route("api/page")]
public class PageController(IPageService pages) : ControllerBase
{
    [HttpGet]
    public Task<PublicPageDto> Get(CancellationToken ct) => pages.EditorAsync(ct);

    [HttpPut("sections/{id:guid}")]
    public Task<PublicPageDto> Save(Guid id, PageSectionWrite request, CancellationToken ct) => pages.SaveSectionAsync(id, request, ct);

    [HttpPost("sections")]
    public Task<PublicPageDto> Add([FromQuery] string template, CancellationToken ct) => pages.AddAsync(template, ct);

    [HttpPost("sections/{id:guid}/move")]
    public Task<PublicPageDto> Move(Guid id, [FromQuery] int direction, CancellationToken ct) => pages.MoveAsync(id, direction, ct);

    [HttpPost("sections/{id:guid}/images")]
    [RequestSizeLimit(8_000_000)]
    public async Task<PageImageDto> AddImage(Guid id, IFormFile file, [FromForm] string? alt, CancellationToken ct)
    {
        await using var stream = file.OpenReadStream();
        return await pages.AddImageAsync(id, stream, file.FileName, file.ContentType, alt, ct);
    }

    [HttpPost("images/{id:guid}")]
    [RequestSizeLimit(8_000_000)]
    public async Task<PageImageDto> Replace(Guid id, IFormFile file, CancellationToken ct)
    {
        await using var stream = file.OpenReadStream();
        return await pages.ReplaceImageAsync(id, stream, file.FileName, file.ContentType, ct);
    }

    [HttpPut("images/{id:guid}")]
    public async Task<IActionResult> Focus(Guid id, ImageFocusWrite request, CancellationToken ct)
    {
        await pages.FocusAsync(id, request.FocusX, request.FocusY, request.AltText, ct);
        return NoContent();
    }

    [HttpPut("trust")]
    public async Task<IActionResult> Trust(PageTrustWrite request, CancellationToken ct)
    {
        await pages.SaveTrustAsync(request, ct);
        return NoContent();
    }
}

public record ImageFocusWrite(double FocusX, double FocusY, string? AltText);

[ApiController]
[Route("api/public/media")]
public class PublicMediaController(IPageService pages) : ControllerBase
{
    [HttpGet("{key}")]
    public async Task<IActionResult> Get(string key, CancellationToken ct)
    {
        var opened = await pages.OpenMediaAsync(key, ct);
        return opened is null ? NotFound() : File(opened.Value.Stream, opened.Value.Type);
    }
}
