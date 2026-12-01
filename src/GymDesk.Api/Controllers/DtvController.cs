using GymDesk.Application;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymDesk.Api.Controllers;

[ApiController]
[Route("api/public/{slug}/dtv")]
public class PublicDtvController(IDtvService dtv) : ControllerBase
{
    [HttpGet]
    public Task<DtvPublicDto> Get(string slug, CancellationToken ct) => dtv.PublicAsync(slug, ct);

    [HttpPost("start")]
    public async Task<IActionResult> Start(string slug, [FromQuery] string? src, CancellationToken ct)
    {
        await dtv.StartAsync(slug, string.IsNullOrWhiteSpace(src) ? Request.Query["src"].ToString() : src, ct);
        return NoContent();
    }

    [HttpPost("applications")]
    public Task<DtvCreatedDto> Submit(string slug, DtvIntakeRequest request, CancellationToken ct)
    {
        var source = string.IsNullOrWhiteSpace(request.Source) ? Request.Query["src"].ToString() : request.Source;
        return dtv.SubmitAsync(slug, request with { Source = source }, ct);
    }

    [HttpPost("applications/{id:guid}/passport")]
    public async Task<IActionResult> Passport(string slug, Guid id, IFormFile file, CancellationToken ct)
    {
        await using var stream = file.OpenReadStream();
        await dtv.AttachPassportAsync(slug, id, stream, file.FileName, file.ContentType, ct);
        return NoContent();
    }

    [HttpGet("status/{token}")]
    public Task<DtvDetailDto> Status(string slug, string token, CancellationToken ct) => dtv.PublicStatusAsync(slug, token, ct);

    [HttpPost("status/{token}/report")]
    public Task<DtvDetailDto> Report(string slug, string token, DtvStudentReport request, CancellationToken ct) =>
        dtv.StudentReportAsync(slug, token, request.Status, ct);

    [HttpGet("status/{token}/documents/{id:guid}")]
    public async Task<IActionResult> Document(string slug, string token, Guid id, CancellationToken ct)
    {
        var file = await dtv.DownloadForStudentAsync(slug, token, id, ct);
        return file is null ? NotFound() : File(file.Value.Bytes, "application/pdf", file.Value.FileName);
    }
}

[ApiController]
[Authorize(Policy = "Staff")]
[Route("api/dtv")]
public class DtvController(IDtvService dtv) : ControllerBase
{
    [HttpGet("settings")]
    public Task<DtvSettingsDto> Settings(CancellationToken ct) => dtv.SettingsAsync(ct);

    [HttpPut("settings")]
    public Task<DtvSettingsDto> Save(DtvSettingsUpdate request, CancellationToken ct) => dtv.SaveSettingsAsync(request, ct);

    [HttpGet("summary")]
    public Task<DtvSummaryDto> Summary(CancellationToken ct) => dtv.SummaryAsync(ct);

    [HttpGet("applications")]
    public Task<List<DtvListItemDto>> List([FromQuery] string? status, CancellationToken ct) => dtv.ListAsync(status, ct);

    [HttpGet("applications/{id:guid}")]
    public Task<DtvDetailDto> Get(Guid id, CancellationToken ct) => dtv.GetAsync(id, ct);

    [HttpPost("applications/{id:guid}/status")]
    public Task<DtvDetailDto> Status(Guid id, DtvStatusChange request, CancellationToken ct) => dtv.ChangeStatusAsync(id, request.Status, request.Note, ct);

    [HttpPost("applications/{id:guid}/issue")]
    public Task<DtvDetailDto> Issue(Guid id, CancellationToken ct) => dtv.IssueAsync(id, ct);

    [HttpDelete("applications/{id:guid}/passport")]
    public async Task<IActionResult> DeletePassport(Guid id, CancellationToken ct)
    {
        await dtv.DeletePassportAsync(id, ct);
        return NoContent();
    }

    [HttpGet("documents/{id:guid}")]
    public async Task<IActionResult> Document(Guid id, CancellationToken ct)
    {
        var file = await dtv.DownloadOwnedAsync(id, ct);
        return file is null ? NotFound() : File(file.Value.Bytes, "application/pdf", file.Value.FileName);
    }
}

[ApiController]
[Authorize]
[Route("api/platform/dtv-checklist")]
public class DtvChecklistController(IDtvService dtv) : ControllerBase
{
    [HttpGet]
    public Task<List<DtvChecklistDto>> List(CancellationToken ct) => dtv.ChecklistAsync(ct);

    [HttpPut("{id:guid}")]
    public Task<DtvChecklistDto> Save(Guid id, DtvChecklistUpdate request, CancellationToken ct) => dtv.SaveChecklistAsync(id, request, ct);
}
