using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using EYMManagement.Application.Catalog;
using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed class LessonScheduleListRequest
{
    [FromQuery(Name = "page")]
    public int? Page { get; init; }

    [FromQuery(Name = "pageSize")]
    public int? PageSize { get; init; }

    [FromQuery(Name = "q")]
    public string? Q { get; init; }

    [FromQuery(Name = "status")]
    public string? Status { get; init; }

    [FromQuery(Name = "sort")]
    public string? Sort { get; init; }
}

internal sealed class LessonScheduleBody
{
    private bool earlyNumericSpecified;
    private long? earlyNumericValue;
    private bool earlyTextSpecified;
    private string? earlyTextValue;

    private bool lateNumericSpecified;
    private long? lateNumericValue;
    private bool lateTextSpecified;
    private string? lateTextValue;

    public required string? Name { get; init; }
    public string? Note { get; init; }
    public Guid? ExpectedCurrentAcademicYearId { get; init => field = value ?? Guid.Empty; }
    public LessonRosterSelection? Roster { get; init; }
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
        get => earlyNumericValue;
        init
        {
            earlyNumericSpecified = true;
            earlyNumericValue = value;
        }
    }

    public string? EarlyAttendanceMinutesText
    {
        get => earlyTextValue;
        init
        {
            earlyTextSpecified = true;
            earlyTextValue = value;
        }
    }

    [JsonNumberHandling(JsonNumberHandling.Strict)]
    public long? LateAttendanceMinutes
    {
        get => lateNumericValue;
        init
        {
            lateNumericSpecified = true;
            lateNumericValue = value;
        }
    }

    public string? LateAttendanceMinutesText
    {
        get => lateTextValue;
        init
        {
            lateTextSpecified = true;
            lateTextValue = value;
        }
    }

    public LessonScheduleInput ToInput() => new(Name, Note, StartDate, EndDate, Weekdays, StartTime, EndTime,
        ResolveAllowance(earlyNumericSpecified, earlyNumericValue, earlyTextSpecified, earlyTextValue),
        ResolveAllowance(lateNumericSpecified, lateNumericValue, lateTextSpecified, lateTextValue), Roster,
        ExpectedCurrentAcademicYearId);

    private static LessonAttendanceAllowance ResolveAllowance(
        bool numericSpecified, long? numericValue, bool textSpecified, string? textValue)
    {
        if (numericSpecified && textSpecified)
            return new LessonAttendanceAllowance(true, null, IsConflict: true);
        if (numericSpecified)
            return new LessonAttendanceAllowance(true, numericValue);
        if (textSpecified)
        {
            var parsed = TryParseCanonicalNonNegativeInt64(textValue, out var minutes) ? minutes : (long?)null;
            return new LessonAttendanceAllowance(true, parsed);
        }

        return default;
    }

    private static bool TryParseCanonicalNonNegativeInt64(string? text, out long value)
    {
        if (text is not null &&
            long.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out value) &&
            text == value.ToString(CultureInfo.InvariantCulture))
            return true;

        value = 0;
        return false;
    }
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

internal sealed class LessonRosterUpdateRequest
{
    [FromRoute(Name = "id")]
    public Guid Id { get; init; }

    [FromBody]
    public required LessonRosterSelection Body { get; init; }
}

internal sealed class LessonScheduleUpdateRequest
{
    [FromRoute(Name = "id")]
    public Guid Id { get; init; }

    [FromBody]
    public required LessonScheduleBody Body { get; init; }
}

internal sealed class LessonOccurrenceUpdateRequest
{
    [FromRoute(Name = "id")]
    public Guid Id { get; init; }

    [FromRoute(Name = "lessonDate")]
    public required string LessonDate { get; init; }

    [FromBody]
    public required LessonOccurrenceUpdateBody Body { get; init; }
}

internal sealed class LessonOccurrenceUpdateBody
{
    [JsonConverter(typeof(LessonScheduleTimeConverter))]
    public required TimeOnly? StartTime { get; init; }

    [JsonConverter(typeof(LessonScheduleTimeConverter))]
    public required TimeOnly? EndTime { get; init; }
}
