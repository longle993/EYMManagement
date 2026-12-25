import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { PublicSessionState, WebAccessSession } from "./accessSession";

const AccessSessionContext = createContext<WebAccessSession | null>(null);

export function AccessProvider({
  session,
  children,
}: {
  session: WebAccessSession;
  children: ReactNode;
}) {
  return (
    <AccessSessionContext.Provider value={session}>
      {children}
    </AccessSessionContext.Provider>
  );
}

export function useAccessSession(): WebAccessSession {
  const session = useContext(AccessSessionContext);
  if (!session) {
    throw new Error("useAccessSession must be used within AccessProvider.");
  }
  return session;
}

export function useAccessState(): PublicSessionState {
  const session = useAccessSession();
  return useSyncExternalStore(
    (listener) => session.subscribe(listener),
    () => session.state(),
    () => session.state(),
  );
}
