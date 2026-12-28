import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { RouterProvider } from "react-router-dom";
import { Toaster } from "sonner";
import { DemoDataProvider } from "@/context/DemoDataContext";
import {
  AccessProvider,
  createWebAccessSession,
  useAccessSession,
  useAccessState,
  type WebAccessSession,
} from "@/features/access";
import { createWorkspaceRouter } from "@/routes";

const router = createWorkspaceRouter();

function SessionScopedProviders() {
  const session = useAccessSession();
  const state = useAccessState();
  const [pageCovered, setPageCovered] = useState(false);
  const [boundary, setBoundary] = useState(() => ({
    key: state.generation,
    verifiedGeneration: state.status === "verified" ? state.generation : null,
  }));

  let nextBoundary = boundary;
  if (
    boundary.verifiedGeneration !== null &&
    state.generation !== boundary.verifiedGeneration
  ) {
    nextBoundary = {
      key: state.generation,
      verifiedGeneration: state.status === "verified" ? state.generation : null,
    };
  } else if (
    state.status === "verified" &&
    boundary.verifiedGeneration !== state.generation
  ) {
    nextBoundary = {
      key: boundary.key,
      verifiedGeneration: state.generation,
    };
  }
  if (nextBoundary !== boundary) {
    setBoundary(nextBoundary);
  }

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
    let active = true;

    function handlePageHide() {
      if (session.state().status === "verified") {
        setPageCovered(true);
      }
    }

    async function verifyBeforeReveal() {
      await session.syncFromCoordinator();
      if (!active) return;
      const current = session.state();
      if (current.status === "verified") {
        await session.admit({ kind: "session" });
      }
      if (active) {
        setPageCovered(false);
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void verifyBeforeReveal();
      }
    }

    function handlePageShow() {
      void verifyBeforeReveal();
    }

    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      active = false;
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [session]);

  return (
    <QueryClientProvider key={nextBoundary.key} client={queryClient}>
      <DemoDataProvider key={nextBoundary.key}>
        <RouterProvider router={router} />
        {pageCovered && state.status === "verified" && (
          <div
            aria-hidden="true"
            className="fixed inset-0 z-50 bg-canvas"
          />
        )}
        <Toaster richColors position="bottom-right" closeButton />
      </DemoDataProvider>
    </QueryClientProvider>
  );
}

export function App() {
  const [session, setSession] = useState(() =>
    createWebAccessSession({ autoRestore: true }),
  );
  const cancelDisposeRef = useRef<(() => void) | null>(null);
  const disposedSessionRef = useRef<WebAccessSession | null>(null);

  useEffect(() => {
    if (disposedSessionRef.current === session) {
      disposedSessionRef.current = null;
      setSession(createWebAccessSession({ autoRestore: true }));
      return;
    }
    cancelDisposeRef.current?.();
    cancelDisposeRef.current = null;
    void session.restore();
    return () => {
      let cancelled = false;
      cancelDisposeRef.current = () => {
        cancelled = true;
      };
      queueMicrotask(() => {
        if (!cancelled) {
          disposedSessionRef.current = session;
          session.dispose?.();
        }
      });
    };
  }, [session]);

  return (
    <AccessProvider session={session}>
      <SessionScopedProviders />
    </AccessProvider>
  );
}
