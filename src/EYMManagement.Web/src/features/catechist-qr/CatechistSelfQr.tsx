import { LoaderCircle, QrCode, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { useAccessSession, useAccessState } from "@/features/access";
import { HttpError } from "@/services/http";
import {
  createCatechistQrService,
  mapCatechistQrError,
  QR_SELF_IMAGE_POLL_INTERVAL_MS,
  type CatechistQrService,
  type CatechistSelfQrState,
} from "./catechistQrService";

export interface CatechistSelfQrProps {
  service?: CatechistQrService;
  active?: boolean;
  onModalOpenChange?: (open: boolean) => void;
}

export function CatechistSelfQr({
  service: injectedService,
  active = true,
  onModalOpenChange,
}: CatechistSelfQrProps = {}) {
  const session = useAccessSession();
  const access = useAccessState();
  const service = useMemo(
    () => injectedService ?? createCatechistQrService(session),
    [injectedService, session],
  );

  const [selfState, setSelfState] = useState<CatechistSelfQrState | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const activeUrlRef = useRef<string | null>(null);
  const statusReqIdRef = useRef(0);
  const imageReqIdRef = useRef(0);

  const revokeImageUrl = useCallback(() => {
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
    setImageUrl(null);
  }, []);

  const updateModalOpen = useCallback(
    (next: boolean) => {
      setModalOpen(next);
      onModalOpenChange?.(next);
      if (!next) {
        imageReqIdRef.current += 1;
        revokeImageUrl();
        setImageError(null);
        setImageLoading(false);
      }
    },
    [onModalOpenChange, revokeImageUrl],
  );

  const clearSensitiveState = useCallback(() => {
    statusReqIdRef.current += 1;
    imageReqIdRef.current += 1;
    revokeImageUrl();
    setImageError(null);
    setImageLoading(false);
    setSelfState(null);
    setStatusError(null);
    setModalOpen(false);
    onModalOpenChange?.(false);
  }, [onModalOpenChange, revokeImageUrl]);

  const fetchSelfStatus = useCallback(
    async (signal?: AbortSignal): Promise<CatechistSelfQrState | null> => {
      if (!active || access.status !== "verified") {
        return null;
      }
      const reqId = ++statusReqIdRef.current;
      try {
        const nextState = await service.getSelfStatus(signal);
        if (signal?.aborted || statusReqIdRef.current !== reqId) {
          return null;
        }
        setSelfState(nextState);
        setStatusError(null);
        if (nextState === "unlinked") {
          revokeImageUrl();
          setImageError(null);
          setImageLoading(false);
          setModalOpen(false);
          onModalOpenChange?.(false);
        } else if (nextState === "unissued") {
          revokeImageUrl();
          setImageError(null);
          setImageLoading(false);
        }
        return nextState;
      } catch (error) {
        if (signal?.aborted || statusReqIdRef.current !== reqId) {
          return null;
        }
        if (
          error instanceof HttpError &&
          (error.kind === "unauthorized" ||
            error.status === 401 ||
            error.kind === "forbidden" ||
            error.status === 403)
        ) {
          clearSensitiveState();
          return null;
        }
        setStatusError(
          mapCatechistQrError(
            error,
            "Không thể kiểm tra trạng thái mã QR cá nhân.",
          ),
        );
        return null;
      }
    },
    [
      active,
      access.status,
      service,
      revokeImageUrl,
      onModalOpenChange,
      clearSensitiveState,
    ],
  );

  const fetchSelfImage = useCallback(
    async (signal?: AbortSignal, silent = false) => {
      if (!active || access.status !== "verified") {
        return;
      }
      const reqId = ++imageReqIdRef.current;
      if (!silent) {
        setImageLoading(true);
        setImageError(null);
      }
      try {
        const blob = await service.getSelfImage(signal);
        if (signal?.aborted || imageReqIdRef.current !== reqId) {
          return;
        }
        const nextUrl = URL.createObjectURL(blob);
        if (activeUrlRef.current) {
          URL.revokeObjectURL(activeUrlRef.current);
        }
        activeUrlRef.current = nextUrl;
        setImageUrl(nextUrl);
        setImageError(null);
        setImageLoading(false);
      } catch (error) {
        if (signal?.aborted || imageReqIdRef.current !== reqId) {
          return;
        }
        revokeImageUrl();
        setImageLoading(false);

        if (error instanceof HttpError) {
          const code: string | undefined = error.problemCode;
          if (
            error.kind === "unauthorized" ||
            error.status === 401 ||
            error.kind === "forbidden" ||
            error.status === 403
          ) {
            clearSensitiveState();
            return;
          }
          if (code === "qr_not_issued") {
            setSelfState("unissued");
            setImageError(null);
            return;
          }
          if (code === "resource_not_found" || error.status === 404) {
            const refreshed = await fetchSelfStatus(signal);
            if (refreshed === "unlinked" || refreshed === "unissued") {
              return;
            }
          }
        }
        setImageError(
          mapCatechistQrError(
            error,
            "Không thể tải mã QR của bạn. Vui lòng thử lại.",
          ),
        );
      }
    },
    [
      active,
      access.status,
      service,
      revokeImageUrl,
      clearSensitiveState,
      fetchSelfStatus,
    ],
  );

  // Clear sensitive state on session replacement, sign-out, or inactive popup.
  useEffect(() => {
    if (!active || access.status !== "verified") {
      clearSensitiveState();
      return;
    }

    const controller = new AbortController();
    void fetchSelfStatus(controller.signal);

    const handleFocus = () => {
      void fetchSelfStatus(controller.signal);
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      controller.abort();
      window.removeEventListener("focus", handleFocus);
    };
  }, [
    active,
    access.status,
    access.generation,
    clearSensitiveState,
    fetchSelfStatus,
  ]);

  // Revoke object URL and abort on unmount.
  useEffect(() => {
    return () => {
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = null;
      }
    };
  }, []);

  // Fetch and poll personal QR image while modal is open.
  useEffect(() => {
    if (!active || !modalOpen || access.status !== "verified") {
      return;
    }

    const controller = new AbortController();

    const syncOpenModal = async (silent: boolean) => {
      const state = await fetchSelfStatus(controller.signal);
      if (controller.signal.aborted) return;
      if (state === "ready") {
        await fetchSelfImage(controller.signal, silent);
      }
    };

    void syncOpenModal(false);

    const timer = setInterval(() => {
      void syncOpenModal(true);
    }, QR_SELF_IMAGE_POLL_INTERVAL_MS);

    const handleFocus = () => {
      void syncOpenModal(true);
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      clearInterval(timer);
      controller.abort();
      window.removeEventListener("focus", handleFocus);
    };
  }, [
    active,
    modalOpen,
    access.status,
    access.generation,
    fetchSelfStatus,
    fetchSelfImage,
  ]);

  if (!active || access.status !== "verified") {
    return null;
  }

  if (selfState === "unlinked") {
    return null;
  }

  if (selfState === null && !statusError) {
    return null;
  }

  return (
    <div ref={containerRef} className="grid gap-1">
      {selfState === "ready" || selfState === "unissued" ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full justify-start"
          aria-label="Mã QR của tôi"
          onClick={() => {
            triggerRef.current =
              document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
            updateModalOpen(true);
          }}
        >
          <QrCode aria-hidden className="mr-2 size-4" />
          Mã QR của tôi
        </Button>
      ) : statusError ? (
        <div
          role="alert"
          className="rounded-field bg-danger-surface p-2 text-xs text-danger"
        >
          <p>{statusError}</p>
          <button
            type="button"
            className="mt-1 font-medium underline"
            onClick={() => {
              void fetchSelfStatus();
            }}
          >
            Thử lại
          </button>
        </div>
      ) : null}

      <Dialog.Root open={modalOpen} onOpenChange={updateModalOpen}>
        <Dialog.Portal container={containerRef.current}>
          <Dialog.Overlay className="eym-backdrop fixed inset-0 z-50 bg-foreground/40" />
          <Dialog.Content
            inert={!modalOpen}
            className="eym-backdrop fixed inset-x-4 top-1/2 z-50 grid max-h-[calc(100dvh-2rem)] -translate-y-1/2 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-dialog border border-border bg-surface shadow-xl outline-none sm:inset-x-8 sm:mx-auto sm:max-w-[400px]"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (triggerRef.current?.isConnected) {
                triggerRef.current.focus();
              }
            }}
            onEscapeKeyDown={(event) => {
              event.preventDefault();
              updateModalOpen(false);
            }}
          >
            <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <Dialog.Title className="text-xl font-semibold">
                  Mã QR của tôi
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-muted">
                  Xuất trình mã QR này khi điểm danh buổi học.
                </Dialog.Description>
              </div>
              <Tooltip label="Đóng">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Đóng"
                  onClick={() => updateModalOpen(false)}
                >
                  <X aria-hidden className="size-5" />
                </Button>
              </Tooltip>
            </header>
            <div className="flex min-h-64 flex-col items-center justify-center gap-4 px-5 py-6">
              {selfState === "unissued" ? (
                <div
                  role="status"
                  className="w-full rounded-field bg-secondary p-4 text-center text-sm text-muted"
                >
                  Mã QR của bạn chưa được cấp. Vui lòng liên hệ phụ trách để
                  được cấp mã QR.
                </div>
              ) : imageLoading && !imageUrl ? (
                <div
                  role="status"
                  className="flex flex-col items-center gap-2 text-sm text-muted"
                >
                  <LoaderCircle aria-hidden className="size-6 animate-spin" />
                  <span>Đang tải mã QR...</span>
                </div>
              ) : imageError ? (
                <div
                  role="alert"
                  className="w-full space-y-3 rounded-field bg-danger-surface p-4 text-center text-sm text-danger"
                >
                  <p>{imageError}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void fetchSelfImage();
                    }}
                  >
                    Thử lại
                  </Button>
                </div>
              ) : imageUrl ? (
                <div className="rounded-card border border-border bg-white p-4 shadow-xs">
                  <img
                    src={imageUrl}
                    alt="Mã QR điểm danh cá nhân"
                    className="size-56 object-contain"
                  />
                </div>
              ) : null}
            </div>
            <footer className="flex justify-end border-t border-border bg-surface px-5 py-3">
              <Button variant="primary" onClick={() => updateModalOpen(false)}>
                Đóng
              </Button>
            </footer>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
