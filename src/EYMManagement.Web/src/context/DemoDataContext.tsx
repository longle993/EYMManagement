import { createContext, type ReactNode, useContext, useState } from "react";
import { createAcademicYearsDemoService } from "@/features/academic-years/academicYearsDemoService";
import type { AcademicYearsDemoService } from "@/features/academic-years/academicYearsTypes";
import { createAttendanceSchedulesDemoService } from "@/features/attendance-schedules/attendanceSchedulesDemoService";
import type { AttendanceSchedulesDemoService } from "@/features/attendance-schedules/attendanceScheduleTypes";
import { createCatechistAssignmentsDemoService } from "@/features/catechist-assignments/catechistAssignmentsDemoService";
import type { CatechistAssignmentsDemoService } from "@/features/catechist-assignments/catechistAssignmentTypes";
import { createCatechistsDemoService } from "@/features/catechists/catechistsDemoService";
import type { CatechistsDemoService } from "@/features/catechists/catechistsTypes";
import { createChildrenDemoService } from "@/features/children/childrenDemoService";
import type { ChildrenDemoService } from "@/features/children/childrenTypes";
import { createClassroomsDemoService } from "@/features/classrooms/classroomsDemoService";
import type { ClassroomsDemoService } from "@/features/classrooms/classroomsTypes";
import { createDivisionsDemoService } from "@/features/divisions/divisionsDemoService";
import type { DivisionsDemoService } from "@/features/divisions/divisionTypes";

interface DemoDataStore {
  children: ChildrenDemoService;
  divisions: DivisionsDemoService;
  academicYears: AcademicYearsDemoService;
  classrooms: ClassroomsDemoService;
  catechists: CatechistsDemoService;
  catechistAssignments: CatechistAssignmentsDemoService;
  attendanceSchedules: AttendanceSchedulesDemoService;
}

const DemoDataContext = createContext<DemoDataStore | null>(null);

export function DemoDataProvider({
  children,
  childrenService,
  divisionsService,
  academicYearsService,
  classroomsService,
  catechistsService,
  catechistAssignmentsService,
  attendanceSchedulesService,
}: {
  children: ReactNode;
  childrenService?: ChildrenDemoService;
  divisionsService?: DivisionsDemoService;
  academicYearsService?: AcademicYearsDemoService;
  classroomsService?: ClassroomsDemoService;
  catechistsService?: CatechistsDemoService;
  catechistAssignmentsService?: CatechistAssignmentsDemoService;
  attendanceSchedulesService?: AttendanceSchedulesDemoService;
}) {
  const [store] = useState<DemoDataStore>(() => {
    const ref: {
      classrooms?: ClassroomsDemoService;
      assignments?: CatechistAssignmentsDemoService;
    } = {};
    const divisionsRef =
      divisionsService ??
      createDivisionsDemoService(
        undefined,
        (divisionId) => ref.classrooms?.countByDivision(divisionId) ?? 0,
      );
    const academicYearsRef =
      academicYearsService ??
      createAcademicYearsDemoService(
        undefined,
        (yearId) => ref.classrooms?.countByAcademicYear(yearId) ?? 0,
      );
    const classroomsRef =
      classroomsService ??
      createClassroomsDemoService(
        undefined,
        () => academicYearsRef.snapshot(),
        () => divisionsRef.snapshot(),
        (classroomId) => ref.assignments?.countByClassroom(classroomId) ?? 0,
      );
    ref.classrooms = classroomsRef;
    const catechistsRef =
      catechistsService ??
      createCatechistsDemoService(
        undefined,
        (catechistId) => ref.assignments?.countByCatechist(catechistId) ?? 0,
      );
    const assignmentsRef =
      catechistAssignmentsService ??
      createCatechistAssignmentsDemoService(
        undefined,
        () => academicYearsRef.snapshot(),
        () => classroomsRef.snapshot(),
        () => catechistsRef.snapshot(),
      );
    ref.assignments = assignmentsRef;
    const childrenRef =
      childrenService ??
      createChildrenDemoService(undefined, () => divisionsRef.snapshot());
    return {
      children: childrenRef,
      divisions: divisionsRef,
      academicYears: academicYearsRef,
      classrooms: classroomsRef,
      catechists: catechistsRef,
      catechistAssignments: assignmentsRef,
      attendanceSchedules:
        attendanceSchedulesService ?? createAttendanceSchedulesDemoService(),
    };
  });

  return (
    <DemoDataContext.Provider value={store}>
      {children}
    </DemoDataContext.Provider>
  );
}

function useDemoStore() {
  const store = useContext(DemoDataContext);
  if (!store) throw new Error("Demo data provider is missing.");
  return store;
}

export function useDemoChildren() {
  return useDemoStore().children;
}

export function useDemoDivisions() {
  return useDemoStore().divisions;
}

export function useDemoAcademicYears() {
  return useDemoStore().academicYears;
}

export function useDemoClassrooms() {
  return useDemoStore().classrooms;
}

export function useDemoCatechists() {
  return useDemoStore().catechists;
}

export function useDemoCatechistAssignments() {
  return useDemoStore().catechistAssignments;
}

export function useDemoAttendanceSchedules() {
  return useDemoStore().attendanceSchedules;
}
