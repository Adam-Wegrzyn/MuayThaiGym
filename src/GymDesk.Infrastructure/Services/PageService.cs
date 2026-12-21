namespace GymDesk.Infrastructure.Services;

public sealed class PageService(GymOps ops, IFileStorage files) : IPageService
{
    public async Task<PublicPageDto> PublicAsync(string slug, CancellationToken ct)
    {
        var gym = await GymAsync(slug, ct);
        await EnsureAsync(gym, ct);
        return await BuildAsync(gym, false, ct);
    }

    public async Task<PublicPageDto> EditorAsync(CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        await EnsureAsync(gym, ct);
        return await BuildAsync(gym, true, ct);
    }

    public async Task<PublicPageDto> SaveSectionAsync(Guid id, PageSectionWrite request, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var section = await OwnAsync(gym.Id, id, ct);
        if (!string.IsNullOrWhiteSpace(request.TemplateType))
        {
            if (!PageTemplates.Known(request.TemplateType))
                throw new AppException("invalid_value", "Unknown section.");
            section.TemplateType = request.TemplateType;
        }
        section.IsVisible = request.IsVisible;
        section.Title = Clip(request.Title, 80);
        section.TitleTh = Clip(request.TitleTh, 80);
        section.Body = Clip(request.Body, 400);
        section.BodyTh = Clip(request.BodyTh, 400);
        section.SettingsJson = string.IsNullOrWhiteSpace(request.SettingsJson) ? "{}" : request.SettingsJson;
        await ops.Db.SaveChangesAsync(ct);
        return await BuildAsync(gym, true, ct);
    }

    public async Task<PublicPageDto> AddAsync(string template, CancellationToken ct)
    {
        ops.RequireOwner();
        if (!PageTemplates.Known(template))
            throw new AppException("invalid_value", "Unknown section.");
        var gym = await ops.RequireGymAsync(ct);
        var order = await ops.Db.PageSections.Where(s => s.GymId == gym.Id).Select(s => (int?)s.SortOrder).MaxAsync(ct) ?? 0;
        ops.Db.PageSections.Add(Blank(gym.Id, template, order + 1));
        await ops.Db.SaveChangesAsync(ct);
        return await BuildAsync(gym, true, ct);
    }

    public async Task<PublicPageDto> MoveAsync(Guid id, int direction, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var rows = await ops.Db.PageSections.Where(s => s.GymId == gym.Id).OrderBy(s => s.SortOrder).ToListAsync(ct);
        var ordered = PageTemplates.Move(rows.Select(s => s.Id.ToString()).ToList(), id.ToString(), direction);
        for (var i = 0; i < ordered.Count; i++)
            rows.First(s => s.Id.ToString() == ordered[i]).SortOrder = i + 1;
        await ops.Db.SaveChangesAsync(ct);
        return await BuildAsync(gym, true, ct);
    }

    public async Task<PageImageDto> AddImageAsync(Guid sectionId, Stream content, string fileName, string contentType, string? alt, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var section = await OwnAsync(gym.Id, sectionId, ct);
        var count = await ops.Db.PageImages.CountAsync(i => i.SectionId == section.Id, ct);
        var max = section.TemplateType == "gallery" ? 12 : section.TemplateType == "hero" ? 3 : 12;
        if (count >= max)
            throw new AppException("invalid_file", "This section is full.");
        var stored = await files.SaveAsync(content, fileName, contentType, ct);
        var image = new GymPageImage
        {
            GymId = gym.Id, SectionId = section.Id, SortOrder = count + 1, BlobUrl = stored.Key, AltText = Clip(alt, 140)
        };
        ops.Db.PageImages.Add(image);
        await ops.Db.SaveChangesAsync(ct);
        return MapImage(image);
    }

