import { useId, useRef, useState, type FormEvent } from "react";
import { ActionButton } from "@/components/buttons/ActionButton";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fictionalCatechistImportPreview } from "@/data/mocks/seedCatechists";
import { formatDisplayDate } from "@/lib/date-only";
import type { FictionalCatechistPreview } from "./catechistsTypes";

export function CatechistImportDialog({
  close,
  restoreFocus,
  apply,
  open,
  onExited,
}: {
  close: () => void;
  restoreFocus: () => void;
  apply: (preview: FictionalCatechistPreview) => Promise<void>;
  open?: boolean;
  onExited?: () => void;
}) {
  const id = useId();
  const [preview, setPreview] = useState<FictionalCatechistPreview>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const submitting = useRef(false);

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !preview.length) return;
    submitting.current = true;
    setPending(true);
    setError(false);
    try {
      await apply(preview);
    } catch {
      setError(true);
    } finally {
      setPending(false);
      submitting.current = false;
    }
  }

  return (
    <FormDialog
      open={open}
      onExited={onExited}
      id={id}
      title="Nhập Excel"
      description="Chọn tệp để xem dữ liệu giáo lý viên minh họa trước khi nhập."
      close={close}
      restoreFocus={restoreFocus}
      pending={pending}
      onSubmit={(event) => {
        void confirm(event);
      }}
      footer={
        <>
          {error && (
            <p role="alert" className="w-full text-sm text-danger">
              Không thể nhập giáo lý viên. Vui lòng thử lại.
            </p>
          )}
          <ActionButton action="cancel" disabled={pending} onClick={close} />
          <Button type="submit" disabled={!preview.length} loading={pending}>
            Xác nhận nhập
          </Button>
        </>
      }
    >
      <label htmlFor={`${id}-file`} className="text-sm font-medium">
        Chọn tệp Excel
      </label>
      <Input
        id={`${id}-file`}
        type="file"
        accept=".xlsx,.xls"
        disabled={pending}
        onChange={(event) =>
          setPreview(
            event.currentTarget.files?.length
              ? fictionalCatechistImportPreview
              : [],
          )
        }
        className="mt-2 py-2"
      />
      {preview.length > 0 && (
        <div className="overflow-x-auto">
          <table
            className="w-full text-left text-sm"
            aria-label="Xem trước dữ liệu mẫu"
          >
            <thead className="bg-secondary">
              <tr>
                <th scope="col" className="p-2">
                  Tên thánh
                </th>
                <th scope="col" className="p-2">
                  Họ và tên
                </th>
                <th scope="col" className="p-2">
                  Ngày sinh
                </th>
              </tr>
            </thead>
            <tbody>
              {preview.map((item) => (
                <tr
                  key={`${item.surnameAndMiddleName}-${item.givenName}`}
                  className="border-b border-border"
                >
                  <td className="p-2">{item.saintName || "—"}</td>
                  <td className="p-2">
                    {item.surnameAndMiddleName} {item.givenName}
                  </td>
                  <td className="p-2">{formatDisplayDate(item.dateOfBirth)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </FormDialog>
  );
}
