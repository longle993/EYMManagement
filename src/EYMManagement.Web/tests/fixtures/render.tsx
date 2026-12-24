import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { DemoDataProvider } from "@/context/DemoDataContext";
import { createChildrenDemoService } from "@/features/children/childrenDemoService";
import type { ChildrenDemoService } from "@/features/children/childrenTypes";

export function renderWorkspace(
  component: ReactElement,
  {
    service = createChildrenDemoService(),
    path = "/children",
  }: { service?: ChildrenDemoService; path?: string } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return {
    ...render(
      <MemoryRouter initialEntries={[path]}>
        <QueryClientProvider client={queryClient}>
          <DemoDataProvider childrenService={service}>
            {component}
          </DemoDataProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    ),
    user: userEvent.setup(),
  };
}

export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((accept, refuse) => {
    resolve = accept;
    reject = refuse;
  });
  return { promise, resolve, reject };
}
