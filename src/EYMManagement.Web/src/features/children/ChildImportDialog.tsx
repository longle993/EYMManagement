import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ActionButton } from "@/components/buttons/ActionButton";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { useAccessState } from "@/features/access";
import { HttpError } from "@/services/http";
import { mapChildWorkbookError } from "./childrenLiveService";
import type {
  ChildImportConfirmResult,
  ChildImportPreviewResult,
  ChildWorkbookTemplate,
} from "./childrenTypes";

function formatImportModeLabel(mode: string): string {
  switch (mode) {
    case "overwrite":
      return "Chép đè";
    case "non-overwrite":
      return "Không chép đè";
    default:
      return mode;
  }
}

interface StoredPreviewState {
  readonly file: File;
  readonly templateId: string;
  readonly effectiveMode: string;
  readonly report: ChildImportPreviewResult;
}

export function ChildImportDialog({
  templatesQueryKey,
  listTemplates,
  downloadBlank,
  previewFile,
  confirmImport,
  close,
  restoreFocus,
  onImported,
  open,
  onExited,
}: {
  templatesQueryKey: readonly unknown[];
  listTemplates: (
    signal?: AbortSignal,
  ) => Promise<readonly ChildWorkbookTemplate[]>;
  downloadBlank: (templateId: string) => Promise<void>;
  previewFile: (
    templateId: string,
    file: Blob,
    mode?: string,
    signal?: AbortSignal,
  ) => Promise<ChildImportPreviewResult>;
  confirmImport: (
    templateId: string,
    file: Blob,
    previewToken: string,
    mode?: string,
  ) => Promise<ChildImportConfirmResult>;
  close: () => void;
  restoreFocus: () => void;
  onImported: (result: ChildImportConfirmResult) => void;
  open?: boolean;
  onExited?: () => void;
}) {
  const id = useId();
  const access = useAccessState();
  const initialGeneration = useRef(access.generation);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [selectedMode, setSelectedMode] = useState<string>("");
  const [previewState, setPreviewState] = useState<StoredPreviewState | null>(
    null,
  );
  const [previewing, setPreviewing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [downloadingBlank, setDownloadingBlank] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const previewAbort = useRef<AbortController | null>(null);
  const confirmingRef = useRef(false);

  const templatesQuery = useQuery({
    queryKey: templatesQueryKey,
    queryFn: ({ signal }) => listTemplates(signal),
  });

  const templates = templatesQuery.data ?? [];
  const activeTemplate =
    templates.find((item) => item.id === selectedTemplateId) ??
    templates.find((item) => item.isDefault) ??
    templates[0];
  const effectiveTemplateId = activeTemplate?.id ?? "";
  const effectiveMode =
    selectedMode && activeTemplate?.allowedModes.includes(selectedMode)
      ? selectedMode
      : (activeTemplate?.defaultMode ?? "");

  // Release upload state when session changes or dialog unmounts.
  useEffect(() => {
    if (access.generation !== initialGeneration.current) {
      previewAbort.current?.abort();
      setPreviewState(null);
      setErrorMessage(null);
      close();
    }
  }, [access.generation, close]);

  useEffect(() => {
    return () => {
      previewAbort.current?.abort();
    };
  }, []);

  function resetPreview() {
    previewAbort.current?.abort();
    setPreviewState(null);
    setErrorMessage(null);
  }

  async function runPreview(file: File, templateId: string, mode: string) {
    if (!templateId) {
      setErrorMessage("Chưa tải được mẫu nhập Excel.");
      return;
    }
    previewAbort.current?.abort();
    const controller = new AbortController();
    previewAbort.current = controller;
    setPreviewing(true);
    setErrorMessage(null);
    setPreviewState(null);
    try {
      const report = await previewFile(
        templateId,
        file,
        mode || undefined,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setPreviewState({
        file,
        templateId,
        effectiveMode: report.mode,
        report,
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      setErrorMessage(mapChildWorkbookError(error));
    } finally {
      if (!controller.signal.aborted) {
        setPreviewing(false);
      }
    }
  }

  async function handleFileChange(file: File | null) {
    if (!file) {
      resetPreview();
      return;
    }
    let templateId = effectiveTemplateId;
    let mode = effectiveMode;
    if (!templateId) {
      const refreshed = await templatesQuery.refetch();
      const list = refreshed.data ?? [];
      const fallback = list.find((item) => item.isDefault) ?? list[0];
      templateId = fallback?.id ?? "";
      mode = fallback?.defaultMode ?? "";
    }
    await runPreview(file, templateId, mode);
  }

  async function handleConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      confirmingRef.current ||
      previewing ||
      !previewState?.report.valid ||
      !previewState.report.previewToken
    ) {
      return;
    }
    confirmingRef.current = true;
    setConfirming(true);
    setErrorMessage(null);
    try {
      const outcome = await confirmImport(
        previewState.templateId,
        previewState.file,
        previewState.report.previewToken,
        previewState.effectiveMode || undefined,
      );
      setPreviewState(null);
      onImported(outcome);
    } catch (error) {
      if (
        error instanceof HttpError &&
        error.problemCode === "import_preview_stale"
      ) {
        setPreviewState(null);
      }
      setErrorMessage(mapChildWorkbookError(error));
    } finally {
      setConfirming(false);
      confirmingRef.current = false;
    }
  }

  async function handleDownloadBlank() {
    if (!effectiveTemplateId || downloadingBlank) return;
    setDownloadingBlank(true);
    setErrorMessage(null);
    try {
      await downloadBlank(effectiveTemplateId);
    } catch (error) {
      setErrorMessage(mapChildWorkbookError(error));
    } finally {
      setDownloadingBlank(false);
    }
  }

  function handleClose() {
    if (confirming) return;
    resetPreview();
    close();
  }

  const busy = previewing || confirming;
  const canConfirm = Boolean(
    previewState?.report.valid &&
      previewState.report.previewToken &&
      !previewing &&
      !confirming,
  );

  return (
    <FormDialog
      open={open}
      onExited={() => {
        resetPreview();
        onExited?.();
      }}
      id={id}
      title="Nhập Excel"
      description="Chọn tệp .xlsx để xem trước kết quả và xác nhận nhập dữ liệu thiếu nhi."
      close={handleClose}
      restoreFocus={restoreFocus}
      pending={confirming}
      onSubmit={(event) => {
        void handleConfirm(event);
      }}
      footer={
        <>
          {errorMessage && (
            <p
              role="alert"
              className="w-full rounded-field bg-danger-surface p-2 text-sm text-danger"
            >
              {errorMessage}
            </p>
          )}
          <ActionButton
            action="cancel"
            disabled={confirming}
            onClick={handleClose}
          />
          <Button type="submit" disabled={!canConfirm} loading={confirming}>
            Xác nhận nhập
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        {templates.length > 1 && (
          <FormField id={`${id}-template`} label="Mẫu nhập">
            <SelectField
              id={`${id}-template`}
              options={templates.map((item) => ({
                value: item.id,
                label: item.label,
              }))}
              value={effectiveTemplateId}
              onValueChange={(nextId) => {
                setSelectedTemplateId(nextId);
                const nextTemplate = templates.find((t) => t.id === nextId);
                const nextMode = nextTemplate?.defaultMode ?? "";
                setSelectedMode(nextMode);
                if (previewState?.file) {
                  void runPreview(previewState.file, nextId, nextMode);
                }
              }}
              disabled={busy}
            />
          </FormField>
        )}
        {activeTemplate && activeTemplate.allowedModes.length > 1 && (
          <FormField id={`${id}-mode`} label="Chế độ nhập">
            <SelectField
              id={`${id}-mode`}
              options={activeTemplate.allowedModes.map((mode) => ({
                value: mode,
                label: formatImportModeLabel(mode),
              }))}
              value={effectiveMode}
              onValueChange={(nextMode) => {
                setSelectedMode(nextMode);
                if (previewState?.file && effectiveTemplateId) {
                  void runPreview(
                    previewState.file,
                    effectiveTemplateId,
                    nextMode,
                  );
                }
              }}
              disabled={busy}
            />
          </FormField>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={`${id}-file`} className="text-sm font-medium">
            Chọn tệp Excel (.xlsx)
          </label>
          {effectiveTemplateId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={downloadingBlank}
              disabled={busy}
              onClick={() => {
                void handleDownloadBlank();
              }}
            >
              Tải mẫu trống
            </Button>
          )}
        </div>
        <Input
          id={`${id}-file`}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          disabled={busy}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0] ?? null;
            void handleFileChange(file);
          }}
          className="py-2"
        />
        {previewing && (
          <p className="text-sm text-muted" role="status">
            Đang kiểm tra tệp Excel...
          </p>
        )}
        {previewState && (
          <div className="grid gap-2 rounded-field border border-border bg-secondary/40 p-3 text-sm">
            <div className="flex flex-wrap gap-4">
              <span>
                Thêm mới: <strong>{previewState.report.summary.creates}</strong>
              </span>
              <span>
                Cập nhật: <strong>{previewState.report.summary.updates}</strong>
              </span>
              <span>
                Bỏ qua: <strong>{previewState.report.summary.skips}</strong>
              </span>
              <span>
                Lỗi: <strong>{previewState.report.summary.errors}</strong>
              </span>
            </div>
            {previewState.report.errors.length > 0 && (
              <div className="max-h-40 overflow-y-auto rounded-field bg-danger-surface p-2 text-danger">
                <p className="font-medium">Chi tiết lỗi:</p>
                <ul className="mt-1 list-disc pl-5">
                  {previewState.report.errors.slice(0, 20).map((issue, idx) => (
                    <li key={`${issue.row ?? "file"}-${issue.code}-${idx}`}>
                      {issue.row ? `Dòng ${issue.row}: ` : ""}
                      {issue.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </FormDialog>
  );
}
