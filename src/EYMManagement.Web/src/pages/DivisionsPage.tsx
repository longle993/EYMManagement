import { useMemo } from "react";
import { useAccessSession } from "@/features/access";
import {
  createDivisionsLiveService,
  DivisionsWorkspace,
} from "@/features/divisions";

export function DivisionsPage() {
  const session = useAccessSession();
  const service = useMemo(
    () => createDivisionsLiveService(session),
    [session],
  );
  return <DivisionsWorkspace service={service} />;
}
