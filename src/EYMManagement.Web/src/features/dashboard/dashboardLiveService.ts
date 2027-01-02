import { z } from "zod";
import type { WebAccessSession } from "@/features/access";
import { getApiAccessRoles } from "@/services/generated/access/access";
import { getApiCatalogClassrooms } from "@/services/generated/classrooms/classrooms";
import {
  createDashboardLayout,
  getDashboardArrangement,
  getDashboardLayout,
  getDashboardWidgets,
  getEligibleDashboardLayouts,
  listDashboardLayouts,
  selectDashboardLayout,
  updateDashboardArrangement,
  updateDashboardLayout,
} from "@/services/generated/dashboards/dashboards";
import { getApiCatalogDivisions } from "@/services/generated/divisions/divisions";
import { HttpError } from "@/services/http";

export const DASHBOARD_WIDGET_KINDS = [
  "statistics",
  "bars",
  "line",
  "timeline",
  "calendar",
  "late-and-absent",
] as const;
export type DashboardWidgetKind = (typeof DASHBOARD_WIDGET_KINDS)[number];

export const DASHBOARD_WIDGET_SIZES = ["half", "full"] as const;
export type DashboardWidgetSize = (typeof DASHBOARD_WIDGET_SIZES)[number];

export const DASHBOARD_BAR_GROUPS = ["division", "classroom"] as const;
export type DashboardBarGroup = (typeof DASHBOARD_BAR_GROUPS)[number];

export const DASHBOARD_LINE_INTERVALS = ["day", "week", "month"] as const;
export type DashboardLineInterval = (typeof DASHBOARD_LINE_INTERVALS)[number];

export const DASHBOARD_WIDGET_KIND_LABELS: Record<DashboardWidgetKind, string> =
  {
    statistics: "Thẻ thống kê điểm danh",
    bars: "Biểu đồ cột so sánh",
    line: "Biểu đồ đường tỷ lệ điểm danh",
    timeline: "Dòng thời gian buổi học",
    calendar: "Lịch buổi học",
    "late-and-absent": "Bảng đi trễ và vắng mặt",
  };

export const DASHBOARD_WIDGET_SIZE_LABELS: Record<DashboardWidgetSize, string> =
  {
    half: "Nửa chiều rộng (1/2)",
    full: "Toàn chiều rộng (1/1)",
  };

export const DASHBOARD_CORE_SOURCE_PERMISSIONS = [
  "DASHBOARD:VIEW",
  "CATECHIST_ATTENDANCE:VIEW",
  "CATECHIST:VIEW",
  "LESSON_SCHEDULE:VIEW",
] as const;

export const DASHBOARD_SCOPE_PERMISSIONS = [
  ...DASHBOARD_CORE_SOURCE_PERMISSIONS,
  "REPORT:VIEW",
  "ACADEMIC_YEAR:VIEW",
  "ACADEMIC_YEAR:CREATE",
  "ACADEMIC_YEAR:UPDATE",
  "ACADEMIC_YEAR:DELETE",
  "DIVISION:VIEW",
  "CLASS:VIEW",
  "CATECHIST_ASSIGNMENT:VIEW",
] as const;

export function hasDashboardCoreSourcePermissions(
  permissions: ReadonlySet<string>,
): boolean {
  return DASHBOARD_CORE_SOURCE_PERMISSIONS.every((key) => permissions.has(key));
}

export interface DashboardWidgetConfigOptions {
  readonly classroomId?: string | null;
  readonly divisionId?: string | null;
  readonly groupBy?: DashboardBarGroup | null;
  readonly interval?: DashboardLineInterval | null;
}

export interface DashboardWidgetConfig {
  readonly kind: DashboardWidgetKind;
  readonly size: DashboardWidgetSize;
  readonly options?: DashboardWidgetConfigOptions | null;
}

export interface DashboardLayoutModel {
  readonly id: string;
  readonly name: string;
  readonly enabled: boolean;
  readonly version: number;
  readonly roleIds: readonly string[];
  readonly widgets: readonly DashboardWidgetConfig[];
}

export interface DashboardLayoutDraft {
  readonly name: string;
  readonly enabled: boolean;
  readonly expectedVersion?: number | null;
  readonly roleIds: readonly string[];
  readonly widgets: readonly DashboardWidgetConfig[];
}

