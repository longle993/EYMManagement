import { useQuery } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";
import { ActionButton } from "@/components/buttons/ActionButton";
import { FormDialog } from "@/components/dialogs/FormDialog";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { useAccessSession, useAccessState } from "@/features/access";
import { formatCatechistFullName } from "@/features/catechists";
import { usePagedOptions } from "@/hooks/usePagedOptions";
import { formatDisplayDate } from "@/lib/date-only";
import { getApiCatalogCatechistsPaged } from "@/services/generated/catechists/catechists";
import {
  getApiCatalogLessonSchedules,
  getApiCatalogLessonSchedulesById,
} from "@/services/generated/lesson-schedules/lesson-schedules";
import {
  CatechistAttendanceRuleError,
  type CatechistAttendanceRecord,
} from "./catechistAttendanceService";
import { validateCheckedInAt } from "./catechistAttendanceTime";

export function CatechistAttendanceEditorDialog({
  record,
  now = () => new Date(),
  recoveryMessage,
  recovering,
  retryRecovery,
  close,
  restoreFocus,
  onCreate,
  onUpdate,
}: {
  record?: CatechistAttendanceRecord;
  now?: () => Date;
  recoveryMessage?: string;
  recovering?: boolean;
  retryRecovery?: () => void;
  close: () => void;
  restoreFocus: () => void;
  onCreate?: (input: {
    catechistId: string;
    scheduleId: string;
    lessonDate: string;
    checkedInAt: string;
  }) => Promise<void>;
  onUpdate?: (
    record: CatechistAttendanceRecord,
    checkedInAt: string,
  ) => Promise<void>;
}) {
  const id = useId();
  const session = useAccessSession();
  const access = useAccessState();
  const isEditing = Boolean(record);

  const [catechistId, setCatechistId] = useState<string | null>(
    record?.catechistId ?? null,
  );
  const [catechistLabel, setCatechistLabel] = useState<string | null>(null);
  const [catechistSearch, setCatechistSearch] = useState("");
  const [scheduleId, setScheduleId] = useState<string | null>(
    record?.scheduleId ?? null,
  );
  const [scheduleLabel, setScheduleLabel] = useState<string | null>(null);
  const [lessonDate, setLessonDate] = useState<string | null>(
    record?.lessonDate ?? null,
  );
  const [checkedInAt, setCheckedInAt] = useState<string>(
    record?.checkedInAt ?? "",
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedCatSearch = catechistSearch.trim();
  const catechistsPicker = usePagedOptions({
    queryKey: [
      "catechist-attendance",
      "picker",
      "catechists",
      access.generation,
      access.accessRevision,
      trimmedCatSearch,
    ],
    enabled: !isEditing && access.permissions.has("CATECHIST:VIEW"),
    pageSize: 25,
    fetchPage: async (page, pageSize) => {
      const raw = await session.withToken((token, signal) =>
        getApiCatalogCatechistsPaged(
          { page, pageSize, ...(trimmedCatSearch ? { q: trimmedCatSearch } : {}) },
          { bearerToken: token, signal },
        ),
      );
      return {
        items: raw.items,
        page: Number(raw.page),
        pageSize: Number(raw.pageSize),
        totalCount: Number(raw.totalCount),
      };
    },
    toOption: (item) => ({
      value: item.id,
      label: formatCatechistFullName({
        saintName: item.saintName ?? "",
        surnameAndMiddleName: item.surnameAndMiddleName,
        givenName: item.givenName,
      }),
    }),
  });

  const schedulesPicker = usePagedOptions({
    queryKey: [
      "catechist-attendance",
      "picker",
      "schedules",
      access.generation,
      access.accessRevision,
    ],
    enabled: !isEditing && access.permissions.has("LESSON_SCHEDULE:VIEW"),
    pageSize: 25,
    fetchPage: async (page, pageSize) => {
      const raw = await session.withToken((token, signal) =>
        getApiCatalogLessonSchedules(
          { page, pageSize, status: "active" },
          { bearerToken: token, signal },
        ),
      );
      return {
        items: raw.items,
        page: Number(raw.page),
        pageSize: Number(raw.pageSize),
        totalCount: Number(raw.totalCount),
      };
    },
    toOption: (item) => ({ value: item.id, label: item.name }),
  });

  const scheduleDetailQuery = useQuery({
    queryKey: [
      "catechist-attendance",
      "schedule-detail",
      access.generation,
      access.accessRevision,
      scheduleId,
    ],
    enabled:
      !isEditing &&
      Boolean(scheduleId) &&
      access.permissions.has("LESSON_SCHEDULE:VIEW"),
    retry: false,
    staleTime: 1_000,
    queryFn: () =>
      session.withToken((token, signal) =>
        getApiCatalogLessonSchedulesById(scheduleId!, {
          bearerToken: token,
          signal,
        }),
      ),
  });

  const lessonOptions = (scheduleDetailQuery.data?.lessons ?? [])
    .filter((lesson): lesson is { date: string; startTime: string; endTime: string } =>
      Boolean(lesson.date && lesson.startTime && lesson.endTime),
    )
    .map((lesson) => ({
      value: lesson.date,
      label: `${formatDisplayDate(lesson.date)} (${lesson.startTime.slice(0, 5)}–${lesson.endTime.slice(0, 5)})`,
    }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || recoveryMessage) return;
    setError(null);

    const targetLessonDate = isEditing ? record!.lessonDate : lessonDate;
    if (!isEditing) {
      if (!catechistId) {
        setError("Vui lòng chọn giáo lý viên.");
        return;
      }
      if (!scheduleId) {
        setError("Vui lòng chọn lịch điểm danh.");
        return;
      }
      if (!targetLessonDate) {
        setError("Vui lòng chọn buổi học.");
        return;
      }
    }

    const validationError = validateCheckedInAt(
      checkedInAt,
      targetLessonDate!,
      now(),
    );
    if (validationError) {
      setError(validationError);
      return;
    }

    setPending(true);
    try {
      if (isEditing && record && onUpdate) {
        await onUpdate(record, checkedInAt.trim());
      } else if (onCreate) {
        await onCreate({
          catechistId: catechistId!,
          scheduleId: scheduleId!,
          lessonDate: targetLessonDate!,
          checkedInAt: checkedInAt.trim(),
        });
      }
      close();
    } catch (err) {
      setError(
        err instanceof CatechistAttendanceRuleError
          ? err.message
          : "Không thể lưu lượt điểm danh. Vui lòng thử lại.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <FormDialog
      id={id}
      title={isEditing ? "Sửa giờ điểm danh" : "Thêm điểm danh giáo lý viên"}
      description={
        isEditing
          ? "Cập nhật thời điểm điểm danh theo giờ Việt Nam (giữ đúng giây)."
          : "Ghi nhận lượt điểm danh giáo lý viên cho một buổi học."
      }
      close={() => {
        if (!pending) close();
      }}
      restoreFocus={restoreFocus}
      pending={pending}
      onSubmit={(event) => {
        void handleSubmit(event);
      }}
      footer={
        <>
          {(recoveryMessage || error) && (
            <p
              role="alert"
              className="w-full rounded-field bg-danger-surface p-2 text-sm text-danger"
            >
              {recoveryMessage ?? error}
            </p>
          )}
          {retryRecovery && (
            <Button type="button" variant="outline" disabled={pending || recovering} onClick={retryRecovery}>
              Thử lại
            </Button>
          )}
          <ActionButton
            action="cancel"
            disabled={pending}
            onClick={close}
          />
          <ActionButton action="save" type="submit" loading={pending} disabled={Boolean(recoveryMessage)} />
        </>
      }
    >
      {!isEditing && (
        <>
          <FormField id={`${id}-catechist`} label="Giáo lý viên">
            <SelectField
              id={`${id}-catechist`}
              options={catechistsPicker.options}
              selectedOption={
                catechistId && catechistLabel
                  ? { value: catechistId, label: catechistLabel }
                  : undefined
              }
              value={catechistId}
              onValueChange={(value) => {
                setCatechistId(value);
                const found = catechistsPicker.options.find(
                  (o) => o.value === value,
                );
                if (found) setCatechistLabel(found.label);
                setError(null);
              }}
              placeholder="Chọn giáo lý viên"
              disabled={pending}
              searchable
              searchQuery={catechistSearch}
              onSearchQueryChange={setCatechistSearch}
              onLoadMore={
                catechistsPicker.hasNextPage
                  ? () => void catechistsPicker.fetchNextPage()
                  : undefined
              }
              loadingMore={catechistsPicker.isFetchingNextPage}
            />
          </FormField>

          <FormField id={`${id}-schedule`} label="Lịch điểm danh">
            <SelectField
              id={`${id}-schedule`}
              options={schedulesPicker.options}
              selectedOption={
                scheduleId && scheduleLabel
                  ? { value: scheduleId, label: scheduleLabel }
                  : undefined
              }
              value={scheduleId}
              onValueChange={(value) => {
                setScheduleId(value);
                const found = schedulesPicker.options.find(
                  (o) => o.value === value,
                );
                if (found) setScheduleLabel(found.label);
                setLessonDate(null);
                setError(null);
              }}
              placeholder="Chọn lịch điểm danh"
              disabled={pending}
              searchable
              onLoadMore={
                schedulesPicker.hasNextPage
                  ? () => void schedulesPicker.fetchNextPage()
                  : undefined
              }
              loadingMore={schedulesPicker.isFetchingNextPage}
            />
          </FormField>

          <FormField id={`${id}-lesson`} label="Buổi học">
            <SelectField
              id={`${id}-lesson`}
              options={lessonOptions}
              value={lessonDate}
              onValueChange={(value) => {
                setLessonDate(value);
                if (!checkedInAt) {
                  setCheckedInAt(`${value}T08:00:00`);
                }
                setError(null);
              }}
              placeholder={
                !scheduleId
                  ? "Chọn lịch điểm danh trước"
                  : scheduleDetailQuery.isPending
                    ? "Đang tải buổi học..."
                    : "Chọn buổi học"
              }
              disabled={pending || !scheduleId || scheduleDetailQuery.isPending}
              searchable
            />
          </FormField>
        </>
      )}

      <FormField id={`${id}-checkedInAt`} label="Thời điểm điểm danh">
        <Input
          id={`${id}-checkedInAt`}
          value={checkedInAt}
          onChange={(event) => {
            setCheckedInAt(event.target.value);
            setError(null);
          }}
          placeholder="YYYY-MM-DDTHH:mm:ss"
          autoComplete="off"
          disabled={pending}
          required
        />
      </FormField>
    </FormDialog>
  );
}
