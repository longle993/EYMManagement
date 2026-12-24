import { createContext, type ReactNode, useContext, useState } from "react";
import { createChildrenDemoService } from "@/features/children/childrenDemoService";
import type { ChildrenDemoService } from "@/features/children/childrenTypes";

const DemoDataContext = createContext<ChildrenDemoService | null>(null);

export function DemoDataProvider({
  children,
  childrenService,
}: {
  children: ReactNode;
  childrenService?: ChildrenDemoService;
}) {
  const [service] = useState(
    () => childrenService ?? createChildrenDemoService(),
  );
  return (
    <DemoDataContext.Provider value={service}>
      {children}
    </DemoDataContext.Provider>
  );
}

export function useDemoChildren() {
  const service = useContext(DemoDataContext);
  if (!service) throw new Error("Demo data provider is missing.");
  return service;
}
