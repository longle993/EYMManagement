namespace EYMManagement.Domain.Catalog;

public sealed class LessonScheduleLesson
{
    private LessonScheduleLesson() { }

    public LessonScheduleLesson(Guid scheduleId, LessonWindow lesson)
    {
        ScheduleId = scheduleId;
        LessonDate = lesson.Date;
        SetTimes(lesson.StartTime, lesson.EndTime);
    }

    public Guid ScheduleId { get; private set; }
    public DateOnly LessonDate { get; private set; }
    public TimeOnly StartTime { get; private set; }
    public TimeOnly EndTime { get; private set; }

    public void SetTimes(TimeOnly startTime, TimeOnly endTime)
    {
        if (endTime <= startTime)
            throw new ArgumentOutOfRangeException(nameof(endTime));

        StartTime = startTime;
        EndTime = endTime;
    }
}