export interface DashboardArrangementModel {
  readonly version: number;
  readonly orderedLayoutIds: readonly string[];
  readonly defaultLayoutId: string | null;
}

export interface DashboardLayoutOption {
  readonly id: string;
  readonly name: string;
}

export interface DashboardEligibleModel {
  readonly activeLayoutId: string | null;
  readonly items: readonly DashboardLayoutOption[];
}

export interface DashboardStatisticsData {
  readonly totalCatechists: number;
  readonly totalLessons: number;
  readonly present: number;
  readonly onTime: number;
  readonly late: number;
  readonly absent: number;
  readonly excused: number;
  readonly unexcused: number;
  readonly rateNumerator: number;
  readonly rateDenominator: number;
  readonly attendanceRate: number | null;
}

export interface DashboardSeriesPointModel {
  readonly groupId: string | null;
  readonly label: string | null;
  readonly bucketStart: string | null;
  readonly present: number;
  readonly onTime: number;
  readonly late: number;
  readonly absent: number;
  readonly excused: number;
  readonly unexcused: number;
  readonly rateNumerator: number;
  readonly rateDenominator: number;
  readonly attendanceRate: number | null;
}

export interface DashboardRowModel {
  readonly catechistId: string | null;
  readonly catechistName: string | null;
  readonly scheduleId: string | null;
  readonly scheduleName: string | null;
  readonly lessonDate: string | null;
  readonly startTime: string | null;
  readonly endTime: string | null;
  readonly checkedInAt: string | null;
  readonly status: string | null;
  readonly minutesLate: number | null;
  readonly expected: number | null;
  readonly present: number | null;
  readonly late: number | null;
  readonly absent: number | null;
  readonly excused: number | null;
  readonly unexcused: number | null;
  readonly classroomLabels: readonly string[];
}

export type DashboardRenderedWidget =
  | {
      readonly position: number;
      readonly kind: "statistics";
      readonly size: DashboardWidgetSize;
      readonly reportPath: string | null;
      readonly data: DashboardStatisticsData;
    }
  | {
      readonly position: number;
      readonly kind: "bars" | "line";
      readonly size: DashboardWidgetSize;
      readonly reportPath: string | null;
      readonly data: readonly DashboardSeriesPointModel[];
    }
  | {
      readonly position: number;
      readonly kind: "timeline" | "calendar" | "late-and-absent";
      readonly size: DashboardWidgetSize;
      readonly reportPath: string | null;
      readonly data: readonly DashboardRowModel[];
    };

export interface DashboardRoleOption {
  readonly id: string;
  readonly name: string;
}

export interface DashboardFilterChoice {
  readonly id: string;
  readonly label: string;
}

export class DashboardError extends Error {
  constructor(
    message: string,
    readonly kind:
      | "forbidden"
      | "conflict"
      | "validation"
      | "not-found"
      | "stale-access"
      | "unavailable",
  ) {
    super(message);
    this.name = "DashboardError";
  }
}

const reqNumber = z.union([z.number(), z.string()]).transform((v) => Number(v));
const optNumber = z
  .union([z.number(), z.string()])
  .transform((v) => Number(v))
  .nullable()
  .optional()
  .transform((v) =>
    v === undefined || v === null || Number.isNaN(v) ? null : v,
  );

const widgetOptionsSchema = z
  .object({
    classroomId: z.string().nullable().optional(),
    divisionId: z.string().nullable().optional(),
    groupBy: z.enum(DASHBOARD_BAR_GROUPS).nullable().optional(),
    interval: z.enum(DASHBOARD_LINE_INTERVALS).nullable().optional(),
  })
  .nullable()
  .optional();

const widgetConfigSchema = z.object({
  kind: z.enum(DASHBOARD_WIDGET_KINDS),
  size: z.enum(DASHBOARD_WIDGET_SIZES),
  options: widgetOptionsSchema,
});

const layoutDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  enabled: z.boolean(),
  version: reqNumber,
  roleIds: z.array(z.string()),
  widgets: z.array(widgetConfigSchema),
});

const arrangementDtoSchema = z.object({
  version: reqNumber,
  orderedLayoutIds: z.array(z.string()),
  defaultLayoutId: z.string().nullable(),
});

