import { useMemo } from "react";
import { useAccessSession } from "@/features/access";
import {
  CatechistAssignmentsWorkspace,
  createCatechistAssignmentsLiveService,
} from "@/features/catechist-assignments";

export function CatechistAssignmentsPage() {
  const session = useAccessSession();
  const service = useMemo(
    () => createCatechistAssignmentsLiveService(session),
    [session],
  );
  return <CatechistAssignmentsWorkspace service={service} />;
}
