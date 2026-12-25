import type { CatechistAssignment } from "@/features/catechist-assignments/catechistAssignmentTypes";

export const seedCatechistAssignments: readonly CatechistAssignment[] = [
  // Past year 2025-2026
  { id: "asg-001", classroomId: "cls-25-an-1", catechistId: "cat-001" },
  { id: "asg-002", classroomId: "cls-25-tn-1", catechistId: "cat-002" },
  { id: "asg-003", classroomId: "cls-25-ns-1", catechistId: "cat-003" },
  // Current year 2026-2027 (multiple catechists in cls-26-an-1; cat-001 across years & classes)
  { id: "asg-004", classroomId: "cls-26-an-1", catechistId: "cat-001" },
  { id: "asg-005", classroomId: "cls-26-an-1", catechistId: "cat-002" },
  { id: "asg-006", classroomId: "cls-26-an-2", catechistId: "cat-003" },
  { id: "asg-007", classroomId: "cls-26-tn-1", catechistId: "cat-004" },
  { id: "asg-008", classroomId: "cls-26-tn-2", catechistId: "cat-005" },
  { id: "asg-009", classroomId: "cls-26-ns-1", catechistId: "cat-006" },
  { id: "asg-010", classroomId: "cls-26-hs-1", catechistId: "cat-007" },
  { id: "asg-011", classroomId: "cls-26-hs-2", catechistId: "cat-008" },
  // Future year 2027-2028
  { id: "asg-012", classroomId: "cls-27-an-1", catechistId: "cat-001" },
  { id: "asg-013", classroomId: "cls-27-tn-1", catechistId: "cat-004" },
];
