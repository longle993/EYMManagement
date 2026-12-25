import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useRef, useState, type FormEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { SelectField } from "@/components/ui/select-field";
import type { AcademicYear } from "@/features/academic-years/academicYearsTypes";
import type { Catechist } from "@/features/catechists/catechistsTypes";
import type { Classroom } from "@/features/classrooms/classroomsTypes";
import { formatCatechistFullName } from "./catechistAssignmentsDemoService";
import { catechistAssignmentDraftSchema } from "./catechistAssignmentSchema";
import {
  CatechistAssignmentRuleError,
  type CatechistAssignmentDraft,
} from "./catechistAssignmentTypes";

export function CatechistAssignmentEditorDialog({
  academicYears,
  classrooms,
  catechists,
  close,
  restoreFocus,
  save,
  open,
  onExited,
}: {
  academicYears: readonly AcademicYear[];
  classrooms: readonly Classroom[];
  catechists: readonly Catechist[];
  close: () => void;
  restoreFocus: () => void;
  save: (values: CatechistAssignmentDraft) => Promise<void>;
  open?: boolean;
  onExited?: () => void;
}) {
  const id = useId();
  const [discard, setDiscard] = useState(false);
  const [discardClosing, setDiscardClosing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const discardTrigger = useRef<HTMLElement | null>(null);
  const submitting = useRef(false);

  const {
    control,
    setError,
    setValue,
    handleSubmit,
    formState: { isDirty, isSubmitting, errors },
  } = useForm<CatechistAssignmentDraft>({
    resolver: zodResolver(catechistAssignmentDraftSchema),
    defaultValues: {
      academicYearId: "",
      classroomId: "",
      catechistId: "",
    },
  });

  const selectedYearId = useWatch({ control, name: "academicYearId" });
  const selectedClassroomId = useWatch({ control, name: "classroomId" });

  const yearOptions = academicYears.map((year) => ({
    value: year.id,
    label: year.name,
  }));
  const filteredClassrooms = selectedYearId
    ? classrooms.filter((item) => item.academicYearId === selectedYearId)
    : [];
  const classroomOptions = filteredClassrooms.map((item) => ({
    value: item.id,
    label: `${item.classCode} — ${item.name}`,
  }));
  const catechistOptions = catechists.map((item) => ({
    value: item.id,
    label: formatCatechistFullName(item),
  }));

  function requestClose() {
    if (submitting.current) return;
    if (!isDirty) {
      close();
      return;
    }
    discardTrigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setDiscardClosing(false);
    setDiscard(true);
  }

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await save(values);
    } catch (error) {
      if (error instanceof CatechistAssignmentRuleError && error.field) {
        setError(error.field, { message: error.message });
      } else if (error instanceof CatechistAssignmentRuleError) {
        setServerError(error.message);
      } else {
        setServerError("Không thể lưu phân công. Vui lòng thử lại.");
      }
    }
  });

  function attemptSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    void submit(event).finally(() => {
      submitting.current = false;
    });
  }

  const yearId = `${id}-academicYearId`;
  const classroomId = `${id}-classroomId`;
  const catechistId = `${id}-catechistId`;
  const busy = isSubmitting;

  return (
    <>
      <FormDialog
        open={open}
        onExited={onExited}
        id={id}
        title="Phân công giáo lý viên"
        description="Chọn năm học, lớp học và giáo lý viên để phân công."
        close={requestClose}
        restoreFocus={restoreFocus}
        onSubmit={attemptSubmit}
        pending={busy}
        footer={
          <>
            {serverError && (
              <p
                role="alert"
                className="w-full rounded-field bg-danger-surface p-2 text-sm text-danger"
              >
                {serverError}
              </p>
            )}
            <ActionButton
              action="cancel"
              disabled={busy}
              onClick={requestClose}
            />
            <ActionButton action="save" type="submit" loading={busy} />
          </>
        }
      >
        <FormField
          id={yearId}
          label="Năm học"
          error={errors.academicYearId?.message}
        >
          <Controller
            name="academicYearId"
            control={control}
            render={({ field, fieldState }) => (
              <SelectField
                ref={field.ref}
                id={yearId}
                options={yearOptions}
                value={
                  yearOptions.find((option) => option.value === field.value)
                    ?.value ?? null
                }
                onValueChange={(nextYearId) => {
                  field.onChange(nextYearId);
                  if (selectedClassroomId) {
                    const currentClassroom = classrooms.find(
                      (c) => c.id === selectedClassroomId,
                    );
                    if (
                      !currentClassroom ||
                      currentClassroom.academicYearId !== nextYearId
                    ) {
                      setValue("classroomId", "", { shouldDirty: true });
                    }
                  }
                }}
                onBlur={field.onBlur}
                placeholder="Chọn năm học"
                disabled={busy}
                searchable
                aria-invalid={fieldState.invalid || undefined}
                aria-describedby={
                  fieldState.invalid ? `${yearId}-error` : undefined
                }
              />
            )}
          />
        </FormField>
        <FormField
          id={classroomId}
          label="Lớp học"
          error={errors.classroomId?.message}
        >
          <Controller
            name="classroomId"
            control={control}
            render={({ field, fieldState }) => (
              <SelectField
                ref={field.ref}
                id={classroomId}
                options={classroomOptions}
                value={
                  classroomOptions.find(
                    (option) => option.value === field.value,
                  )?.value ?? null
                }
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                placeholder={
                  selectedYearId ? "Chọn lớp học" : "Chọn năm học trước"
                }
                disabled={busy || !selectedYearId}
                searchable
                aria-invalid={fieldState.invalid || undefined}
                aria-describedby={
                  fieldState.invalid ? `${classroomId}-error` : undefined
                }
              />
            )}
          />
        </FormField>
        <FormField
          id={catechistId}
          label="Giáo lý viên"
          error={errors.catechistId?.message}
        >
          <Controller
            name="catechistId"
            control={control}
            render={({ field, fieldState }) => (
              <SelectField
                ref={field.ref}
                id={catechistId}
                options={catechistOptions}
                value={
                  catechistOptions.find(
                    (option) => option.value === field.value,
                  )?.value ?? null
                }
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                placeholder="Chọn giáo lý viên"
                disabled={busy}
                searchable
                aria-invalid={fieldState.invalid || undefined}
                aria-describedby={
                  fieldState.invalid ? `${catechistId}-error` : undefined
                }
              />
            )}
          />
        </FormField>
      </FormDialog>
      {discard && (
        <ConfirmationDialog
          open={!discardClosing && open !== false}
          onExited={() => setDiscard(false)}
          title="Bỏ thay đổi?"
          text="Bạn có thay đổi chưa lưu. Bạn muốn bỏ các thay đổi này?"
          safeLabel="Tiếp tục chỉnh sửa"
          actionLabel="Bỏ thay đổi"
          onCancel={() => setDiscardClosing(true)}
          onConfirm={() => {
            setDiscardClosing(true);
            close();
          }}
          restoreFocus={() => {
            if (open !== false && discardTrigger.current?.isConnected)
              discardTrigger.current.focus();
          }}
        />
      )}
    </>
  );
}
