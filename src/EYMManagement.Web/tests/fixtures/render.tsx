import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { DemoDataProvider } from "@/context/DemoDataContext";
import type { AcademicYearsDemoService } from "@/features/academic-years";
import { AccessProvider } from "@/features/access/AccessProvider";
import {
  createWebAccessSession,
  type WebAccessSession,
} from "@/features/access/accessSession";
import type { AccessMe, PermissionPair } from "@/features/access/accessTypes";
import { ALL_SUPPORTED_PERMISSIONS } from "@/features/access/permissions";
import type { AttendanceSchedulesDemoService } from "@/features/attendance-schedules";
import type { CatechistAssignmentsDemoService } from "@/features/catechist-assignments";
import type { CatechistsDemoService } from "@/features/catechists";
import type { ChildrenDemoService } from "@/features/children/childrenTypes";
import type { ClassroomsDemoService } from "@/features/classrooms";
import type { DivisionsDemoService } from "@/features/divisions";

export interface RenderAccessOptions {
  username?: string;
  isAdministrator?: boolean;
  permissions?: readonly PermissionPair[];
}

export function createTestAccessSession(
  access?: RenderAccessOptions,
): WebAccessSession {
  const initialVerified: AccessMe = {
    username: access?.username ?? "fixture-admin",
    isAdministrator: access?.isAdministrator ?? true,
    permissions: access?.permissions ?? ALL_SUPPORTED_PERMISSIONS,
  };
  return createWebAccessSession({ initialVerified });
}

export function renderWorkspace(
  component: ReactElement,
  {
    service,
    divisionsService,
    academicYearsService,
    classroomsService,
    catechistsService,
    catechistAssignmentsService,
    attendanceSchedulesService,
    session,
    access,
    path = "/children",
  }: {
    service?: ChildrenDemoService;
    divisionsService?: DivisionsDemoService;
    academicYearsService?: AcademicYearsDemoService;
    classroomsService?: ClassroomsDemoService;
    catechistsService?: CatechistsDemoService;
    catechistAssignmentsService?: CatechistAssignmentsDemoService;
    attendanceSchedulesService?: AttendanceSchedulesDemoService;
    session?: WebAccessSession;
    access?: RenderAccessOptions;
    path?: string;
  } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const activeSession = session ?? createTestAccessSession(access);
  return {
    ...render(
      <MemoryRouter initialEntries={[path]}>
        <AccessProvider session={activeSession}>
          <QueryClientProvider client={queryClient}>
            <DemoDataProvider
              childrenService={service}
              divisionsService={divisionsService}
              academicYearsService={academicYearsService}
              classroomsService={classroomsService}
              catechistsService={catechistsService}
              catechistAssignmentsService={catechistAssignmentsService}
              attendanceSchedulesService={attendanceSchedulesService}
            >
              {component}
            </DemoDataProvider>
          </QueryClientProvider>
        </AccessProvider>
      </MemoryRouter>,
    ),
    user: userEvent.setup(),
    session: activeSession,
    queryClient,
  };
}

export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((accept, refuse) => {
    resolve = accept;
    reject = refuse;
  });
  return { promise, resolve, reject };
}
