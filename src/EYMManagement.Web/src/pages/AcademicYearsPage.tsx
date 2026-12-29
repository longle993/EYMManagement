import { useMemo } from "react";
import { useAccessSession } from "@/features/access";
import {
  AcademicYearsWorkspace,
  createAcademicYearsLiveService,
} from "@/features/academic-years";

export function AcademicYearsPage() {
  const session = useAccessSession();
  const service = useMemo(
    () => createAcademicYearsLiveService(session),
    [session],
  );
  return <AcademicYearsWorkspace service={service} />;
}
