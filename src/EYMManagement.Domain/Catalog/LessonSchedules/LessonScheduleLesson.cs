namespace EYMManagement.Domain.Catalog;

public sealed class LessonScheduleLesson
{
    private LessonScheduleLesson() { }

    public LessonScheduleLesson(Guid scheduleId, LessonWindow lesson)
    {
        ScheduleId = scheduleId;
        LessonDate = lesson.Date;
        StartTime = lesson.StartTime;
        EndTime = lesson.EndTime;
    }

    public Guid ScheduleId { get; private set; }
    public DateOnly LessonDate { get; private set; }
    public TimeOnly StartTime { get; private set; }
    public TimeOnly EndTime { get; private set; }
}
