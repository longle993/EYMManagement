import { useMemo } from "react";
import { useAccessSession } from "@/features/access";
import { createClassroomsLiveService } from "@/features/classrooms";
import { DashboardWorkspace } from "@/features/dashboard";

export function DashboardPage() {
  const session = useAccessSession();
  const classroomsService = useMemo(
    () => createClassroomsLiveService(session),
    [session],
  );
  return <DashboardWorkspace classroomsService={classroomsService} />;
}