    public async Task<PageImageDto> ReplaceImageAsync(Guid imageId, Stream content, string fileName, string contentType, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var image = await ops.Db.PageImages.FirstOrDefaultAsync(i => i.Id == imageId && i.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Photo not found.", 404);
        var stored = await files.SaveAsync(content, fileName, contentType, ct);
        image.BlobUrl = stored.Key;
        await ops.Db.SaveChangesAsync(ct);
        return MapImage(image);
    }

    public async Task FocusAsync(Guid imageId, double focusX, double focusY, string? alt, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var image = await ops.Db.PageImages.FirstOrDefaultAsync(i => i.Id == imageId && i.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Photo not found.", 404);
        image.FocusX = Math.Clamp(focusX, 0, 100);
        image.FocusY = Math.Clamp(focusY, 0, 100);
        if (alt is not null) image.AltText = Clip(alt, 140);
        await ops.Db.SaveChangesAsync(ct);
    }

    public async Task SaveTrustAsync(PageTrustWrite request, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        gym.PublicRefundEn = Clip(request.RefundEn, 400);
        gym.PublicRefundTh = Clip(request.RefundTh, 400);
        var old = await ops.Db.Reviews.Where(r => r.GymId == gym.Id).ToListAsync(ct);
        ops.Db.Reviews.RemoveRange(old);
        var order = 1;
        foreach (var quote in request.Reviews.Take(8))
        {
            if (string.IsNullOrWhiteSpace(quote.Quote) && string.IsNullOrWhiteSpace(quote.QuoteTh)) continue;
            ops.Db.Reviews.Add(new GymReview
            {
                GymId = gym.Id, Quote = Clip(quote.Quote, 240), QuoteTh = Clip(quote.QuoteTh, 240),
                Author = Clip(quote.Author, 60), SortOrder = order++
            });
        }
        await ops.Db.SaveChangesAsync(ct);
    }

    public async Task<(Stream Stream, string Type)?> OpenMediaAsync(string key, CancellationToken ct)
    {
        if (!await ops.Db.PageImages.AnyAsync(i => i.BlobUrl == key, ct))
            return null;
        var opened = await files.OpenReadAsync(key, ct);
        return opened is null ? null : (opened.Value.Stream, opened.Value.ContentType);
    }

    private async Task EnsureAsync(Gym gym, CancellationToken ct)
    {
        if (await ops.Db.PageSections.AnyAsync(s => s.GymId == gym.Id, ct))
        {
            await FillStarterPhotosAsync(gym, ct);
            return;
        }
        var starter = new (string Type, string Title, string TitleTh, string Body, string BodyTh, string Json)[]
        {
            ("hero", "Train Muay Thai in Bangkok", "ฝึกมวยไทยในกรุงเทพฯ", "Small classes. A bed if you want to stay.", "คลาสไม่ใหญ่ มีที่พักถ้าอยากอยู่", """{"chips":["Beginners welcome","Morning and afternoon","Stay on site"],"chipsTh":["มือใหม่มาได้","เช้าและบ่าย","พักในค่าย"]}"""),
            ("split", "A neighbourhood gym", "ค่ายในย่านนี้", "Pads, clinch, and a schedule you can read on your phone. Pay when you arrive, or pay now with PromptPay.", "เป้า คลินช์ และตารางที่เปิดบนมือถือ จ่ายตอนมา หรือจ่ายตอนนี้ด้วยพร้อมเพย์", """{"side":"right"}"""),
            ("packages", "Training passes", "แพ็กเกจฝึก", "", "", "{}"),
            ("schedule", "This week", "สัปดาห์นี้", "", "", "{}"),
            ("rooms", "Train and stay", "ฝึกและพัก", "Book a room on its own. The dates you choose are held if the room is free.", "จองห้องแยกจากแพ็กเกจ ถ้าว่างในวันที่เลือก ห้องจะถูกกันไว้", "{}"),
            ("trainers", "Coaches", "ครูฝึก", "", "", "{}"),
            ("gallery", "The gym", "ในค่าย", "", "", "{}"),
            ("dtv", "Destination Thailand Visa", "วีซ่าอยู่ยาว DTV", "The Destination Thailand Visa is a long-stay route some students use while they train. The gym can prepare an enrollment letter, a training schedule, and a receipt. You apply yourself. Thai authorities decide the visa, and this page does not promise an approval.", "วีซ่า DTV เป็นช่องทางอยู่ยาวที่นักเรียนบางคนใช้ระหว่างมาฝึก ค่ายเตรียมหนังสือรับรอง ตารางฝึก และใบเสร็จได้ คุณยื่นเอง หน่วยงานไทยเป็นผู้ตัดสิน และหน้านี้ไม่ได้รับประกันผลวีซ่า", "{}"),
            ("faq", "Questions", "คำถาม", "", "", """{"items":[{"q":"Can I start as a beginner?","a":"Yes. Tell us when you book and the coach will keep the round simple.","qTh":"มือใหม่เริ่มได้ไหม","aTh":"ได้ บอกตอนจอง ครูจะจัดรอบให้เหมาะ"},{"q":"When do I pay?","a":"You can pay now with PromptPay, or pay the gym when you arrive.","qTh":"จ่ายเมื่อไร","aTh":"จ่ายตอนนี้ด้วยพร้อมเพย์ หรือจ่ายที่ค่ายตอนมาถึง"}]}"""),
            ("contact", "Find the gym", "มาค่าย", "", "", """{"hours":"Mon–Sat, classes 07:30 and 16:00","hoursTh":"จันทร์–เสาร์ คลาส 07:30 และ 16:00","whatsapp":""}""")
        };
        var order = 1;
        foreach (var item in starter)
            ops.Db.PageSections.Add(new GymPageSection
            {
                GymId = gym.Id, SortOrder = order++, TemplateType = item.Type, IsVisible = true,
                Title = item.Title, TitleTh = item.TitleTh, Body = item.Body, BodyTh = item.BodyTh, SettingsJson = item.Json
            });
        await ops.Db.SaveChangesAsync(ct);
        await FillStarterPhotosAsync(gym, ct);
    }

    private async Task FillStarterPhotosAsync(Gym gym, CancellationToken ct)
    {
        if (gym.Slug != "muay-thai-gym")
            return;

        var sections = await ops.Db.PageSections.Include(s => s.Images).Where(s => s.GymId == gym.Id).ToListAsync(ct);
        var added = false;
        foreach (var section in sections)
        {
            if (section.Images.Count > 0 || !StarterPhotos.TryGetValue(section.TemplateType, out var photos))
                continue;
            var order = 1;
            foreach (var photo in photos)
            {
                ops.Db.PageImages.Add(new GymPageImage
                {
                    GymId = gym.Id,
                    SectionId = section.Id,
                    SortOrder = order++,
                    BlobUrl = photo.Url,
                    FocusX = photo.FocusX,
                    FocusY = photo.FocusY,
                    AltText = photo.Alt
                });
                added = true;
            }
        }
        if (added)
            await ops.Db.SaveChangesAsync(ct);
    }

    private static readonly Dictionary<string, (string Url, double FocusX, double FocusY, string Alt)[]> StarterPhotos = new()
    {
        ["hero"] = [("/photos/kontong-3.jpg", 48, 46, "The ring at Kontong Muay Thai")],
        ["split"] = [("/photos/kontong-4.jpg", 62, 48, "Pad work at Kontong")],
        ["packages"] =
        [
            ("/photos/kontong-2.jpg", 50, 40, "Training in the Kontong ring"),
            ("/photos/kontong-4.jpg", 62, 48, "Pad work at Kontong"),
            ("/photos/kontong-1.jpg", 40, 42, "Class on the mats"),
            ("/photos/kontong-5.jpg", 50, 46, "Kontong ring"),
            ("/photos/kontong-6.jpg", 50, 55, "Heavy bags at the gym door"),
            ("/photos/kontong-3.jpg", 48, 46, "The gym floor")
        ],
        ["rooms"] =
        [
            ("/photos/room-bungalow.jpg", 72, 78, "Wooden bungalow bedroom"),
            ("/photos/room-private.jpg", 50, 68, "Private room with two beds"),
            ("/photos/room-fan.jpg", 42, 48, "Guest room with a ceiling fan"),
            ("/photos/room-dorm.jpg", 42, 48, "Dorm room with bunk beds")
        ],
        ["trainers"] =
        [
            ("/photos/coach-a.jpg", 50, 16, "Fighter in the gym"),
            ("/photos/knee.jpg", 68, 20, "Coach holding a belly pad"),
            ("/photos/pads-indoor.jpg", 18, 28, "Fighter throwing a kick")
        ],
        ["gallery"] =
        [
            ("/photos/kontong-1.jpg", 40, 42, "Class on the mats"),
            ("/photos/kontong-2.jpg", 50, 40, "Training in the Kontong ring"),
            ("/photos/kontong-3.jpg", 48, 46, "The gym floor and ring"),
            ("/photos/kontong-4.jpg", 62, 48, "Pad work at Kontong"),
            ("/photos/kontong-5.jpg", 50, 46, "Kontong ring"),
            ("/photos/kontong-6.jpg", 50, 55, "Heavy bags at the gym door")
        ],
        ["dtv"] = [("/photos/kontong-5.jpg", 50, 46, "Kontong ring")]
    };

    private async Task<PublicPageDto> BuildAsync(Gym gym, bool owner, CancellationToken ct)
    {
        var sections = await ops.Db.PageSections.Include(s => s.Images).Where(s => s.GymId == gym.Id).OrderBy(s => s.SortOrder).ToListAsync(ct);
        var reviews = await ops.Db.Reviews.Where(r => r.GymId == gym.Id).OrderBy(r => r.SortOrder).ToListAsync(ct);
        var shown = owner ? sections : sections.Where(s => s.IsVisible);
        return new PublicPageDto(
            gym.Name, gym.Slug, gym.SatCertified, gym.OfferDtvPrograms,
            gym.PublicRefundEn, gym.PublicRefundTh,
            reviews.Select(r => new ReviewDto(r.Id, r.Quote, r.QuoteTh, r.Author)).ToList(),
            shown.Select(MapSection).ToList());
    }

    private static PageSectionDto MapSection(GymPageSection section) => new(
        section.Id, section.SortOrder, section.TemplateType, section.IsVisible,
        section.Title, section.TitleTh, section.Body, section.BodyTh, section.SettingsJson,
        section.Images.OrderBy(i => i.SortOrder).Select(MapImage).ToList());

    private static PageImageDto MapImage(GymPageImage image) => new(
        image.Id, image.SortOrder, Url(image.BlobUrl), image.FocusX, image.FocusY, image.AltText);

    private static string Url(string blob) =>
        blob.StartsWith("data:", StringComparison.Ordinal) || blob.StartsWith("http", StringComparison.Ordinal) || blob.StartsWith("/photos/", StringComparison.Ordinal)
            ? blob
            : "/api/public/media/" + blob;

    private async Task<Gym> GymAsync(string slug, CancellationToken ct) =>
        await ops.Db.Gyms.FirstOrDefaultAsync(g => g.Slug == slug && g.IsActive, ct)
        ?? throw new AppException("not_found", "Gym not found.", 404);

    private async Task<GymPageSection> OwnAsync(Guid gymId, Guid id, CancellationToken ct) =>
        await ops.Db.PageSections.Include(s => s.Images).FirstOrDefaultAsync(s => s.Id == id && s.GymId == gymId, ct)
        ?? throw new AppException("not_found", "Section not found.", 404);

    private static GymPageSection Blank(Guid gymId, string type, int order) => new()
    {
        GymId = gymId, SortOrder = order, TemplateType = type, IsVisible = true, SettingsJson = "{}"
    };

    private static string Clip(string? value, int max)
    {
        var text = (value ?? "").Trim();
        return text.Length <= max ? text : text[..max];
    }
}
