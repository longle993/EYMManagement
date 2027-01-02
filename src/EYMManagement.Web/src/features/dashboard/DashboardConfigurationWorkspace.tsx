import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Star, Trash2, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/buttons/ActionButton";
import { AsyncState } from "@/components/feedback/AsyncState";
import { FormField } from "@/components/forms/FormField";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { useAccessSession, useAccessState } from "@/features/access";
import { cn } from "@/lib/cn";
import {
  createDashboardLiveService,
  DASHBOARD_WIDGET_KIND_LABELS,
  DASHBOARD_WIDGET_KINDS,
  DASHBOARD_WIDGET_SIZE_LABELS,
  DASHBOARD_WIDGET_SIZES,
  DashboardError,
  type DashboardBarGroup,
  type DashboardLayoutDraft,
  type DashboardLayoutModel,
  type DashboardLineInterval,
  type DashboardRoleOption,
  type DashboardWidgetConfig,
  type DashboardWidgetKind,
  type DashboardWidgetSize,
} from "./dashboardLiveService";

function LayoutEditorDialog({
  layout,
  roles,
  divisions,
  classrooms,
  pending,
  errorMessage,
  close,
  restoreFocus,
  onSave,
}: {
  layout?: DashboardLayoutModel;
  roles: readonly DashboardRoleOption[];
  divisions: readonly { id: string; label: string }[];
  classrooms: readonly { id: string; label: string }[];
  pending: boolean;
  errorMessage?: string;
  close: () => void;
  restoreFocus: () => void;
  onSave: (draft: DashboardLayoutDraft) => Promise<void>;
}) {
  const id = useId();
  const [name, setName] = useState(layout?.name ?? "");
  const [enabled, setEnabled] = useState(layout?.enabled ?? true);
  const [roleIds, setRoleIds] = useState<string[]>([...(layout?.roleIds ?? [])]);
  const [widgets, setWidgets] = useState<DashboardWidgetConfig[]>(
    layout ? [...layout.widgets] : [{ kind: "statistics", size: "full" }],
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  function addWidget() {
    if (widgets.length >= 32) return;
    setWidgets((prev) => [...prev, { kind: "statistics", size: "half" }]);
  }

  function updateWidget(index: number, next: DashboardWidgetConfig) {
    setWidgets((prev) => prev.map((item, i) => (i === index ? next : item)));
  }

  function removeWidget(index: number) {
    setWidgets((prev) => prev.filter((_, i) => i !== index));
  }

  function moveWidget(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= widgets.length) return;
    setWidgets((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  }

  async function handleSubmit() {
    setValidationError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setValidationError("Nhập tên bố cục Dashboard.");
      return;
    }
    if (trimmed.length > 160) {
      setValidationError("Tên bố cục tối đa 160 ký tự.");
      return;
    }
    await onSave({
      name: trimmed,
      enabled,
      expectedVersion: layout?.version ?? null,
      roleIds,
      widgets,
    });
  }

  return (
    <Dialog.Root
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !pending) close();
      }}
    >
      <DialogContent
        width="lg"
        aria-describedby={`${id}-description`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <Dialog.Title className="text-lg font-bold">
              {layout ? "Chỉnh sửa bố cục Dashboard" : "Tạo bố cục Dashboard"}
            </Dialog.Title>
            <Dialog.Description
              id={`${id}-description`}
              className="mt-1 text-sm text-muted"
            >
              Đặt tên bố cục, chọn vai trò áp dụng và sắp xếp các tiện ích điểm
              danh.
            </Dialog.Description>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Đóng hộp thoại"
            disabled={pending}
            onClick={close}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>

        <div className="min-h-0 space-y-4 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FormField id={`${id}-name`} label="Tên bố cục Dashboard">
                <Input
                  id={`${id}-name`}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={160}
                  disabled={pending}
                  placeholder="Ví dụ: Tổng hợp điểm danh giáo lý viên"
                />
              </FormField>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <Checkbox
                  checked={enabled}
                  disabled={pending}
                  onChange={(event) => setEnabled(event.target.checked)}
                />
                <span>Đang bật</span>
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-sm font-medium">Vai trò được xem bố cục</div>
            {roles.length === 0 ? (
              <p className="text-xs text-muted">Chưa có vai trò nào.</p>
            ) : (
              <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto rounded-field border border-border bg-secondary/30 p-2 sm:grid-cols-2">
                {roles.map((role) => (
                  <label
                    key={role.id}
                    className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-secondary"
                  >
                    <Checkbox
                      checked={roleIds.includes(role.id)}
                      disabled={pending}
                      onChange={(event) => {
                        setRoleIds((prev) =>
                          event.target.checked
                            ? [...prev, role.id]
                            : prev.filter((item) => item !== role.id),
                        );
                      }}
                    />
                    <span className="truncate">{role.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-medium">
                Tiện ích trên bố cục ({widgets.length}/32)
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending || widgets.length >= 32}
                onClick={addWidget}
              >
                <Plus aria-hidden className="size-4" />
                <span>Thêm tiện ích</span>
              </Button>
            </div>

            {widgets.length === 0 ? (
              <p className="rounded-field border border-dashed border-border p-3 text-center text-sm text-muted">
                Chưa có tiện ích nào. Nhấn &ldquo;Thêm tiện ích&rdquo; để bổ
                sung.
              </p>
            ) : (
              <div className="space-y-2">
                {widgets.map((widget, index) => (
                  <div
                    key={index}
                    className="space-y-2 rounded-field border border-border bg-secondary/30 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-muted">
                        Tiện ích #{index + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Đưa tiện ích ${index + 1} lên`}
                          disabled={pending || index === 0}
                          onClick={() => moveWidget(index, -1)}
                        >
                          <ArrowUp aria-hidden className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Đưa tiện ích ${index + 1} xuống`}
                          disabled={pending || index === widgets.length - 1}
                          onClick={() => moveWidget(index, 1)}
                        >
                          <ArrowDown aria-hidden className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Xóa tiện ích ${index + 1}`}
                          disabled={pending}
                          onClick={() => removeWidget(index)}
                        >
                          <Trash2 aria-hidden className="size-4 text-danger" />
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <FormField
                        id={`${id}-w-${index}-kind`}
                        label="Loại tiện ích"
                      >
                        <SelectField
                          id={`${id}-w-${index}-kind`}
                          size="sm"
                          options={DASHBOARD_WIDGET_KINDS.map((kind) => ({
                            value: kind,
                            label: DASHBOARD_WIDGET_KIND_LABELS[kind],
                          }))}
                          value={widget.kind}
                          onValueChange={(value) => {
                            const nextKind = value as DashboardWidgetKind;
                            updateWidget(index, {
                              kind: nextKind,
                              size: widget.size,
                              options: {
                                divisionId: widget.options?.divisionId ?? null,
                                classroomId:
                                  widget.options?.classroomId ?? null,
                                groupBy:
                                  nextKind === "bars" ? "division" : null,
                                interval: nextKind === "line" ? "week" : null,
                              },
                            });
                          }}
                          disabled={pending}
                        />
                      </FormField>

                      <FormField
                        id={`${id}-w-${index}-size`}
                        label="Kích thước"
                      >
                        <SelectField
                          id={`${id}-w-${index}-size`}
                          size="sm"
                          options={DASHBOARD_WIDGET_SIZES.map((size) => ({
                            value: size,
                            label: DASHBOARD_WIDGET_SIZE_LABELS[size],
                          }))}
                          value={widget.size}
                          onValueChange={(value) =>
                            updateWidget(index, {
                              ...widget,
                              size: value as DashboardWidgetSize,
                            })
                          }
                          disabled={pending}
                        />
                      </FormField>

                      {widget.kind === "bars" && (
                        <FormField
                          id={`${id}-w-${index}-groupBy`}
                          label="Nhóm so sánh"
                        >
                          <SelectField
                            id={`${id}-w-${index}-groupBy`}
                            size="sm"
                            options={[
                              { value: "division", label: "Theo ngành" },
                              { value: "classroom", label: "Theo lớp học" },
                            ]}
                            value={widget.options?.groupBy ?? "division"}
                            onValueChange={(value) =>
                              updateWidget(index, {
                                ...widget,
                                options: {
                                  ...widget.options,
                                  groupBy: value as DashboardBarGroup,
                                },
                              })
                            }
                            disabled={pending}
                          />
                        </FormField>
                      )}

                      {widget.kind === "line" && (
                        <FormField
                          id={`${id}-w-${index}-interval`}
                          label="Chu kỳ biểu đồ"
                        >
                          <SelectField
                            id={`${id}-w-${index}-interval`}
                            size="sm"
                            options={[
                              { value: "day", label: "Theo ngày" },
                              { value: "week", label: "Theo tuần" },
                              { value: "month", label: "Theo tháng" },
                            ]}
                            value={widget.options?.interval ?? "week"}
                            onValueChange={(value) =>
                              updateWidget(index, {
                                ...widget,
                                options: {
                                  ...widget.options,
                                  interval: value as DashboardLineInterval,
                                },
                              })
                            }
                            disabled={pending}
                          />
                        </FormField>
                      )}

                      {divisions.length > 0 && (
                        <FormField
                          id={`${id}-w-${index}-division`}
                          label="Lọc ngành (tùy chọn)"
                        >
                          <SelectField
                            id={`${id}-w-${index}-division`}
                            size="sm"
                            options={[
                              { value: "", label: "Tất cả ngành" },
                              ...divisions.map((d) => ({
                                value: d.id,
                                label: d.label,
                              })),
                            ]}
                            value={widget.options?.divisionId ?? ""}
                            onValueChange={(value) =>
                              updateWidget(index, {
                                ...widget,
                                options: {
                                  ...widget.options,
                                  divisionId: value || null,
                                },
                              })
                            }
                            disabled={pending}
                          />
                        </FormField>
                      )}

                      {classrooms.length > 0 && (
                        <FormField
                          id={`${id}-w-${index}-classroom`}
                          label="Lọc lớp (tùy chọn)"
                        >
                          <SelectField
                            id={`${id}-w-${index}-classroom`}
                            size="sm"
                            options={[
                              { value: "", label: "Tất cả lớp" },
                              ...classrooms.map((c) => ({
                                value: c.id,
                                label: c.label,
                              })),
                            ]}
                            value={widget.options?.classroomId ?? ""}
                            onValueChange={(value) =>
                              updateWidget(index, {
                                ...widget,
                                options: {
                                  ...widget.options,
                                  classroomId: value || null,
                                },
                              })
                            }
                            disabled={pending}
                          />
                        </FormField>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {(validationError || errorMessage) && (
            <p
              role="alert"
              className="rounded-field bg-danger-surface p-2 text-sm text-danger"
            >
              {validationError ?? errorMessage}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <ActionButton action="cancel" disabled={pending} onClick={close} />
          <ActionButton
            action="save"
            label="Lưu"
            loading={pending}
            onClick={() => void handleSubmit()}
          />
        </div>
      </DialogContent>
    </Dialog.Root>
  );
}

export function DashboardConfigurationWorkspace() {
  const session = useAccessSession();
  const access = useAccessState();
  const queryClient = useQueryClient();
  const service = useMemo(() => createDashboardLiveService(session), [session]);

  const [editing, setEditing] = useState<
    { kind: "create" } | { kind: "edit"; layout: DashboardLayoutModel } | null
  >(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const layoutsQuery = useQuery({
    queryKey: ["dashboard-admin", "layouts", access.generation, access.accessRevision],
    enabled: access.isAdministrator,
    retry: false,
    queryFn: ({ signal }) => service.listLayouts(signal),
  });

  const arrangementQuery = useQuery({
    queryKey: [
      "dashboard-admin",
      "arrangement",
      access.generation,
      access.accessRevision,
    ],
    enabled: access.isAdministrator,
    retry: false,
    queryFn: ({ signal }) => service.getArrangement(signal),
  });

  const rolesQuery = useQuery({
    queryKey: ["dashboard-admin", "roles", access.generation],
    enabled: access.isAdministrator,
    retry: false,
    queryFn: ({ signal }) => service.listRoles(signal),
  });

  const divisionsQuery = useQuery({
    queryKey: ["dashboard-admin", "divisions", access.generation],
    enabled: access.isAdministrator && access.permissions.has("DIVISION:VIEW"),
    retry: false,
    queryFn: ({ signal }) => service.listDivisions(signal),
  });

  const classroomsQuery = useQuery({
    queryKey: ["dashboard-admin", "classrooms", access.generation],
    enabled: access.isAdministrator && access.permissions.has("CLASS:VIEW"),
    retry: false,
    queryFn: ({ signal }) => service.listClassrooms(signal),
  });

  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  const [defaultId, setDefaultId] = useState<string | null>(null);

  useEffect(() => {
    if (!arrangementQuery.data) return;
    setOrderedIds([...arrangementQuery.data.orderedLayoutIds]);
    setDefaultId(arrangementQuery.data.defaultLayoutId);
  }, [arrangementQuery.data]);

  const refreshAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["dashboard-admin"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);
  };

  const saveLayoutMutation = useMutation({
    mutationFn: ({
      layoutId,
      draft,
    }: {
      layoutId?: string;
      draft: DashboardLayoutDraft;
    }) =>
      layoutId
        ? service.updateLayout(layoutId, draft)
        : service.createLayout(draft),
    onSuccess: async () => {
      setEditing(null);
      await refreshAll();
      toast.success("Lưu bố cục Dashboard thành công.");
    },
  });

  const saveArrangementMutation = useMutation({
    mutationFn: async () => {
      if (!arrangementQuery.data) {
        throw new DashboardError(
          "Chưa tải được phiên bản sắp xếp Dashboard.",
          "unavailable",
        );
      }
      return service.saveArrangement({
        expectedVersion: arrangementQuery.data.version,
        orderedLayoutIds: orderedIds,
        defaultLayoutId: defaultId,
      });
    },
    onSuccess: async () => {
      await refreshAll();
      toast.success("Lưu thứ tự hiển thị Dashboard thành công.");
    },
    onError: (error) => {
      toast.error(
        error instanceof DashboardError
          ? error.message
          : "Không thể lưu thứ tự hiển thị Dashboard.",
      );
    },
  });

  const layouts = useMemo(() => layoutsQuery.data ?? [], [layoutsQuery.data]);
  const layoutById = useMemo(
    () => new Map(layouts.map((l) => [l.id, l])),
    [layouts],
  );
  const roleNameById = useMemo(
    () => new Map((rolesQuery.data ?? []).map((r) => [r.id, r.name])),
    [rolesQuery.data],
  );

  function toggleInArrangement(layoutId: string) {
    setOrderedIds((prev) => {
      if (prev.includes(layoutId)) {
        if (defaultId === layoutId) setDefaultId(null);
        return prev.filter((id) => id !== layoutId);
      }
      return [...prev, layoutId];
    });
  }

  function moveArranged(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= orderedIds.length) return;
    setOrderedIds((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb
        items={[
          { label: "Tổng quan", to: "/" },
          { label: "Quản trị" },
          { label: "Cấu hình Dashboard" },
        ]}
      />

      <section className="panel space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold sm:text-2xl">
            Cấu hình Dashboard
          </h1>
          <Button
            type="button"
            onClick={(event) => {
              triggerRef.current = event.currentTarget;
              saveLayoutMutation.reset();
              setEditing({ kind: "create" });
            }}
          >
            <Plus aria-hidden className="size-4" />
            <span>Thêm mới</span>
          </Button>
        </div>

        {layoutsQuery.isPending || arrangementQuery.isPending ? (
          <AsyncState state="loading" />
        ) : layoutsQuery.isError || arrangementQuery.isError ? (
          <AsyncState
            state="error"
            message="Không thể tải cấu hình Dashboard."
            retry={() => {
              void layoutsQuery.refetch();
              void arrangementQuery.refetch();
            }}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-2 rounded-field border border-border p-3">
              <h2 className="text-base font-semibold">
                Danh sách bố cục ({layouts.length})
              </h2>
              {layouts.length === 0 ? (
                <AsyncState
                  state="empty"
                  message="Chưa có bố cục Dashboard nào."
                />
              ) : (
                <ul className="space-y-2">
                  {layouts.map((layout) => {
                    const inOrder = orderedIds.includes(layout.id);
                    return (
                      <li
                        key={layout.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-field border border-border bg-surface p-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">{layout.name}</span>
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-xs font-medium",
                                layout.enabled
                                  ? "bg-accent text-primary"
                                  : "bg-secondary text-muted",
                              )}
                            >
                              {layout.enabled ? "Đang bật" : "Đã tắt"}
                            </span>
                          </div>
                          <p className="text-xs text-muted">
                            {layout.widgets.length} tiện ích · Vai trò:{" "}
                            {layout.roleIds.length > 0
                              ? layout.roleIds
                                  .map((rid) => roleNameById.get(rid) ?? rid)
                                  .join(", ")
                              : "Chưa gán"}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => toggleInArrangement(layout.id)}
                          >
                            {inOrder ? "Bỏ khỏi thứ tự" : "Đưa vào thứ tự"}
                          </Button>
                          <ActionButton
                            action="edit"
                            size="sm"
                            onClick={(event) => {
                              triggerRef.current = event.currentTarget;
                              saveLayoutMutation.reset();
                              setEditing({ kind: "edit", layout });
                            }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="space-y-3 rounded-field border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">
                  Thứ tự hiển thị & mặc định
                </h2>
                <ActionButton
                  action="save"
                  label="Lưu sắp xếp"
                  size="sm"
                  loading={saveArrangementMutation.isPending}
                  onClick={() => void saveArrangementMutation.mutateAsync()}
                />
              </div>
              {orderedIds.length === 0 ? (
                <p className="rounded-field border border-dashed border-border p-4 text-center text-sm text-muted">
                  Chưa sắp xếp bố cục nào. Trang Tổng quan sẽ dùng giao diện mặc
                  định ban đầu.
                </p>
              ) : (
                <ul className="space-y-2">
                  {orderedIds.map((layoutId, index) => {
                    const item = layoutById.get(layoutId);
                    const isDefault = defaultId === layoutId;
                    return (
                      <li
                        key={layoutId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-field border border-border bg-secondary/30 px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold tabular-nums text-muted">
                            #{index + 1}
                          </span>
                          <span className="font-medium">
                            {item?.name ?? layoutId}
                          </span>
                          {isDefault && (
                            <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-primary">
                              Mặc định
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant={isDefault ? "secondary" : "ghost"}
                            size="sm"
                            onClick={() =>
                              setDefaultId(isDefault ? null : layoutId)
                            }
                          >
                            <Star aria-hidden className="size-3.5" />
                            <span>Mặc định</span>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Đưa bố cục ${index + 1} lên`}
                            disabled={index === 0}
                            onClick={() => moveArranged(index, -1)}
                          >
                            <ArrowUp aria-hidden className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Đưa bố cục ${index + 1} xuống`}
                            disabled={index === orderedIds.length - 1}
                            onClick={() => moveArranged(index, 1)}
                          >
                            <ArrowDown aria-hidden className="size-4" />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>

      {editing && (
        <LayoutEditorDialog
          layout={editing.kind === "edit" ? editing.layout : undefined}
          roles={rolesQuery.data ?? []}
          divisions={divisionsQuery.data ?? []}
          classrooms={classroomsQuery.data ?? []}
          pending={saveLayoutMutation.isPending}
          errorMessage={
            saveLayoutMutation.error instanceof DashboardError
              ? saveLayoutMutation.error.message
              : saveLayoutMutation.isError
                ? "Không thể lưu bố cục Dashboard."
                : undefined
          }
          close={() => setEditing(null)}
          restoreFocus={() => triggerRef.current?.focus()}
          onSave={async (draft) => {
            await saveLayoutMutation.mutateAsync({
              layoutId: editing.kind === "edit" ? editing.layout.id : undefined,
              draft,
            });
          }}
        />
      )}
    </div>
  );
}
