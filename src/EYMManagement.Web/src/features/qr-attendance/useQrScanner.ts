import jsQR from "jsqr";
import { useCallback, useEffect, useRef, useState } from "react";

export type CameraStatus = "idle" | "starting" | "live" | "error";

export interface UseQrScannerOptions {
  readonly active: boolean;
  readonly sessionKey: string | null;
  readonly onDecode: (token: string) => Promise<void>;
}

export interface UseQrScannerResult {
  readonly videoRef: React.RefObject<HTMLVideoElement | null>;
  readonly status: CameraStatus;
  readonly errorMessage: string | null;
  readonly retryCamera: () => void;
  readonly playSuccessSound: () => void;
}

const DECODE_INTERVAL_MS = 50;
const MAX_CANVAS_EDGE = 720;

function formatCameraError(error: unknown): string {
  if (error instanceof DOMException) {
    if (
      error.name === "NotAllowedError" ||
      error.name === "PermissionDeniedError"
    ) {
      return "Quyền truy cập camera đã bị từ chối. Vui lòng cấp quyền camera và thử lại.";
    }
    if (
      error.name === "NotFoundError" ||
      error.name === "DevicesNotFoundError"
    ) {
      return "Không tìm thấy camera trên thiết bị này. Vui lòng kiểm tra và thử lại.";
    }
    if (error.name === "NotReadableError" || error.name === "TrackStartError") {
      return "Camera đang được ứng dụng khác sử dụng hoặc gặp lỗi phần cứng. Vui lòng thử lại.";
    }
  }
  return "Không thể khởi động camera. Vui lòng kiểm tra quyền truy cập và thử lại.";
}

function stopMediaStream(stream: MediaStream | null) {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Best-effort cleanup of media tracks.
    }
  }
}

export function useQrScanner({
  active,
  sessionKey,
  onDecode,
}: UseQrScannerOptions): UseQrScannerResult {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const requestIdRef = useRef(0);
  const inFlightRef = useRef(false);
  const lastPresentedTokenRef = useRef<string | null>(null);
  const lastDecodeTimeRef = useRef(0);
  const audioContextRef = useRef<AudioContext | null>(null);
  const onDecodeRef = useRef(onDecode);

  const [status, setStatus] = useState<CameraStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    onDecodeRef.current = onDecode;
  }, [onDecode]);

  const stopCamera = useCallback(() => {
    requestIdRef.current += 1;
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    inFlightRef.current = false;
    lastPresentedTokenRef.current = null;
    lastDecodeTimeRef.current = 0;

    const video = videoRef.current;
    if (video) {
      video.pause();
      video.srcObject = null;
    }
  }, []);

  const retryCamera = useCallback(() => {
    setAttempt((current) => current + 1);
  }, []);

  const playSuccessSound = useCallback(() => {
    try {
      const AudioCtor =
        window.AudioContext ??
        (window as Window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return;

      let ctx = audioContextRef.current;
      if (!ctx || ctx.state === "closed") {
        ctx = new AudioCtor();
        audioContextRef.current = ctx;
      }
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }

      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);

      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + 0.14);
    } catch {
      // Ignore audio errors when playback is restricted.
    }
  }, []);

  useEffect(() => {
    return () => {
      const ctx = audioContextRef.current;
      audioContextRef.current = null;
      if (ctx && ctx.state !== "closed") {
        void ctx.close().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (!active || !sessionKey) {
      stopCamera();
      setStatus("idle");
      setErrorMessage(null);
      return;
    }

    stopCamera();
    const currentRequestId = requestIdRef.current;
    setStatus("starting");
    setErrorMessage(null);

    if (
      typeof window === "undefined" ||
      !window.isSecureContext ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setStatus("error");
      setErrorMessage(
        "Trình duyệt cần kết nối bảo mật (HTTPS) và hỗ trợ camera để quét mã QR.",
      );
      return;
    }

    let cancelled = false;

    const decodeLoop = (timestamp: number) => {
      if (cancelled || requestIdRef.current !== currentRequestId) {
        return;
      }

      const video = videoRef.current;
      if (video && streamRef.current && video.srcObject !== streamRef.current) {
        video.srcObject = streamRef.current;
        void video.play().catch(() => {});
      }
      if (
        video &&
        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        video.videoWidth > 0 &&
        video.videoHeight > 0 &&
        timestamp - lastDecodeTimeRef.current >= DECODE_INTERVAL_MS
      ) {
        lastDecodeTimeRef.current = timestamp;
        const scale = Math.min(
          1,
          MAX_CANVAS_EDGE / Math.max(video.videoWidth, video.videoHeight),
        );
        const width = Math.max(1, Math.round(video.videoWidth * scale));
        const height = Math.max(1, Math.round(video.videoHeight * scale));

        let canvas = canvasRef.current;
        if (!canvas) {
          canvas = document.createElement("canvas");
          canvasRef.current = canvas;
        }
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (context) {
          context.drawImage(video, 0, 0, width, height);
          const imageData = context.getImageData(0, 0, width, height);
          const result = jsQR(imageData.data, width, height);
          const decoded = result?.data ?? null;

          if (!inFlightRef.current) {
            if (!decoded) {
              lastPresentedTokenRef.current = null;
            } else if (decoded !== lastPresentedTokenRef.current) {
              lastPresentedTokenRef.current = decoded;
              inFlightRef.current = true;
              void onDecodeRef
                .current(decoded)
                .catch(() => {})
                .finally(() => {
                  if (requestIdRef.current === currentRequestId) {
                    inFlightRef.current = false;
                  }
                });
            }
          }
        }
      }

      rafIdRef.current = requestAnimationFrame(decodeLoop);
    };

    void navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled || requestIdRef.current !== currentRequestId) {
          stopMediaStream(stream);
          return;
        }

        streamRef.current = stream;

        for (const track of stream.getTracks()) {
          track.addEventListener(
            "ended",
            () => {
              if (cancelled || requestIdRef.current !== currentRequestId) {
                return;
              }
              stopCamera();
              setStatus("error");
              setErrorMessage(
                "Kết nối camera đã bị ngắt. Vui lòng thử mở lại camera.",
              );
            },
            { once: true },
          );
        }

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          void video.play().catch(() => {});
        }

        setStatus("live");
        setErrorMessage(null);
        rafIdRef.current = requestAnimationFrame(decodeLoop);
      })
      .catch((error: unknown) => {
        if (cancelled || requestIdRef.current !== currentRequestId) {
          return;
        }
        setStatus("error");
        setErrorMessage(formatCameraError(error));
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [active, sessionKey, attempt, stopCamera]);

  return {
    videoRef,
    status,
    errorMessage,
    retryCamera,
    playSuccessSound,
  };
}
