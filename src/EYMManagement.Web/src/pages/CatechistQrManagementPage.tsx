import { useMemo } from "react";
import { useAccessSession } from "@/features/access";
import {
  CatechistQrWorkspace,
  createCatechistQrService,
} from "@/features/catechist-qr";

export function CatechistQrManagementPage() {
  const session = useAccessSession();
  const service = useMemo(() => createCatechistQrService(session), [session]);
  return <CatechistQrWorkspace service={service} />;
}
