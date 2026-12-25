export const dashboardTotals = {
  catechists: 18,
  classrooms: 12,
  weeklyLessons: 8,
};

export const lessonCalendar = [
  { date: "2026-12-06", title: "Sinh hoạt đầu tháng" },
  { date: "2026-12-13", title: "Giáo lý Mùa Vọng" },
  { date: "2026-12-20", title: "Chuẩn bị lễ Giáng Sinh" },
  { date: "2026-12-27", title: "Sinh hoạt cuối tháng" },
  { date: "2027-01-03", title: "Gặp mặt đầu năm" },
];

export interface RecentActivityItem {
  date: string;
  label: string;
  source: "LESSON_SCHEDULE" | "CLASS";
}

export const recentActivity: readonly RecentActivityItem[] = [
  {
    date: "2026-12-22",
    label: "Đã cập nhật lịch sinh hoạt cuối tháng.",
    source: "LESSON_SCHEDULE",
  },
  {
    date: "2026-12-20",
    label: "Đã bổ sung danh sách lớp Thiếu nhi 1.",
    source: "CLASS",
  },
  {
    date: "2026-12-18",
    label: "Đã chuẩn bị nội dung giáo lý tuần này.",
    source: "LESSON_SCHEDULE",
  },
];
