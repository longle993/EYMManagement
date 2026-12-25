import { z } from "zod";

const isoDate = z.iso.date();

export function parseDisplayDate(text: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!match) return null;
  const result = `${match[3]}-${match[2]}-${match[1]}`;
  return isoDate.safeParse(result).success ? result : null;
}

export function formatDisplayDate(iso: string) {
  return iso.split("-").reverse().join("/");
}

export function calendarDate(year: number, month: number, day = 1) {
  const date = new Date(2000, 0, 1, 12);
  date.setFullYear(year, month, day);
  return date;
}

export function calendarIso(date: Date) {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
