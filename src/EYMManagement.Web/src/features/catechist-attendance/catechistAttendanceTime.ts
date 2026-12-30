const VIETNAM_TZ = "Asia/Ho_Chi_Minh";

const partsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: VIETNAM_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function getVietnamDateParts(date: Date = new Date()) {
  const parts = partsFormatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hour = get("hour") === "24" ? "00" : get("hour");
  const minute = get("minute");
  const second = get("second");
  return { year, month, day, hour, minute, second };
}

export function getVietnamViewMonth(date: Date = new Date()): string {
  const { year, month } = getVietnamDateParts(date);
  return `${year}-${month}`;
}

export function getVietnamWallDateTime(date: Date = new Date()): string {
  const { year, month, day, hour, minute, second } = getVietnamDateParts(date);
  return `${year}-${month}-${day}T${hour}:${minute}:${second}`;
}

export function toWireMonth(viewMonth: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(viewMonth.trim());
  if (!match) return viewMonth.replace("-", "");
  return `${match[1]}${match[2]}`;
}

export function fromWireMonth(wireMonth: string): string {
  const match = /^(\d{4})(\d{2})$/.exec(wireMonth.trim());
  if (!match) return wireMonth;
  return `${match[1]}-${match[2]}`;
}

const WALL_TIME_PATTERN =
  /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/;

export function validateCheckedInAt(
  checkedInAt: string,
  lessonDate: string,
  now: Date = new Date(),
): string | null {
  const trimmed = checkedInAt.trim();
  const match = WALL_TIME_PATTERN.exec(trimmed);
  if (!match) {
    return "Nhập thời điểm điểm danh theo định dạng YYYY-MM-DDTHH:mm:ss.";
  }
  const datePart = match[1];
  if (datePart !== lessonDate) {
    return "Thời điểm điểm danh phải cùng ngày với buổi học.";
  }
  const currentWall = getVietnamWallDateTime(now);
  if (trimmed > currentWall) {
    return "Thời điểm điểm danh không được ở trong tương lai.";
  }
  return null;
}

export function formatCheckedInAtDisplay(checkedInAt: string): string {
  const match = WALL_TIME_PATTERN.exec(checkedInAt.trim());
  if (!match) return checkedInAt;
  const [y, m, d] = match[1].split("-");
  return `${d}/${m}/${y} ${match[2]}:${match[3]}:${match[4]}`;
}
