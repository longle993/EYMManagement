using EYMManagement.Domain.Catalog;

namespace EYMManagement.Domain.Dashboards;

public sealed class DashboardLayout(Guid id) : CatalogEntity
{
    public Guid Id { get; private set; } = id;
    public string Name { get; private set; } = "";
    public bool Enabled { get; private set; }
    public Guid[] RoleIds { get; private set; } = [];
    public string WidgetsJson { get; private set; } = "[]";
    public long Version { get; private set; }

    public void Revise(string name, bool enabled, Guid[] roleIds, string widgetsJson)
    {
        Name = name;
        Enabled = enabled;
        RoleIds = roleIds;
        WidgetsJson = widgetsJson;
        Version++;
    }
}

public sealed class DashboardArrangement : CatalogEntity
{
    public int Id { get; private set; } = 1;
    public long Version { get; private set; }
    public Guid[] OrderedLayoutIds { get; private set; } = [];
    public Guid? DefaultLayoutId { get; private set; }

    public void Revise(Guid[] orderedLayoutIds, Guid? defaultLayoutId)
    {
        OrderedLayoutIds = orderedLayoutIds;
        DefaultLayoutId = defaultLayoutId;
        Version++;
    }
}

public sealed class DashboardPreference(Guid accountId, Guid layoutId) : CatalogEntity
{
    public Guid AccountId { get; private set; } = accountId;
    public Guid LayoutId { get; private set; } = layoutId;

    public void Select(Guid layoutId) => LayoutId = layoutId;
}
