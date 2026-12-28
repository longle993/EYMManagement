import { useMemo } from "react";
import { useAccessSession } from "@/features/access";
import {
  CatechistsWorkspace,
  createCatechistsLiveService,
} from "@/features/catechists";

export function CatechistsPage() {
  const session = useAccessSession();
  const service = useMemo(
    () => createCatechistsLiveService(session),
    [session],
  );
  return <CatechistsWorkspace service={service} />;
}
