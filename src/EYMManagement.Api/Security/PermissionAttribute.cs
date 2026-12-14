namespace EYMManagement.Api.Security;

[AttributeUsage(AttributeTargets.Method, AllowMultiple = true)]
internal sealed class PermissionAttribute(string function, string action) : Attribute
{
    public string Function { get; } = function;
    public string Action { get; } = action;
}
