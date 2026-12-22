using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using EYMManagement.Application.Catalog;
using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed class LessonScheduleBody
{
    private LessonAttendanceAllowance earlyAttendanceMinutes;
    private LessonAttendanceAllowance lateAttendanceMinutes;

    public required string? Name { get; init; }
    public string? Note { get; init; }
    public required DateOnly? StartDate { get; init; }
    public required DateOnly? EndDate { get; init; }
    public required string?[]? Weekdays { get; init; }

    [JsonConverter(typeof(LessonScheduleTimeConverter))]
    public required TimeOnly? StartTime { get; init; }

    [JsonConverter(typeof(LessonScheduleTimeConverter))]
    public required TimeOnly? EndTime { get; init; }

    [JsonNumberHandling(JsonNumberHandling.Strict)]
    public long? EarlyAttendanceMinutes
    {
        get => earlyAttendanceMinutes.Minutes;
        init => earlyAttendanceMinutes = new LessonAttendanceAllowance(true, value);
    }

    [JsonNumberHandling(JsonNumberHandling.Strict)]
    public long? LateAttendanceMinutes
    {
        get => lateAttendanceMinutes.Minutes;
        init => lateAttendanceMinutes = new LessonAttendanceAllowance(true, value);
    }

    public LessonScheduleInput ToInput() => new(Name, Note, StartDate, EndDate, Weekdays, StartTime, EndTime,
        earlyAttendanceMinutes, lateAttendanceMinutes);
}

internal sealed class LessonScheduleTimeConverter : JsonConverter<TimeOnly?>
{
    public override TimeOnly? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType != JsonTokenType.String)
            throw new JsonException("A lesson time must be a string.");

        var text = reader.GetString()!;
        var format = text.Length switch
        {
            8 => "HH:mm:ss",
            >= 10 and <= 16 when text[8] == '.' => "HH:mm:ss.FFFFFFF",
            _ => null
        };
        if (format is not null && TimeOnly.TryParseExact(text, format, CultureInfo.InvariantCulture,
                DateTimeStyles.None, out var time))
            return time;

        throw new JsonException("A lesson time must use HH:mm:ss with up to seven fractional digits.");
    }

    public override void Write(Utf8JsonWriter writer, TimeOnly? value, JsonSerializerOptions options) =>
        JsonSerializer.Serialize(writer, value, options);
}

internal sealed class LessonScheduleCreateRequest
{
    [FromBody]
    public required LessonScheduleBody Body { get; init; }
}

internal sealed class LessonScheduleUpdateRequest
{
    [FromRoute(Name = "id")]
    public Guid Id { get; init; }

    [FromBody]
    public required LessonScheduleBody Body { get; init; }
}
