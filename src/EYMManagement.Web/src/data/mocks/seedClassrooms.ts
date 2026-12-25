import { seedDivisions } from "@/data/mocks/seedDivisions";
import type {
  Classroom,
  ClassroomDraft,
} from "@/features/classrooms/classroomsTypes";

const seededYears = [
  { id: "ay-2024-2025", prefix: "24" },
  { id: "ay-2025-2026", prefix: "25" },
  { id: "ay-2026-2027", prefix: "26" },
  { id: "ay-2027-2028", prefix: "27" },
] as const;

const coreDivisions = seedDivisions.slice(0, 4);
const divisionCodes = ["AN", "TN", "NS", "HS"] as const;

export const seedClassrooms: readonly Classroom[] = seededYears.flatMap(
  (year) =>
    coreDivisions.flatMap((division, divisionIndex) =>
      [1, 2].map((section) => ({
        id: `cls-${year.prefix}-${divisionCodes[divisionIndex].toLowerCase()}-${section}`,
        academicYearId: year.id,
        classCode: `${divisionCodes[divisionIndex]}-${String(section).padStart(2, "0")}`,
        name: `${division.name} ${section}`,
        divisionId: division.id,
        division: division.name,
      })),
    ),
);

export const fictionalClassroomImportPreview: readonly ClassroomDraft[] = [
  {
    academicYearId: "ay-2026-2027",
    classCode: "AN-91",
    name: "Ấu nhi tăng cường 1",
    division: "div-au-nhi",
  },
  {
    academicYearId: "ay-2026-2027",
    classCode: "TN-91",
    name: "Thiếu nhi tăng cường 1",
    division: "div-thieu-nhi",
  },
];
