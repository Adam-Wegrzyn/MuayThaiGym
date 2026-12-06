using GymDesk.Domain.Common;

namespace GymDesk.Domain.Entities;

public class GymPageSection : Entity
{
    public Guid GymId { get; set; }
    public int SortOrder { get; set; }
    public string TemplateType { get; set; } = "hero";
    public bool IsVisible { get; set; } = true;
    public string Title { get; set; } = "";
    public string TitleTh { get; set; } = "";
    public string Body { get; set; } = "";
    public string BodyTh { get; set; } = "";
    public string SettingsJson { get; set; } = "{}";
    public List<GymPageImage> Images { get; set; } = [];
}

public class GymPageImage : Entity
{
    public Guid GymId { get; set; }
    public Guid SectionId { get; set; }
    public int SortOrder { get; set; }
    public string BlobUrl { get; set; } = "";
    public double FocusX { get; set; } = 50;
    public double FocusY { get; set; } = 50;
    public string AltText { get; set; } = "";
}

public class GymReview : Entity
{
    public Guid GymId { get; set; }
    public string Quote { get; set; } = "";
    public string QuoteTh { get; set; } = "";
    public string Author { get; set; } = "";
    public int SortOrder { get; set; }
}
