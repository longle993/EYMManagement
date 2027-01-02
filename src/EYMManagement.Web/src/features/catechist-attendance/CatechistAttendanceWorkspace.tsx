import {
  skipToken,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { ColumnDef, RowSelectionState } from "@tanstack/react-table";
import { CalendarOff, X } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { ConfirmationDialog } from "@/components/dialogs/ConfirmationDialog";
import { AsyncState } from "@/components/feedback/AsyncState";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { DataTable, TableActions } from "@/components/tables/DataTable";
import { TablePagination } from "@/components/tables/TablePagination";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { useAccessSession, useAccessState } from "@/features/access";
import { formatCatechistFullName } from "@/features/catechists";
import { usePagedOptions } from "@/hooks/usePagedOptions";
import { formatDisplayDate } from "@/lib/date-only";
import {
  getApiCatalogCatechistsById,
  getApiCatalogCatechistsPaged,
} from "@/services/generated/catechists/catechists";
import {
  getApiCatalogLessonSchedules,
  getApiCatalogLessonSchedulesById,
} from "@/services/generated/lesson-schedules/lesson-schedules";
import { AttendanceLeaveDialog } from "./AttendanceLeaveDialog";
import { CatechistAttendanceEditorDialog } from "./CatechistAttendanceEditorDialog";
import {
  createCatechistAttendanceQueryCodec,
  type CatechistAttendanceListQuery,
} from "./catechistAttendanceQuery";
import {
  CatechistAttendanceRuleError,
  createCatechistAttendanceService,
  type AttendanceFilters,
  type CatechistAttendanceRecord,
  type CatechistAttendanceService,
} from "./catechistAttendanceService";
import {
  formatCheckedInAtDisplay,
  getVietnamViewMonth,
} from "./catechistAttendanceTime";
import { MonthFilterField } from "./MonthFilterField";

const DENIED_LABEL = "Không có quyền xem";

type AttendanceDialog =
  | { kind: "create" }
  | { kind: "view"; record: CatechistAttendanceRecord }
  | { kind: "edit"; record: CatechistAttendanceRecord }
  | { kind: "delete"; record: CatechistAttendanceRecord }
  | { kind: "leave"; record?: CatechistAttendanceRecord };

function attendancePageKey(
  generation: number,
  revision: number,
  filters: AttendanceFilters,
) {
  return [
    "catechist-attendance",
    "page",
    generation,
    revision,
    filters.month,
    filters.catechistId,
    filters.scheduleId,
    filters.lessonDate,
    filters.page,
    filters.pageSize,
  ] as const;
}

function canOpenDialog(
  kind: AttendanceDialog["kind"],
  permissions: ReadonlySet<string>,
) {
  if (kind === "create") {
    return permissions.has("CATECHIST_ATTENDANCE:CREATE");
  }
  return (
    permissions.has("CATECHIST_ATTENDANCE:VIEW") &&
    (kind === "view" ||
      permissions.has(
        kind === "edit" ? "CATECHIST_ATTENDANCE:UPDATE" : "CATECHIST_ATTENDANCE:DELETE",
      ))
  );
}

type AttendanceRecovery = {
  generation: number;
  filters: CatechistAttendanceListQuery;
};

function AttendanceDetailDialog({
  record,
  service,
  catechistName,
  scheduleName,
  close,
  restoreFocus,
}: {
  record: CatechistAttendanceRecord;
  service: CatechistAttendanceService;
  catechistName: string;
  scheduleName: string;
  close: () => void;
  restoreFocus: () => void;
}) {
  const id = useId();
  const access = useAccessState();
  const detailQuery = useQuery({
    queryKey: [
      "catechist-attendance",
      "detail",
      access.generation,
      access.accessRevision,
      record.month,
      record.id,
    ],
    enabled: access.permissions.has("CATECHIST_ATTENDANCE:VIEW"),
    retry: false,
    staleTime: 1_000,
    queryFn: ({ signal }) => service.get({ month: record.month, id: record.id }, signal),
  });

  const detail = detailQuery.data ?? record;

  return (
    <Dialog.Root
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
    >
      <DialogContent
        width="md"
        aria-describedby={`${id}-description`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <Dialog.Title className="text-lg font-bold">
              Chi tiết điểm danh giáo lý viên
            </Dialog.Title>
            <Dialog.Description
              id={`${id}-description`}
              className="mt-1 text-sm text-muted"
            >
              Thông tin chi tiết lượt điểm danh đã ghi nhận.
            </Dialog.Description>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Đóng hộp thoại"
            onClick={close}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>

        <div className="min-h-0 space-y-4 overflow-y-auto px-5 py-4 text-sm">
          {detailQuery.isPending ? (
            <AsyncState state="loading" />
          ) : detailQuery.isError ? (
            <AsyncState
              state="error"
              message="Không thể tải chi tiết lượt điểm danh."
              retry={() => void detailQuery.refetch()}
            />
          ) : (
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-muted">Giáo lý viên</dt>
                <dd className="mt-0.5 font-medium">{catechistName}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">
                  Lịch điểm danh
                </dt>
                <dd className="mt-0.5 font-medium">{scheduleName}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">Ngày học</dt>
                <dd className="mt-0.5 font-medium tabular-nums">
                  {formatDisplayDate(detail.lessonDate)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">
                  Thời điểm điểm danh
                </dt>
                <dd className="mt-0.5 font-medium tabular-nums">
                  {formatCheckedInAtDisplay(detail.checkedInAt)}
                </dd>
              </div>
            </dl>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <Button type="button" variant="outline" onClick={close}>
            Đóng
          </Button>
        </div>
      </DialogContent>
    </Dialog.Root>
  );
}

export function CatechistAttendanceWorkspace({
  now = () => new Date(),
}: {
  now?: () => Date;
} = {}) {
  const id = useId();
  const session = useAccessSession();
  const access = useAccessState();
  const client = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const canView = access.permissions.has("CATECHIST_ATTENDANCE:VIEW");
  const canCreate = access.permissions.has("CATECHIST_ATTENDANCE:CREATE");
  const canUpdate = access.permissions.has("CATECHIST_ATTENDANCE:UPDATE");
  const canDelete = access.permissions.has("CATECHIST_ATTENDANCE:DELETE");
  const canViewCatechists = access.permissions.has("CATECHIST:VIEW");
  const canViewSchedules = access.permissions.has("LESSON_SCHEDULE:VIEW");
  const canViewLeaveReason = access.permissions.has(
    "CATECHIST_ATTENDANCE_LEAVE:VIEW",
  );
  const canManageLeave =
    canViewLeaveReason ||
    access.permissions.has("CATECHIST_ATTENDANCE_LEAVE:CREATE") ||
    access.permissions.has("CATECHIST_ATTENDANCE_LEAVE:UPDATE") ||
    access.permissions.has("CATECHIST_ATTENDANCE_LEAVE:DELETE");

  const service = useMemo(
    () => createCatechistAttendanceService(session),
    [session],
  );
  const codec = useMemo(() => createCatechistAttendanceQueryCodec(now), [now]);
  const query = useMemo(
    () => codec.parse(searchParams),
    [codec, searchParams],
  );

  const changeQuery = useCallback(
    (patch: Partial<CatechistAttendanceListQuery>, replace = false) => {
      const next: CatechistAttendanceListQuery = {
        ...query,
        ...patch,
      };
      setSearchParams(codec.serialize(next), { replace });
    },
    [query, codec, setSearchParams],
  );

  const [selection, setSelection] = useState<RowSelectionState>({});
  const [openedDialog, setDialog] = useState<{
    intent: AttendanceDialog;
    generation: number;
    revision: number;
  } | null>(null);
  const dialog =
    openedDialog &&
    access.status === "verified" &&
    openedDialog.generation === access.generation &&
    ((openedDialog.intent.kind === "leave" && canManageLeave) ||
      (openedDialog.intent.kind !== "leave" &&
        openedDialog.revision === access.accessRevision &&
        canOpenDialog(openedDialog.intent.kind, access.permissions)))
      ? openedDialog.intent
      : null;
  // The session's query client keeps recovery active across route changes.
  const recoveryKey = ["attendance-write-recovery", access.generation] as const;
  const { data: recovery } = useQuery<AttendanceRecovery | null>({
    queryKey: recoveryKey,
    queryFn: skipToken,
    gcTime: Infinity,
  });
  const [recovering, setRecovering] = useState(false);
  const recoveryPending = useRef(false);
  const writeBlocked = recovery?.generation === access.generation;
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const restoreDialogFocus = useCallback(() => {
    const previous = triggerRef.current;
    if (previous?.isConnected && !previous.matches(":disabled")) {
      previous.focus();
    } else {
      headingRef.current?.focus();
    }
  }, []);

  // Purge protected leave reason/history whenever VIEW is lost, and dismiss/clear leave dialog
  // state immediately if the last leave grant is revoked so it cannot return later.
  useEffect(() => {
    if (!canViewLeaveReason) {
      void client.cancelQueries({
        queryKey: ["catechist-attendance", "leave-reason"],
      });
      void client.cancelQueries({
        queryKey: ["catechist-attendance", "leave-history"],
      });
      client.removeQueries({
        queryKey: ["catechist-attendance", "leave-reason"],
      });
      client.removeQueries({
        queryKey: ["catechist-attendance", "leave-history"],
      });
    }
    if (!canManageLeave) {
      void client.cancelQueries({
        queryKey: ["catechist-attendance", "leave-state"],
      });
      client.removeQueries({
        queryKey: ["catechist-attendance", "leave-state"],
      });
      if (openedDialog?.intent.kind === "leave") {
        setDialog(null);
        restoreDialogFocus();
      }
    }
  }, [
    canViewLeaveReason,
    canManageLeave,
    access.generation,
    access.accessRevision,
    openedDialog,
    client,
    restoreDialogFocus,
  ]);

  const listQuery = useQuery({
    queryKey: attendancePageKey(access.generation, access.accessRevision, query),
    enabled: canView,
    retry: false,
    staleTime: 1_000,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) => service.page(query, signal),
  });

  // Filter pickers
  const catechistsFilterPicker = usePagedOptions({
    queryKey: [
      "catechist-attendance",
      "filter-catechists",
      access.generation,
    ],
    enabled: canView && canViewCatechists,
    pageSize: 25,
    fetchPage: async (page, pageSize) => {
      const raw = await session.withToken((token, signal) =>
        getApiCatalogCatechistsPaged(
          { page, pageSize },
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

  const schedulesFilterPicker = usePagedOptions({
    queryKey: [
      "catechist-attendance",
      "filter-schedules",
      access.generation,
    ],
    enabled: canView && canViewSchedules,
    pageSize: 25,
    fetchPage: async (page, pageSize) => {
      const raw = await session.withToken((token, signal) =>
        getApiCatalogLessonSchedules(
          { page, pageSize },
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

  const items = useMemo(
    () => (canView ? (listQuery.data?.items ?? []) : []),
    [canView, listQuery.data?.items],
  );

  // Hydrate missing visible names by exact ID
  const loadedCatechistMap = useMemo(
    () => new Map(catechistsFilterPicker.options.map((o) => [o.value, o.label])),
    [catechistsFilterPicker.options],
  );
  const loadedScheduleMap = useMemo(
    () => new Map(schedulesFilterPicker.options.map((o) => [o.value, o.label])),
    [schedulesFilterPicker.options],
  );

  const missingCatechistIds = useMemo(() => {
    if (!canView || !canViewCatechists) return [];
    const ids = new Set<string>();
    for (const r of items) {
      if (!loadedCatechistMap.has(r.catechistId)) ids.add(r.catechistId);
    }
    if (query.catechistId && !loadedCatechistMap.has(query.catechistId)) {
      ids.add(query.catechistId);
    }
    return [...ids];
  }, [canView, canViewCatechists, items, loadedCatechistMap, query.catechistId]);

  const missingScheduleIds = useMemo(() => {
    if (!canView || !canViewSchedules) return [];
    const ids = new Set<string>();
    for (const r of items) {
      if (!loadedScheduleMap.has(r.scheduleId)) ids.add(r.scheduleId);
    }
    if (query.scheduleId && !loadedScheduleMap.has(query.scheduleId)) {
      ids.add(query.scheduleId);
    }
    return [...ids];
  }, [canView, canViewSchedules, items, loadedScheduleMap, query.scheduleId]);

  const hydratedCatechists = useQueries({
    queries: missingCatechistIds.map((catechistId) => ({
      queryKey: [
        "catechist-attendance",
        "cat-name",
        access.generation,
        catechistId,
      ],
      enabled: canViewCatechists,
      retry: false,
      staleTime: 60_000,
      queryFn: async () => {
        const dto = await session.withToken((token, signal) =>
          getApiCatalogCatechistsById(catechistId, {
            bearerToken: token,
            signal,
          }),
        );
        return {
          id: dto.id,
          label: formatCatechistFullName({
            saintName: dto.saintName ?? "",
            surnameAndMiddleName: dto.surnameAndMiddleName,
            givenName: dto.givenName,
          }),
        };
      },
    })),
  });

  const hydratedSchedules = useQueries({
    queries: missingScheduleIds.map((scheduleId) => ({
      queryKey: [
        "catechist-attendance",
        "sched-name",
        access.generation,
        scheduleId,
      ],
      enabled: canViewSchedules,
      retry: false,
      staleTime: 60_000,
      queryFn: async () => {
        const dto = await session.withToken((token, signal) =>
          getApiCatalogLessonSchedulesById(scheduleId, {
            bearerToken: token,
            signal,
          }),
        );
        return { id: dto.id, label: dto.name };
      },
    })),
  });

  const catechistNameById = useMemo(() => {
    const map = new Map(loadedCatechistMap);
    for (const q of hydratedCatechists) {
      if (q.data) map.set(q.data.id, q.data.label);
    }
    return map;
  }, [loadedCatechistMap, hydratedCatechists]);

  const scheduleNameById = useMemo(() => {
    const map = new Map(loadedScheduleMap);
    for (const q of hydratedSchedules) {
      if (q.data?.id && q.data?.label) map.set(q.data.id, q.data.label);
    }
    return map;
  }, [loadedScheduleMap, hydratedSchedules]);

  const resolveCatechistName = useCallback(
    (catechistId: string) =>
      canViewCatechists
        ? (catechistNameById.get(catechistId) ?? "—")
        : DENIED_LABEL,
    [canViewCatechists, catechistNameById],
  );

  const resolveScheduleName = useCallback(
    (scheduleId: string) =>
      canViewSchedules
        ? (scheduleNameById.get(scheduleId) ?? "—")
        : DENIED_LABEL,
    [canViewSchedules, scheduleNameById],
  );

  const refreshRegister = useCallback(async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["catechist-attendance"] }),
      client.invalidateQueries({ queryKey: ["attendance-reporting"] }),
    ]);
  }, [client]);

  function requireWrite(kind: Exclude<AttendanceDialog["kind"], "view" | "leave">) {
    const current = session.state();
    if (
      dialog?.kind !== kind ||
      client.getQueryData(recoveryKey) != null ||
      current.status !== "verified" ||
      current.generation !== access.generation ||
      current.accessRevision !== access.accessRevision ||
      !canOpenDialog(kind, current.permissions)
    ) {
      throw new CatechistAttendanceRuleError(
        "Không thể xác minh quyền thực hiện thao tác điểm danh này.",
        "forbidden",
      );
    }
  }

  async function recheckAttendance(target: AttendanceRecovery) {
    const current = session.state();
    if (
      client.getQueryData(recoveryKey) !== target ||
      recoveryPending.current ||
      current.status !== "verified" ||
      current.generation !== target.generation ||
      !current.permissions.has("CATECHIST_ATTENDANCE:VIEW")
    ) return;
    const queryKey = attendancePageKey(
      current.generation,
      current.accessRevision,
      target.filters,
    );
    recoveryPending.current = true;
    setRecovering(true);
    try {
      await client.cancelQueries({ queryKey, exact: true });
      await client.fetchQuery({
        queryKey,
        queryFn: ({ signal }) => service.page(target.filters, signal),
        staleTime: 0,
        retry: false,
      });
      const verified = session.state();
      if (
        verified.generation !== current.generation ||
        verified.accessRevision !== current.accessRevision ||
        !verified.permissions.has("CATECHIST_ATTENDANCE:VIEW") ||
        client.getQueryData(recoveryKey) !== target
      ) return;

      changeQuery(target.filters, true);
      setSelection({});
      setDialog(null);
      client.setQueryData(recoveryKey, null);
    } catch {
      // The write remains blocked until this affected month can be read.
    } finally {
      recoveryPending.current = false;
      setRecovering(false);
    }
  }

  async function requireRecheck(filters: CatechistAttendanceListQuery) {
    if (session.state().generation !== access.generation) return;
    const target = client.setQueryData<AttendanceRecovery>(recoveryKey, {
      filters,
      generation: access.generation,
    });
    setSelection({});
    if (target) await recheckAttendance(target);
  }

  function isUnconfirmed(error: unknown) {
    return error instanceof CatechistAttendanceRuleError &&
      error.kind === "unavailable";
  }

  function isStaleRecord(error: unknown) {
    return error instanceof CatechistAttendanceRuleError && error.kind === "not-found";
  }

  const createMutation = useMutation({
    mutationFn: (input: {
      catechistId: string;
      scheduleId: string;
      lessonDate: string;
      checkedInAt: string;
    }) => {
      requireWrite("create");
      return service.create(input);
    },
    onSuccess: async (created) => {
      const nextPatch: {
        month: string;
        page: number;
        catechistId?: string | null;
        scheduleId?: string | null;
        lessonDate?: string | null;
      } = {
        month: created.viewMonth,
        page: 1,
      };
      if (query.catechistId && query.catechistId !== created.catechistId) {
        nextPatch.catechistId = null;
      }
      if (query.scheduleId && query.scheduleId !== created.scheduleId) {
        nextPatch.scheduleId = null;
      }
      if (query.lessonDate && query.lessonDate !== created.lessonDate) {
        nextPatch.lessonDate = null;
      }
      changeQuery(nextPatch);
      await refreshRegister();
    },
    onError: async (error, input) => {
      if (!isUnconfirmed(error)) return;
      await requireRecheck({
        ...query,
        month: input.lessonDate.slice(0, 7),
        page: 1,
        catechistId: query.catechistId === input.catechistId ? query.catechistId : null,
        scheduleId: query.scheduleId === input.scheduleId ? query.scheduleId : null,
        lessonDate: query.lessonDate === input.lessonDate ? query.lessonDate : null,
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      record,
      checkedInAt,
    }: {
      record: CatechistAttendanceRecord;
      checkedInAt: string;
    }) => {
      requireWrite("edit");
      return service.update({ month: record.month, id: record.id }, { checkedInAt });
    },
    onSuccess: async () => {
      setSelection({});
      await refreshRegister();
    },
    onError: async (error, { record }) => {
      if (isStaleRecord(error)) toast.error(error.message);
      if (isUnconfirmed(error) || isStaleRecord(error)) {
        await requireRecheck({ ...query, month: record.viewMonth });
        return;
      }
      setSelection({});
      await refreshRegister();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (record: CatechistAttendanceRecord) => {
      requireWrite("delete");
      return service.remove({ month: record.month, id: record.id });
    },
    onSuccess: async () => {
      setSelection({});
      await refreshRegister();
    },
    onError: async (error, record) => {
      if (isUnconfirmed(error) || isStaleRecord(error)) {
        await requireRecheck({ ...query, month: record.viewMonth });
        return;
      }
      setSelection({});
      await refreshRegister();
    },
  });

  const retryRecovery = recovery && writeBlocked && canView && !recovering
    ? () => void recheckAttendance(recovery)
    : undefined;
  const editorRecovery = writeBlocked &&
    (dialog?.kind === "create" || dialog?.kind === "edit");
  const recoveryMessage = canView
    ? "Chưa thể xác nhận kết quả. Vui lòng tải lại tháng điểm danh trước khi thao tác tiếp."
    : "Chưa thể xác nhận kết quả. Cần quyền xem sổ điểm danh để xác minh trước khi thao tác tiếp.";

  const selectedRecords = items.filter((item) => selection[item.id]);
  const totalCount = listQuery.data?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / query.pageSize));

  const columns: ColumnDef<CatechistAttendanceRecord>[] = [
    {
      id: "select",
      header: () => <span className="sr-only">Chọn</span>,
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onChange={(event) => row.toggleSelected(event.target.checked)}
          aria-label={`Chọn lượt điểm danh ${row.original.checkedInAt}`}
        />
      ),
      enableHiding: false,
    },
    {
      id: "catechistName",
      header: "Giáo lý viên",
      cell: ({ row }) => (
        <span className="font-medium">
          {resolveCatechistName(row.original.catechistId)}
        </span>
      ),
    },
    {
      id: "scheduleName",
      header: "Lịch điểm danh",
      cell: ({ row }) => resolveScheduleName(row.original.scheduleId),
    },
    {
      accessorKey: "lessonDate",
      header: "Ngày học",
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatDisplayDate(row.original.lessonDate)}
        </span>
      ),
    },
    {
      accessorKey: "checkedInAt",
      header: "Thời điểm điểm danh",
      cell: ({ row }) => (
        <span className="tabular-nums font-medium">
          {formatCheckedInAtDisplay(row.original.checkedInAt)}
        </span>
      ),
    },
  ];

  const openDialog = (next: AttendanceDialog) => {
    if (next.kind !== "view" && next.kind !== "leave" && writeBlocked) return;
    triggerRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setDeleteError(null);
    setDialog({
      intent: next,
      generation: access.generation,
      revision: access.accessRevision,
    });
  };

  return (
    <div className="flex flex-col gap-3 md:h-full md:min-h-0">
      <Breadcrumb
        items={[
          { label: "Tổng quan", to: "/" },
          { label: "Điểm danh" },
          { label: "Sổ điểm danh giáo lý viên" },
        ]}
      />

      <section className="panel overflow-hidden md:flex md:min-h-0 md:flex-1 md:flex-col">
        <div className="shrink-0 border-b border-border">
          <div className="flex items-center gap-2 px-4 pt-3">
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="text-xl font-bold sm:text-2xl"
            >
              Sổ điểm danh giáo lý viên
            </h1>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-2 pb-2">
            {canCreate && !writeBlocked ? (
              <TableActions
                compact
                count={selectedRecords.length}
                bulkDelete={false}
                onCreate={() => openDialog({ kind: "create" })}
                onView={
                  canView
                    ? () => {
                        if (selectedRecords.length === 1) {
                          openDialog({ kind: "view", record: selectedRecords[0] });
                        }
                      }
                    : undefined
                }
                onEdit={
                  canView && canUpdate && !writeBlocked
                    ? () => {
                        if (selectedRecords.length === 1) {
                          openDialog({ kind: "edit", record: selectedRecords[0] });
                        }
                      }
                    : undefined
                }
                onDelete={
                  canView && canDelete && !writeBlocked
                    ? () => {
                        if (selectedRecords.length === 1) {
                          openDialog({
                            kind: "delete",
                            record: selectedRecords[0],
                          });
                        }
                      }
                    : undefined
                }
                extraActions={
                  canManageLeave ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        openDialog({
                          kind: "leave",
                          record:
                            selectedRecords.length === 1
                              ? selectedRecords[0]
                              : undefined,
                        })
                      }
                    >
                      <CalendarOff aria-hidden className="size-4" />
                      <span>Nghỉ phép</span>
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div
                role="toolbar"
                aria-label="Thao tác danh sách"
                className="flex flex-wrap items-center gap-1"
                data-compact
              >
                {canView && (
                  <ActionButton
                    action="view"
                    display="responsive"
                    disabled={selectedRecords.length !== 1}
                    onClick={() => {
                      if (selectedRecords.length === 1) {
                        openDialog({ kind: "view", record: selectedRecords[0] });
                      }
                    }}
                  />
                )}
                {canView && canUpdate && !writeBlocked && (
                  <ActionButton
                    action="edit"
                    display="responsive"
                    disabled={selectedRecords.length !== 1}
                    onClick={() => {
                      if (selectedRecords.length === 1) {
                        openDialog({ kind: "edit", record: selectedRecords[0] });
                      }
                    }}
                  />
                )}
                {canView && canDelete && !writeBlocked && (
                  <ActionButton
                    action="delete"
                    display="responsive"
                    variant="outline"
                    disabled={selectedRecords.length !== 1}
                    onClick={() => {
                      if (selectedRecords.length === 1) {
                        openDialog({
                          kind: "delete",
                          record: selectedRecords[0],
                        });
                      }
                    }}
                  />
                )}
                {canManageLeave && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      openDialog({
                        kind: "leave",
                        record:
                          selectedRecords.length === 1
                            ? selectedRecords[0]
                            : undefined,
                      })
                    }
                  >
                    <CalendarOff aria-hidden className="size-4" />
                    <span>Nghỉ phép</span>
                  </Button>
                )}
              </div>
            )}

            {canView && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor={`${id}-month`}
                    className="text-xs font-medium text-muted"
                  >
                    Tháng
                  </label>
                  <MonthFilterField
                    id={`${id}-month`}
                    value={query.month}
                    currentMonth={getVietnamViewMonth(now())}
                    onChange={(next) => changeQuery({ month: next, page: 1 })}
                  />
                </div>

                {canViewCatechists && (
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor={`${id}-filter-catechist`}
                      className="text-xs font-medium text-muted"
                    >
                      Giáo lý viên
                    </label>
                    <div className="w-44">
                      <SelectField
                        id={`${id}-filter-catechist`}
                        size="sm"
                        options={[
                          { value: "", label: "Tất cả giáo lý viên" },
                          ...catechistsFilterPicker.options,
                        ]}
                        selectedOption={
                          query.catechistId &&
                          catechistNameById.has(query.catechistId)
                            ? {
                                value: query.catechistId,
                                label: catechistNameById.get(query.catechistId)!,
                              }
                            : undefined
                        }
                        value={query.catechistId ?? ""}
                        onValueChange={(value) =>
                          changeQuery({ catechistId: value || null, page: 1 })
                        }
                        onLoadMore={
                          catechistsFilterPicker.hasNextPage
                            ? () => void catechistsFilterPicker.fetchNextPage()
                            : undefined
                        }
                        loadingMore={catechistsFilterPicker.isFetchingNextPage}
                        searchable
                      />
                    </div>
                  </div>
                )}

                {canViewSchedules && (
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor={`${id}-filter-schedule`}
                      className="text-xs font-medium text-muted"
                    >
                      Lịch điểm danh
                    </label>
                    <div className="w-44">
                      <SelectField
                        id={`${id}-filter-schedule`}
                        size="sm"
                        options={[
                          { value: "", label: "Tất cả lịch" },
                          ...schedulesFilterPicker.options,
                        ]}
                        selectedOption={
                          query.scheduleId &&
                          scheduleNameById.has(query.scheduleId)
                            ? {
                                value: query.scheduleId,
                                label: scheduleNameById.get(query.scheduleId)!,
                              }
                            : undefined
                        }
                        value={query.scheduleId ?? ""}
                        onValueChange={(value) =>
                          changeQuery({ scheduleId: value || null, page: 1 })
                        }
                        onLoadMore={
                          schedulesFilterPicker.hasNextPage
                            ? () => void schedulesFilterPicker.fetchNextPage()
                            : undefined
                        }
                        loadingMore={schedulesFilterPicker.isFetchingNextPage}
                        searchable
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor={`${id}-filter-date`}
                    className="text-xs font-medium text-muted"
                  >
                    Ngày học
                  </label>
                  <Input
                    id={`${id}-filter-date`}
                    type="date"
                    value={query.lessonDate ?? ""}
                    onChange={(event) => {
                      const val = event.target.value;
                      changeQuery({ lessonDate: val || null, page: 1 });
                    }}
                    className="h-8 w-36 text-xs"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {writeBlocked && !editorRecovery && (
          <div role="alert" className="flex items-center gap-3 px-4 py-3 text-sm text-danger">
            <span>{recoveryMessage}</span>
            {canView && (
              <Button type="button" variant="outline" disabled={recovering} onClick={retryRecovery}>
                Thử lại
              </Button>
            )}
          </div>
        )}

        {!canView ? (
          <div className="grid flex-1 place-items-center p-6 text-center text-sm text-muted">
            Bạn có quyền ghi nhận điểm danh nhưng không có quyền xem sổ điểm
            danh theo tháng.
          </div>
        ) : listQuery.isPending ? (
          <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center">
            <AsyncState state="loading" />
          </div>
        ) : listQuery.isError ? (
          <div className="md:flex md:min-h-0 md:flex-1 md:flex-col md:justify-center">
            <AsyncState
              state="error"
              message="Không thể tải sổ điểm danh giáo lý viên."
              retry={writeBlocked ? undefined : () => void listQuery.refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="md:flex md:min-h-0 md:flex-1 md:items-center md:justify-center">
            <AsyncState
              state="empty"
              message="Không có dữ liệu điểm danh trong tháng này."
            />
          </div>
        ) : (
          <DataTable
            label="Sổ điểm danh giáo lý viên"
            data={[...items]}
            columns={columns}
            rowId={(row) => row.id}
            fillHeight
            selection={{ value: selection, onChange: setSelection }}
            rowClickSelection
          />
        )}
        {canView && (
          <TablePagination
            label="Phân trang sổ điểm danh"
            page={query.page}
            pages={totalPages}
            pageSize={query.pageSize}
            totalCount={listQuery.data?.totalCount}
            onPageChange={(page) => changeQuery({ page })}
            onPageSizeChange={(pageSize) => changeQuery({ pageSize, page: 1 })}
          />
        )}
      </section>

      {dialog?.kind === "create" && (
        <CatechistAttendanceEditorDialog
          now={now}
          recoveryMessage={editorRecovery ? recoveryMessage : undefined}
          retryRecovery={retryRecovery}
          recovering={recovering}
          close={() => setDialog(null)}
          restoreFocus={() => triggerRef.current?.focus()}
          onCreate={async (input) => {
            await createMutation.mutateAsync(input);
            toast.success("Ghi nhận điểm danh thành công.");
          }}
        />
      )}

      {dialog?.kind === "edit" && (
        <CatechistAttendanceEditorDialog
          record={dialog.record}
          now={now}
          recoveryMessage={editorRecovery ? recoveryMessage : undefined}
          retryRecovery={retryRecovery}
          recovering={recovering}
          close={() => setDialog(null)}
          restoreFocus={() => triggerRef.current?.focus()}
          onUpdate={async (record, checkedInAt) => {
            await updateMutation.mutateAsync({ record, checkedInAt });
            toast.success("Cập nhật lượt điểm danh thành công.");
          }}
        />
      )}

      {dialog?.kind === "view" && (
        <AttendanceDetailDialog
          record={dialog.record}
          service={service}
          catechistName={resolveCatechistName(dialog.record.catechistId)}
          scheduleName={resolveScheduleName(dialog.record.scheduleId)}
          close={() => {
            setSelection({});
            setDialog(null);
          }}
          restoreFocus={() => triggerRef.current?.focus()}
        />
      )}

      {dialog?.kind === "leave" && (
        <AttendanceLeaveDialog
          initialScheduleId={dialog.record?.scheduleId ?? query.scheduleId}
          initialLessonDate={dialog.record?.lessonDate ?? query.lessonDate}
          initialCatechistId={dialog.record?.catechistId ?? query.catechistId}
          scheduleOptions={schedulesFilterPicker.options}
          catechistOptions={catechistsFilterPicker.options}
          onLoadMoreSchedules={
            schedulesFilterPicker.hasNextPage
              ? () => void schedulesFilterPicker.fetchNextPage()
              : undefined
          }
          loadingMoreSchedules={schedulesFilterPicker.isFetchingNextPage}
          onLoadMoreCatechists={
            catechistsFilterPicker.hasNextPage
              ? () => void catechistsFilterPicker.fetchNextPage()
              : undefined
          }
          loadingMoreCatechists={catechistsFilterPicker.isFetchingNextPage}
          close={() => setDialog(null)}
          restoreFocus={restoreDialogFocus}
        />
      )}

      {dialog?.kind === "delete" && (
        <ConfirmationDialog
          title="Xóa lượt điểm danh?"
          text={
            <>
              Bạn có chắc muốn xóa lượt điểm danh lúc{" "}
              <strong>
                {formatCheckedInAtDisplay(dialog.record.checkedInAt)}
              </strong>{" "}
              của <strong>{resolveCatechistName(dialog.record.catechistId)}</strong>
              ?
            </>
          }
          safeLabel="Hủy"
          actionLabel="Xóa"
          destructive
          pending={deleteMutation.isPending}
          error={deleteError ?? undefined}
          onCancel={() => {
            if (!deleteMutation.isPending) {
              setDialog(null);
              setDeleteError(null);
            }
          }}
          onConfirm={() => {
            void deleteMutation
              .mutateAsync(dialog.record)
              .then(() => {
                setDialog(null);
                toast.success("Xóa lượt điểm danh thành công.");
              })
              .catch((err) => {
                const msg =
                  err instanceof CatechistAttendanceRuleError
                    ? err.message
                    : "Không thể xóa lượt điểm danh. Vui lòng thử lại.";
                setDialog(null);
                setDeleteError(null);
                toast.error(msg);
              });
          }}
          restoreFocus={() => triggerRef.current?.focus()}
        />
      )}
    </div>
  );
}
