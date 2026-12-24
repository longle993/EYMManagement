import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { RouterProvider } from "react-router-dom";
import { Toaster } from "sonner";
import { DemoDataProvider } from "@/context/DemoDataContext";
import { createWorkspaceRouter } from "@/routes";

const router = createWorkspaceRouter();

export function App() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, refetchOnWindowFocus: false },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <DemoDataProvider>
        <RouterProvider router={router} />
        <Toaster richColors position="bottom-right" closeButton />
      </DemoDataProvider>
    </QueryClientProvider>
  );
}
