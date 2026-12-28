import { useMemo } from "react";
import { useAccessSession } from "@/features/access";
import {
  ClassroomsWorkspace,
  createClassroomsLiveService,
} from "@/features/classrooms";

export function ClassroomsPage() {
  const session = useAccessSession();
  const service = useMemo(
    () => createClassroomsLiveService(session),
    [session],
  );
  return <ClassroomsWorkspace service={service} />;
}
