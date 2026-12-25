import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { RouterProvider } from "react-router-dom";
import { Toaster } from "sonner";
import { DemoDataProvider } from "@/context/DemoDataContext";
import {
  AccessProvider,
  createWebAccessSession,
  useAccessSession,
  useAccessState,
} from "@/features/access";
import { createWorkspaceRouter } from "@/routes";

const router = createWorkspaceRouter();

function SessionScopedProviders() {
  const session = useAccessSession();
  const state = useAccessState();

  const queryClient = useMemo(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, refetchOnWindowFocus: false },
        },
      }),
    // Recreate QueryClient on every new session generation so ended sessions never leak cached data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.generation],
  );

  useEffect(() => {
    return () => {
      queryClient.clear();
    };
  }, [queryClient]);

  useEffect(() => {
    function handleResume() {
      if (document.visibilityState === "visible") {
        const current = session.state();
        if (current.status === "verified") {
          void session.admit({ kind: "session" });
        }
      }
    }
    document.addEventListener("visibilitychange", handleResume);
    window.addEventListener("pageshow", handleResume);
    return () => {
      document.removeEventListener("visibilitychange", handleResume);
      window.removeEventListener("pageshow", handleResume);
    };
  }, [session]);

  return (
    <QueryClientProvider key={state.generation} client={queryClient}>
      <DemoDataProvider key={state.generation}>
        <RouterProvider router={router} />
        <Toaster richColors position="bottom-right" closeButton />
      </DemoDataProvider>
    </QueryClientProvider>
  );
}

export function App() {
  const [session] = useState(() => createWebAccessSession());

  return (
    <AccessProvider session={session}>
      <SessionScopedProviders />
    </AccessProvider>
  );
}
