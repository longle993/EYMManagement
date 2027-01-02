import { useMemo } from "react";
import { useAccessSession } from "@/features/access";
import { createClassroomsLiveService } from "@/features/classrooms";
import { ConfiguredDashboard, DashboardWorkspace } from "@/features/dashboard";

export function DashboardPage() {
  const session = useAccessSession();
  const classroomsService = useMemo(
    () => createClassroomsLiveService(session),
    [session],
  );
  return (
    <ConfiguredDashboard
      fallback={<DashboardWorkspace classroomsService={classroomsService} />}
    />
  );
}
