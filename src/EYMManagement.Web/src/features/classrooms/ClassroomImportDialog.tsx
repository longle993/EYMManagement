import { useId, useRef, useState, type FormEvent } from "react";
import { ActionButton } from "@/components/buttons/ActionButton";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fictionalClassroomImportPreview } from "@/data/mocks/seedClassrooms";
import type { Division } from "@/features/divisions/divisionTypes";
import type { FictionalClassroomPreview } from "./classroomsTypes";

export function ClassroomImportDialog({
  divisions = [],
  close,
  restoreFocus,
  apply,
  open,
  onExited,
}: {
  divisions?: readonly Division[];
  close: () => void;
  restoreFocus: () => void;
  apply: (preview: FictionalClassroomPreview) => Promise<void>;
  open?: boolean;
  onExited?: () => void;
}) {
  const id = useId();
  const [preview, setPreview] = useState<FictionalClassroomPreview>([]);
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
      description="Chọn tệp để xem dữ liệu lớp học minh họa trước khi nhập."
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
              Không thể nhập lớp học. Vui lòng thử lại.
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
              ? fictionalClassroomImportPreview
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
                  Mã lớp
                </th>
                <th scope="col" className="p-2">
                  Tên lớp
                </th>
                <th scope="col" className="p-2">
                  Ngành
                </th>
              </tr>
            </thead>
            <tbody>
              {preview.map((item) => (
                <tr key={item.classCode} className="border-b border-border">
                  <td className="p-2 font-medium">{item.classCode}</td>
                  <td className="p-2">{item.name}</td>
                  <td className="p-2">
                    {divisions.find(
                      (division) =>
                        division.id === item.division ||
                        division.name === item.division,
                    )?.name ?? item.division}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </FormDialog>
  );
}