const eligibleDtoSchema = z.object({
  activeLayoutId: z.string().nullable(),
  items: z.array(z.object({ id: z.string(), name: z.string() })),
});

const statsSchema = z.object({
  totalCatechists: reqNumber,
  totalLessons: reqNumber,
  present: reqNumber,
  onTime: reqNumber,
  late: reqNumber,
  absent: reqNumber,
  excused: reqNumber,
  unexcused: reqNumber,
  rateNumerator: reqNumber,
  rateDenominator: reqNumber,
  attendanceRate: optNumber,
});

const seriesPointSchema = z.object({
  groupId: z.string().nullable().optional().transform((v) => v ?? null),
  label: z.string().nullable().optional().transform((v) => v ?? null),
  bucketStart: z.string().nullable().optional().transform((v) => v ?? null),
  present: reqNumber,
  onTime: reqNumber,
  late: reqNumber,
  absent: reqNumber,
  excused: reqNumber,
  unexcused: reqNumber,
  rateNumerator: reqNumber,
  rateDenominator: reqNumber,
  attendanceRate: optNumber,
});

const rowSchema = z.object({
  catechistId: z.string().nullable().optional().transform((v) => v ?? null),
  catechistName: z.string().nullable().optional().transform((v) => v ?? null),
  scheduleId: z.string().nullable().optional().transform((v) => v ?? null),
  scheduleName: z.string().nullable().optional().transform((v) => v ?? null),
  lessonDate: z.string().nullable().optional().transform((v) => v ?? null),
  startTime: z.string().nullable().optional().transform((v) => v ?? null),
  endTime: z.string().nullable().optional().transform((v) => v ?? null),
  checkedInAt: z.string().nullable().optional().transform((v) => v ?? null),
  status: z.string().nullable().optional().transform((v) => v ?? null),
  minutesLate: optNumber,
  expected: optNumber,
  present: optNumber,
  late: optNumber,
  absent: optNumber,
  excused: optNumber,
  unexcused: optNumber,
  classroomLabels: z
    .array(z.string())
    .nullable()
    .optional()
    .transform((v) => v ?? []),
});

const rawWidgetEnvelopeSchema = z.object({
  items: z.array(
    z.object({
      position: reqNumber,
      kind: z.enum(DASHBOARD_WIDGET_KINDS),
      size: z.enum(DASHBOARD_WIDGET_SIZES),
      reportPath: z.string().nullable(),
      data: z.unknown(),
    }),
  ),
});

function combineSignals(
  a?: AbortSignal,
  b?: AbortSignal,
): AbortSignal | undefined {
  if (a && b && typeof AbortSignal.any === "function") {
    return AbortSignal.any([a, b]);
  }
  return a ?? b;
}

function classifyDashboardError(
  error: unknown,
  fallback: string,
): DashboardError {
  if (error instanceof DashboardError) return error;
  if (error instanceof HttpError) {
    if (error.status === 403 || error.kind === "forbidden") {
      return new DashboardError(
        "Bạn không có quyền truy cập hoặc thay đổi cấu hình Dashboard này.",
        "forbidden",
      );
    }
    if (error.status === 409) {
      return new DashboardError(
        "Cấu hình Dashboard đã được thay đổi bởi thao tác khác. Vui lòng tải lại.",
        "conflict",
      );
    }
    if (error.status === 404 || error.problemCode === "resource_not_found") {
      return new DashboardError(
        "Không tìm thấy bố cục Dashboard phù hợp.",
        "not-found",
      );
    }
    if (
      error.status === 400 ||
      error.problemCode === "validation_failed" ||
      error.problemCode === "binding_failed"
    ) {
      return new DashboardError(
        "Thông tin bố cục Dashboard không hợp lệ. Vui lòng kiểm tra lại.",
        "validation",
      );
    }
  }
  return new DashboardError(fallback, "unavailable");
}

