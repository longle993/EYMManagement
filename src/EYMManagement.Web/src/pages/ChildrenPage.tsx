import { useMemo } from "react";
import { useAccessSession } from "@/features/access";
import { ChildrenWorkspace, createChildrenLiveService } from "@/features/children";

export function ChildrenPage() {
  const session = useAccessSession();
  const service = useMemo(() => createChildrenLiveService(session), [session]);
  return <ChildrenWorkspace service={service} />;
}
