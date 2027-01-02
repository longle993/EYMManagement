import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { SelectField } from "@/components/ui/select-field";
import type { AcademicYear } from "@/features/academic-years/academicYearsTypes";
import {
  formatCatechistFullName,
  type Catechist,
} from "@/features/catechists";
import { catechistAssignmentDraftSchema } from "./catechistAssignmentSchema";
import {
  CatechistAssignmentRuleError,
  type AssignmentClassroomOption,
  type CatechistAssignmentDraft,
} from "./catechistAssignmentTypes";

export function CatechistAssignmentEditorDialog({
  academicYears,
  currentAcademicYear = null,
  isRestrictedYearScope = false,
  classrooms,
  catechists,
  academicYearLookupUnavailable = false,
  classroomLookupUnavailable = false,
  catechistLookupUnavailable = false,
  academicYearLookupMessage,
  classroomLookupMessage,
  catechistLookupMessage,
  close,
  restoreFocus,
  save,
  open,
  onExited,
}: {
  academicYears: readonly AcademicYear[];
  currentAcademicYear?: AcademicYear | null;
  isRestrictedYearScope?: boolean;
  classrooms: readonly AssignmentClassroomOption[];
  catechists: readonly Catechist[];
  academicYearLookupUnavailable?: boolean;
  classroomLookupUnavailable?: boolean;
  catechistLookupUnavailable?: boolean;
  academicYearLookupMessage?: string | null;
  classroomLookupMessage?: string | null;
  catechistLookupMessage?: string | null;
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
  const initializedDefaultYear = useRef(Boolean(currentAcademicYear?.id));

  const yearLockedToCurrent = isRestrictedYearScope;
  const scopedAcademicYears = useMemo(
    () =>
      yearLockedToCurrent
        ? currentAcademicYear
          ? [currentAcademicYear]
          : []
        : academicYears,
    [yearLockedToCurrent, currentAcademicYear, academicYears],
  );

  const {
    control,
    setError,
    setValue,
    handleSubmit,
    formState: { isDirty, isSubmitting, errors },
  } = useForm<CatechistAssignmentDraft>({
    resolver: zodResolver(catechistAssignmentDraftSchema),
    defaultValues: {
      academicYearId: currentAcademicYear?.id ?? "",
      classroomId: "",
      catechistId: "",
    },
  });

  const selectedYearId = useWatch({ control, name: "academicYearId" });
  const selectedClassroomId = useWatch({ control, name: "classroomId" });
  const selectedCatechistId = useWatch({ control, name: "catechistId" });

  const yearOptions = scopedAcademicYears.map((year) => ({
    value: year.id,
    label: year.name,
  }));
  const filteredClassrooms = useMemo(
    () =>
      selectedYearId
        ? classrooms.filter((item) => item.academicYearId === selectedYearId)
        : [],
    [selectedYearId, classrooms],
  );
  const classroomOptions = filteredClassrooms.map((item) => ({
    value: item.id,
    label: `${item.classCode} — ${item.name}`,
  }));
  const catechistOptions = catechists.map((item) => ({
    value: item.id,
    label: formatCatechistFullName(item),
  }));

  // Keep form IDs synchronized with authoritative current options.
  useEffect(() => {
    if (yearLockedToCurrent) {
      const targetYearId = currentAcademicYear?.id ?? "";
      if (selectedYearId !== targetYearId) {
        setValue("academicYearId", targetYearId, { shouldDirty: false });
      }
      return;
    }
    if (
      !initializedDefaultYear.current &&
      !selectedYearId &&
      currentAcademicYear?.id &&
      scopedAcademicYears.some((item) => item.id === currentAcademicYear.id)
    ) {
      initializedDefaultYear.current = true;
      setValue("academicYearId", currentAcademicYear.id, { shouldDirty: false });
      return;
    }
    if (
      selectedYearId &&
      !scopedAcademicYears.some((item) => item.id === selectedYearId)
    ) {
      setValue("academicYearId", "", { shouldDirty: false });
    }
  }, [
    yearLockedToCurrent,
    currentAcademicYear?.id,
    scopedAcademicYears,
    selectedYearId,
    setValue,
  ]);

  useEffect(() => {
    if (
      selectedClassroomId &&
      !filteredClassrooms.some((item) => item.id === selectedClassroomId)
    ) {
      setValue("classroomId", "", { shouldDirty: false });
    }
  }, [filteredClassrooms, selectedClassroomId, setValue]);

  useEffect(() => {
    if (
      selectedCatechistId &&
      !catechists.some((item) => item.id === selectedCatechistId)
    ) {
      setValue("catechistId", "", { shouldDirty: false });
    }
  }, [catechists, selectedCatechistId, setValue]);

  const saveBlockedByLookup =
    academicYearLookupUnavailable ||
    (yearLockedToCurrent && !currentAcademicYear) ||
    classroomLookupUnavailable ||
    catechistLookupUnavailable;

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
    if (saveBlockedByLookup) {
      setServerError(
        "Danh mục tham chiếu chưa sẵn sàng hoặc đã thay đổi phạm vi. Vui lòng thử lại.",
      );
      return;
    }

    const validYear = yearLockedToCurrent
      ? currentAcademicYear?.id === values.academicYearId
      : scopedAcademicYears.some((item) => item.id === values.academicYearId);
    if (!validYear) {
      setError("academicYearId", {
        message: "Năm học đã chọn không còn hợp lệ trong phạm vi hiện tại.",
      });
      return;
    }

    const validClassroom = classrooms.some(
      (item) =>
        item.id === values.classroomId &&
        item.academicYearId === values.academicYearId,
    );
    if (!validClassroom) {
      setError("classroomId", {
        message: "Lớp học đã chọn không thuộc năm học hợp lệ hiện tại.",
      });
      return;
    }

    const validCatechist = catechists.some(
      (item) => item.id === values.catechistId,
    );
    if (!validCatechist) {
      setError("catechistId", {
        message: "Giáo lý viên đã chọn không còn trong danh sách hợp lệ.",
      });
      return;
    }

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
    if (submitting.current || saveBlockedByLookup) return;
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
            <ActionButton
              action="save"
              type="submit"
              disabled={saveBlockedByLookup}
              loading={busy}
            />
          </>
        }
      >
        <FormField
          id={yearId}
          label="Năm học"
          error={
            errors.academicYearId?.message ??
            (academicYearLookupUnavailable
              ? (academicYearLookupMessage ?? undefined)
              : undefined)
          }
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
                placeholder={
                  academicYearLookupUnavailable
                    ? (academicYearLookupMessage ?? "Không có dữ liệu năm học")
                    : "Chọn năm học"
                }
                disabled={
                  busy || yearLockedToCurrent || academicYearLookupUnavailable
                }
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
          error={
            errors.classroomId?.message ??
            (classroomLookupUnavailable
              ? (classroomLookupMessage ?? undefined)
              : undefined)
          }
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
                  classroomLookupUnavailable
                    ? (classroomLookupMessage ?? "Không có dữ liệu lớp học")
                    : selectedYearId
                      ? "Chọn lớp học"
                      : "Chọn năm học trước"
                }
                disabled={
                  busy || !selectedYearId || classroomLookupUnavailable
                }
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
          error={
            errors.catechistId?.message ??
            (catechistLookupUnavailable
              ? (catechistLookupMessage ?? undefined)
              : undefined)
          }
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
                placeholder={
                  catechistLookupUnavailable
                    ? (catechistLookupMessage ?? "Không có dữ liệu giáo lý viên")
                    : "Chọn giáo lý viên"
                }
                disabled={busy || catechistLookupUnavailable}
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