function normalizeWidgetBody(widget: DashboardWidgetConfig) {
  const options = widget.options
    ? {
        classroomId: widget.options.classroomId || null,
        divisionId: widget.options.divisionId || null,
        groupBy: widget.kind === "bars" ? (widget.options.groupBy ?? "division") : null,
        interval: widget.kind === "line" ? (widget.options.interval ?? "week") : null,
      }
    : widget.kind === "bars"
      ? { classroomId: null, divisionId: null, groupBy: "division", interval: null }
      : widget.kind === "line"
        ? { classroomId: null, divisionId: null, groupBy: null, interval: "week" }
        : null;
  return {
    kind: widget.kind,
    size: widget.size,
    options,
  };
}

export interface DashboardLiveService {
  listLayouts(signal?: AbortSignal): Promise<DashboardLayoutModel[]>;
  getLayout(layoutId: string, signal?: AbortSignal): Promise<DashboardLayoutModel>;
  createLayout(draft: DashboardLayoutDraft): Promise<DashboardLayoutModel>;
  updateLayout(
    layoutId: string,
    draft: DashboardLayoutDraft,
  ): Promise<DashboardLayoutModel>;
  getArrangement(signal?: AbortSignal): Promise<DashboardArrangementModel>;
  saveArrangement(input: {
    expectedVersion: number;
    orderedLayoutIds: readonly string[];
    defaultLayoutId: string | null;
  }): Promise<DashboardArrangementModel>;
  listRoles(signal?: AbortSignal): Promise<DashboardRoleOption[]>;
  listDivisions(signal?: AbortSignal): Promise<DashboardFilterChoice[]>;
  listClassrooms(signal?: AbortSignal): Promise<DashboardFilterChoice[]>;
  getEligible(signal?: AbortSignal): Promise<DashboardEligibleModel>;
  selectLayout(layoutId: string): Promise<void>;
  readWidgets(
    layoutId: string,
    params?: {
      lessonFromDate?: string;
      lessonToDate?: string;
      academicYearId?: string;
    },
    signal?: AbortSignal,
  ): Promise<DashboardRenderedWidget[]>;
}

