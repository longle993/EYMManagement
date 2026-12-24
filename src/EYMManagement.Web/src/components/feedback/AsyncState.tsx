import { AlertCircle, Inbox, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

type AsyncStateProps =
  | { state: "loading" }
  | { state: "empty"; message?: string }
  | { state: "error"; message?: string; retry?: () => void };

export function AsyncState(props: AsyncStateProps) {
  if (props.state === "loading") {
    return (
      <div
        role="status"
        aria-label="Đang tải"
        className="space-y-3 px-5 py-8 text-muted"
      >
        <p className="flex items-center gap-2">
          <LoaderCircle aria-hidden className="size-4 animate-spin" /> Đang tải
          dữ liệu
        </p>
        {[1, 2, 3].map((line) => (
          <div
            key={line}
            className="h-5 animate-pulse rounded-field bg-secondary"
          />
        ))}
      </div>
    );
  }
  if (props.state === "error") {
    return (
      <div
        role="alert"
        className="m-4 space-y-2 rounded-field bg-danger-surface p-4 text-sm text-danger"
      >
        <p className="flex items-center gap-2">
          <AlertCircle aria-hidden className="size-4" />
          {props.message ?? "Không thể tải dữ liệu."}
        </p>
        {props.retry && (
          <Button variant="outline" onClick={props.retry}>
            Thử lại
          </Button>
        )}
      </div>
    );
  }
  return (
    <div className="grid justify-items-center gap-2 px-5 py-10 text-sm text-muted">
      <Inbox aria-hidden className="size-6" />
      {props.message ?? "Không có kết quả phù hợp."}
    </div>
  );
}
