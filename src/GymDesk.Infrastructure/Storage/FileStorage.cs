using System.Text.RegularExpressions;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;
using Microsoft.Extensions.Configuration;

namespace GymDesk.Infrastructure.Storage;

public sealed class LocalFileStorage(IConfiguration config) : IFileStorage
{
    private static readonly Regex KeyPattern = new("^[a-f0-9]{32}\\.(jpg|png|webp|pdf)$", RegexOptions.Compiled);

    public async Task<StoredFile> SaveAsync(Stream content, string fileName, string contentType, CancellationToken ct)
    {
        var key = NewKey(fileName);
        var path = PathFor(key);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        await using var file = File.Create(path);
        await content.CopyToAsync(file, ct);
        await File.WriteAllTextAsync(path + ".type", contentType, ct);
        return new StoredFile(key, contentType);
    }

    public Task<(Stream Stream, string ContentType)?> OpenReadAsync(string key, CancellationToken ct)
    {
        if (!KeyPattern.IsMatch(key))
            return Task.FromResult<(Stream, string)?>(null);
        var path = PathFor(key);
        if (!File.Exists(path))
            return Task.FromResult<(Stream, string)?>(null);
        var type = File.Exists(path + ".type") ? File.ReadAllText(path + ".type") : "application/octet-stream";
        Stream stream = File.OpenRead(path);
        return Task.FromResult<(Stream, string)?>((stream, type));
    }

    private string PathFor(string key)
    {
        var root = config["Storage:LocalPath"] ?? "App_Data/files";
        if (!Path.IsPathRooted(root))
            root = Path.Combine(Directory.GetCurrentDirectory(), root);
        return Path.Combine(root, key);
    }

    internal static string NewKey(string fileName)
    {
        var ext = Path.GetExtension(fileName).ToLowerInvariant();
        if (ext is not (".jpg" or ".jpeg" or ".png" or ".webp" or ".pdf"))
            ext = ".jpg";
        if (ext == ".jpeg")
            ext = ".jpg";
        return Guid.NewGuid().ToString("N") + ext;
    }
}

public sealed class AzureBlobFileStorage : IFileStorage
{
    private readonly BlobContainerClient container;

    public AzureBlobFileStorage(IConfiguration config)
    {
        var connection = config["Storage:AzureConnectionString"]
            ?? throw new InvalidOperationException("Storage:AzureConnectionString is required for Azure storage.");
        container = new BlobContainerClient(connection, config["Storage:AzureContainer"] ?? "gymdesk");
    }

    public async Task<StoredFile> SaveAsync(Stream content, string fileName, string contentType, CancellationToken ct)
    {
        await container.CreateIfNotExistsAsync(PublicAccessType.None, cancellationToken: ct);
        var key = LocalFileStorage.NewKey(fileName);
        var blob = container.GetBlobClient(key);
        await blob.UploadAsync(content, new BlobHttpHeaders { ContentType = contentType }, cancellationToken: ct);
        return new StoredFile(key, contentType);
    }

    public async Task<(Stream Stream, string ContentType)?> OpenReadAsync(string key, CancellationToken ct)
    {
        if (key.Contains('/') || key.Contains('\\'))
            return null;
        var blob = container.GetBlobClient(key);
        if (!await blob.ExistsAsync(ct))
            return null;
        var download = await blob.DownloadStreamingAsync(cancellationToken: ct);
        var type = download.Value.Details.ContentType ?? "application/octet-stream";
        return (download.Value.Content, type);
    }
}