export function createDashboardLiveService(
  session: WebAccessSession,
): DashboardLiveService {
  return {
    async listLayouts(signal) {
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          listDashboardLayouts({
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
          }),
        );
        const parsed = z.array(layoutDtoSchema).safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return parsed.data;
      } catch (error) {
        throw classifyDashboardError(error, "Không thể tải danh sách bố cục Dashboard.");
      }
    },

    async getLayout(layoutId, signal) {
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          getDashboardLayout(layoutId, {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
          }),
        );
        const parsed = layoutDtoSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return parsed.data;
      } catch (error) {
        throw classifyDashboardError(error, "Không thể tải chi tiết bố cục Dashboard.");
      }
    },

    async createLayout(draft) {
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          createDashboardLayout(
            {
              name: draft.name.trim(),
              enabled: draft.enabled,
              roleIds: [...draft.roleIds],
              widgets: draft.widgets.map(normalizeWidgetBody),
            },
            { bearerToken: token, signal: sessionSignal },
          ),
        );
        const parsed = layoutDtoSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return parsed.data;
      } catch (error) {
        throw classifyDashboardError(error, "Không thể tạo bố cục Dashboard.");
      }
    },

    async updateLayout(layoutId, draft) {
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          updateDashboardLayout(
            layoutId,
            {
              name: draft.name.trim(),
              enabled: draft.enabled,
              expectedVersion: draft.expectedVersion ?? null,
              roleIds: [...draft.roleIds],
              widgets: draft.widgets.map(normalizeWidgetBody),
            },
            { bearerToken: token, signal: sessionSignal },
          ),
        );
        const parsed = layoutDtoSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return parsed.data;
      } catch (error) {
        throw classifyDashboardError(error, "Không thể cập nhật bố cục Dashboard.");
      }
    },

    async getArrangement(signal) {
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          getDashboardArrangement({
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
          }),
        );
        const parsed = arrangementDtoSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return parsed.data;
      } catch (error) {
        throw classifyDashboardError(error, "Không thể tải thứ tự hiển thị Dashboard.");
      }
    },

    async saveArrangement(input) {
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          updateDashboardArrangement(
            {
              expectedVersion: input.expectedVersion,
              orderedLayoutIds: [...input.orderedLayoutIds],
              defaultLayoutId: input.defaultLayoutId,
            },
            { bearerToken: token, signal: sessionSignal },
          ),
        );
        const parsed = arrangementDtoSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return parsed.data;
      } catch (error) {
        throw classifyDashboardError(error, "Không thể lưu thứ tự hiển thị Dashboard.");
      }
    },

    async listRoles(signal) {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiAccessRoles(undefined, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      return (raw.items ?? []).map((role) => ({ id: role.id, name: role.name }));
    },

    async listDivisions(signal) {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogDivisions(undefined, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      return raw.map((d) => ({ id: d.id, label: d.name }));
    },

    async listClassrooms(signal) {
      const raw = await session.withToken((token, sessionSignal) =>
        getApiCatalogClassrooms(undefined, {
          bearerToken: token,
          signal: combineSignals(signal, sessionSignal),
        }),
      );
      return raw.map((c) => ({
        id: c.id,
        label: c.classCode ? `${c.classCode} — ${c.name}` : c.name,
      }));
    },

    async getEligible(signal) {
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          getEligibleDashboardLayouts({
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
          }),
        );
        const parsed = eligibleDtoSchema.safeParse(raw);
        if (!parsed.success) throw new HttpError("invalid-response");
        return parsed.data;
      } catch (error) {
        throw classifyDashboardError(error, "Không thể tải danh sách Dashboard khả dụng.");
      }
    },

    async selectLayout(layoutId) {
      try {
        await session.withToken((token, sessionSignal) =>
          selectDashboardLayout(
            { layoutId },
            { bearerToken: token, signal: sessionSignal },
          ),
        );
      } catch (error) {
        throw classifyDashboardError(error, "Không thể lưu lựa chọn Dashboard.");
      }
    },

    async readWidgets(layoutId, params, signal) {
      const initial = session.state();
      if (
        initial.status !== "verified" ||
        !hasDashboardCoreSourcePermissions(initial.permissions)
      ) {
        throw new DashboardError(
          "Bạn không có quyền xem dữ liệu điểm danh trên Dashboard này.",
          "forbidden",
        );
      }
      try {
        const raw = await session.withToken((token, sessionSignal) =>
          getDashboardWidgets(layoutId, params, {
            bearerToken: token,
            signal: combineSignals(signal, sessionSignal),
          }),
        );

        // Discard any response whose access scope changed while the request was in flight (TC-11).
        const after = session.state();
        if (
          after.status !== "verified" ||
          after.generation !== initial.generation ||
          after.accessRevision !== initial.accessRevision ||
          !hasDashboardCoreSourcePermissions(after.permissions)
        ) {
          throw new DashboardError(
            "Quyền truy cập đã thay đổi trong khi tải dữ liệu Dashboard.",
            "stale-access",
          );
        }

        const envelope = rawWidgetEnvelopeSchema.safeParse(raw);
        if (!envelope.success) throw new HttpError("invalid-response");

        const widgets: DashboardRenderedWidget[] = [];
        for (const item of envelope.data.items) {
          if (item.kind === "statistics") {
            const parsed = statsSchema.safeParse(item.data);
            if (!parsed.success) throw new HttpError("invalid-response");
            widgets.push({
              position: item.position,
              kind: "statistics",
              size: item.size,
              reportPath: item.reportPath,
              data: parsed.data,
            });
          } else if (item.kind === "bars" || item.kind === "line") {
            const parsed = z.array(seriesPointSchema).safeParse(item.data);
            if (!parsed.success) throw new HttpError("invalid-response");
            widgets.push({
              position: item.position,
              kind: item.kind,
              size: item.size,
              reportPath: item.reportPath,
              data: parsed.data,
            });
          } else {
            const parsed = z.array(rowSchema).safeParse(item.data);
            if (!parsed.success) throw new HttpError("invalid-response");
            widgets.push({
              position: item.position,
              kind: item.kind,
              size: item.size,
              reportPath: item.reportPath,
              data: parsed.data,
            });
          }
        }
        return widgets;
      } catch (error) {
        if (error instanceof HttpError && error.problemCode === "current_academic_year_not_selected") {
          throw new DashboardError(
            "Chưa có năm học hiện tại. Vui lòng liên hệ quản trị viên để thiết lập.",
            "unavailable",
          );
        }
        throw classifyDashboardError(
          error,
          "Không thể tải dữ liệu tiện ích Dashboard.",
        );
      }
    },
  };
}
