import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Controller, useForm } from "react-hook-form";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { FormField } from "@/components/forms/FormField";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { useAccessState } from "@/features/access";
import type { AcademicYear } from "@/features/academic-years/academicYearsTypes";
import type { Division } from "@/features/divisions/divisionTypes";
import { classroomDraftSchema } from "./classroomsSchema";
import {
  ClassroomRuleError,
  type Classroom,
  type ClassroomDraft,
  type ClassroomId,
  type LiveClassroomRecord,
} from "./classroomsTypes";

export function ClassroomEditorDialog({
  classroom,
  loadDetail,
  academicYears,
  currentAcademicYear = null,
  isRestrictedYearScope = false,
  divisions,
  yearNameById,
  divisionNameById,
  onLoadMoreYears,
  loadingMoreYears = false,
  onLoadMoreDivisions,
  loadingMoreDivisions = false,
  academicYearLookupUnavailable = false,
  divisionLookupUnavailable = false,
  academicYearLookupMessage,
  divisionLookupMessage,
  close,
  restoreFocus,
  save,
  open,
  onExited,
}: {
  classroom?: Classroom;
  loadDetail?: (
    id: ClassroomId,
    signal?: AbortSignal,
  ) => Promise<LiveClassroomRecord>;
  academicYears: readonly AcademicYear[];
  currentAcademicYear?: AcademicYear | null;
  isRestrictedYearScope?: boolean;
  divisions: readonly Division[];
  yearNameById?: ReadonlyMap<string, string>;
  divisionNameById?: ReadonlyMap<string, string>;
  onLoadMoreYears?: () => void;
  loadingMoreYears?: boolean;
  onLoadMoreDivisions?: () => void;
  loadingMoreDivisions?: boolean;
  academicYearLookupUnavailable?: boolean;
  divisionLookupUnavailable?: boolean;
  academicYearLookupMessage?: string | null;
  divisionLookupMessage?: string | null;
  close: () => void;
  restoreFocus: () => void;
  save: (values: ClassroomDraft) => Promise<void>;
  open?: boolean;
  onExited?: () => void;
}) {
  const id = useId();
  const access = useAccessState();
  const [discard, setDiscard] = useState(false);
  const [discardClosing, setDiscardClosing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const discardTrigger = useRef<HTMLElement | null>(null);
  const submitting = useRef(false);
  const isEditing = Boolean(classroom);
  const needsFreshRead = Boolean(classroom && loadDetail);
  const detailQuery = useQuery({
    queryKey: ["classrooms", "editor-detail", access.generation, classroom?.id],
    queryFn: () => loadDetail!(classroom!.id),
    enabled: needsFreshRead && open !== false,
    staleTime: 1_000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
  const effectiveClassroom = needsFreshRead ? detailQuery.data : classroom;
  const yearLockedToCurrent = !isEditing && isRestrictedYearScope;
  const scopedAcademicYears = yearLockedToCurrent
    ? currentAcademicYear
      ? [currentAcademicYear]
      : []
    : academicYears;
  const yearOptions = scopedAcademicYears.map((year) => ({
    value: year.id,
    label: year.name,
  }));
  const divisionOptions = divisions.map((division) => ({
    value: division.id,
    label: division.name,
  }));
  const initialDivision = effectiveClassroom
    ? (effectiveClassroom.divisionId ??
      ("division" in effectiveClassroom
        ? divisions.find((d) => d.name === effectiveClassroom.division)?.id
        : undefined) ??
      "")
    : "";
  const {
    control,
    register,
    reset,
    getValues,
    setValue,
    setError,
    handleSubmit,
    formState: { isDirty, isSubmitting, errors },
  } = useForm<ClassroomDraft>({
    resolver: zodResolver(classroomDraftSchema),
    defaultValues: effectiveClassroom
      ? {
          academicYearId: effectiveClassroom.academicYearId,
          classCode: effectiveClassroom.classCode,
          name: effectiveClassroom.name,
          division: initialDivision,
        }
      : {
          academicYearId: yearLockedToCurrent
            ? (currentAcademicYear?.id ?? "")
            : "",
          classCode: "",
          name: "",
          division: "",
        },
  });

  useEffect(() => {
    if (!needsFreshRead || !detailQuery.data) return;
    reset({
      academicYearId: detailQuery.data.academicYearId,
      classCode: detailQuery.data.classCode,
      name: detailQuery.data.name,
      division: detailQuery.data.divisionId,
    });
  }, [needsFreshRead, detailQuery.data, reset]);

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

  useEffect(() => {
    if (!yearLockedToCurrent) return;
    const nextYearId = currentAcademicYear?.id ?? "";
    if (getValues("academicYearId") !== nextYearId) {
      setValue("academicYearId", nextYearId, { shouldValidate: false });
    }
  }, [yearLockedToCurrent, currentAcademicYear?.id, getValues, setValue]);

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    if (
      !isEditing &&
      (academicYearLookupUnavailable ||
        (yearLockedToCurrent && !currentAcademicYear) ||
        (!scopedAcademicYears.some((year) => year.id === values.academicYearId) &&
          !yearNameById?.has(values.academicYearId)))
    ) {
      setError("academicYearId", {
        message: "Năm học đã chọn không còn khả dụng. Vui lòng chọn lại.",
      });
      return;
    }
    if (
      divisionLookupUnavailable ||
      (!divisions.some((division) => division.id === values.division) &&
        !divisionNameById?.has(values.division))
    ) {
      setError("division", {
        message: "Ngành đã chọn không còn khả dụng. Vui lòng chọn lại.",
      });
      return;
    }
    try {
      await save(values);
    } catch (error) {
      if (error instanceof ClassroomRuleError && error.field) {
        setError(error.field, { message: error.message });
      } else if (error instanceof ClassroomRuleError) {
        setServerError(error.message);
      } else {
        setServerError("Không thể lưu lớp học. Vui lòng thử lại.");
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
  const codeId = `${id}-classCode`;
  const nameId = `${id}-name`;
  const divisionId = `${id}-division`;
  const busy = isSubmitting || (needsFreshRead && detailQuery.isPending);
  const saveBlockedByLookup =
    (!isEditing &&
      (academicYearLookupUnavailable ||
        (yearLockedToCurrent && !currentAcademicYear))) ||
    divisionLookupUnavailable;

  if (needsFreshRead && (detailQuery.isPending || detailQuery.isError)) {
    return (
      <FormDialog
        open={open}
        onExited={onExited}
        id={id}
        title="Chỉnh sửa lớp học"
        description="Đang tải thông tin lớp học mới nhất."
        close={close}
        restoreFocus={restoreFocus}
        onSubmit={(event) => event.preventDefault()}
        pending={detailQuery.isPending}
        footer={<ActionButton action="cancel" label="Đóng" onClick={close} />}
      >
        {detailQuery.isPending ? (
          <AsyncState state="loading" />
        ) : (
          <AsyncState
            state="error"
            message="Không thể tải thông tin lớp học. Không thể lưu chỉnh sửa."
            retry={() => {
              void detailQuery.refetch();
            }}
          />
        )}
      </FormDialog>
    );
  }

  return (
    <>
      <FormDialog
        open={open}
        onExited={onExited}
        id={id}
        title={isEditing ? "Chỉnh sửa lớp học" : "Thêm lớp học"}
        description={
          isEditing
            ? "Năm học và mã lớp giữ nguyên sau khi tạo; bạn có thể cập nhật tên lớp và ngành."
            : "Nhập thông tin lớp học theo năm học và ngành."
        }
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
            (!isEditing && academicYearLookupUnavailable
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
                selectedOption={
                  field.value && yearNameById?.has(field.value)
                    ? {
                        value: field.value,
                        label: yearNameById.get(field.value)!,
                      }
                    : undefined
                }
                value={field.value || null}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                onLoadMore={!yearLockedToCurrent ? onLoadMoreYears : undefined}
                loadingMore={loadingMoreYears}
                placeholder={
                  academicYearLookupUnavailable
                    ? (academicYearLookupMessage ?? "Không có dữ liệu năm học")
                    : "Chọn năm học"
                }
                disabled={
                  busy ||
                  isEditing ||
                  yearLockedToCurrent ||
                  academicYearLookupUnavailable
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
        <FormField id={codeId} label="Mã lớp" error={errors.classCode?.message}>
          <Input
            {...register("classCode")}
            id={codeId}
            autoComplete="off"
            maxLength={30}
            required
            disabled={busy || isEditing}
            aria-invalid={errors.classCode ? true : undefined}
            aria-describedby={errors.classCode ? `${codeId}-error` : undefined}
          />
        </FormField>
        <FormField id={nameId} label="Tên lớp" error={errors.name?.message}>
          <Input
            {...register("name")}
            id={nameId}
            autoComplete="off"
            maxLength={100}
            required
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? `${nameId}-error` : undefined}
          />
        </FormField>
        <FormField
          id={divisionId}
          label="Ngành"
          error={
            errors.division?.message ??
            (divisionLookupUnavailable
              ? (divisionLookupMessage ?? undefined)
              : undefined)
          }
        >
          <Controller
            name="division"
            control={control}
            render={({ field, fieldState }) => (
              <SelectField
                ref={field.ref}
                id={divisionId}
                options={divisionOptions}
                selectedOption={
                  field.value && divisionNameById?.has(field.value)
                    ? {
                        value: field.value,
                        label: divisionNameById.get(field.value)!,
                      }
                    : undefined
                }
                value={field.value || null}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                onLoadMore={onLoadMoreDivisions}
                loadingMore={loadingMoreDivisions}
                placeholder={
                  divisionLookupUnavailable
                    ? (divisionLookupMessage ?? "Không có dữ liệu ngành")
                    : "Chọn ngành"
                }
                disabled={busy || divisionLookupUnavailable}
                searchable
                aria-invalid={fieldState.invalid || undefined}
                aria-describedby={
                  fieldState.invalid ? `${divisionId}-error` : undefined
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
