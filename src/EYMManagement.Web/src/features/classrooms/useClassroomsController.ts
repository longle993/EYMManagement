import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import {
  useDemoAcademicYears,
  useDemoClassrooms,
  useDemoDivisions,
} from "@/context/DemoDataContext";
import { useAccessState } from "@/features/access";
import type { AcademicYearsDemoService } from "@/features/academic-years/academicYearsTypes";
import type { DivisionsDemoService } from "@/features/divisions/divisionTypes";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import {
  parseClassroomListQuery,
  serializeClassroomListQuery,
} from "./classroomsListQuery";
import {
  classroomAcademicYearsLookupKey,
  classroomDivisionsLookupKey,
  classroomImportTemplatesKey,
  classroomListKey,
  classroomsListKey,
  demoClassroomAcademicYearsLookupKey,
  demoClassroomDivisionsLookupKey,
  liveClassroomListKey,
  liveClassroomsListKey,
} from "./classroomsQueryKeys";
import {
  ClassroomBulkDeleteError,
  type ClassroomDraft,
  type ClassroomId,
  type ClassroomRow,
  type ClassroomsDemoService,
  type ClassroomsLiveService,
  type SelectedClassroomIds,
} from "./classroomsTypes";

function triggerWorkbookDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function createDemoAdapter(
  demoClassrooms: ClassroomsDemoService,
  demoYears: AcademicYearsDemoService,
  demoDivisions: DivisionsDemoService,
): ClassroomsLiveService {
  return {
    async list(query, signal) {
      const page = await demoClassrooms.list(
        { ...query, division: query.divisionId },
        signal,
      );
      return {
        items: page.items.map((item) => ({
          id: item.id,
          academicYearId: item.academicYearId,
          classCode: item.classCode,
          name: item.name,
          divisionId: item.divisionId ?? item.division,
        })),
        page: page.page,
        pageSize: page.pageSize,
        totalCount: page.totalCount,
      };
    },
    async listAcademicYears() {
      return demoYears.snapshot();
    },
    async listDivisions() {
      return demoDivisions.snapshot();
    },
    async create(input) {
      const created = await demoClassrooms.create(input);
      return {
        id: created.id,
        academicYearId: created.academicYearId,
        classCode: created.classCode,
        name: created.name,
        divisionId: created.divisionId ?? created.division,
      };
    },
    async update(id, input) {
      const updated = await demoClassrooms.update(id, input);
      return {
        id: updated.id,
        academicYearId: updated.academicYearId,
        classCode: updated.classCode,
        name: updated.name,
        divisionId: updated.divisionId ?? updated.division,
      };
    },
    async deleteSelected(ids) {
      for (const id of ids) {
        await demoClassrooms.remove(id);
      }
    },
    async listImportTemplates() {
      return [];
    },
    async downloadBlankTemplate() {
      throw new Error("Không khả dụng ở chế độ thử nghiệm.");
    },
    async previewImport() {
      throw new Error("Không khả dụng ở chế độ thử nghiệm.");
    },
    async confirmImport() {
      throw new Error("Không khả dụng ở chế độ thử nghiệm.");
    },
    async exportWorkbook() {
      throw new Error("Không khả dụng ở chế độ thử nghiệm.");
    },
  };
}

export function useClassroomsController(
  injectedService?: ClassroomsLiveService,
) {
  const access = useAccessState();
  const canViewAcademicYears = access.permissions.has("ACADEMIC_YEAR:VIEW");
  const canViewDivisions = access.permissions.has("DIVISION:VIEW");
  const demoClassrooms = useDemoClassrooms();
  const demoYears = useDemoAcademicYears();
  const demoDivisions = useDemoDivisions();
  const isLive = Boolean(injectedService);
  const service = useMemo(
    () =>
      injectedService ??
      createDemoAdapter(demoClassrooms, demoYears, demoDivisions),
    [injectedService, demoClassrooms, demoYears, demoDivisions],
  );
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseClassroomListQuery,
      serialize: serializeClassroomListQuery,
    });

  const listIdentity = useMemo(
    () => serializeClassroomListQuery(query).toString(),
    [query],
  );

  const academicYearsQuery = useQuery({
    queryKey: isLive
      ? classroomAcademicYearsLookupKey
      : demoClassroomAcademicYearsLookupKey,
    queryFn: ({ signal }) => service.listAcademicYears(signal),
    enabled: canViewAcademicYears,
  });

  const divisionsQuery = useQuery({
    queryKey: isLive
      ? classroomDivisionsLookupKey
      : demoClassroomDivisionsLookupKey,
    queryFn: ({ signal }) => service.listDivisions(signal),
    enabled: canViewDivisions,
  });

  const list = useQuery({
    queryKey: isLive ? liveClassroomsListKey(query) : classroomsListKey(query),
    queryFn: ({ signal }) => service.list(query, signal),
  });

  const academicYears = useMemo(
    () => (canViewAcademicYears ? (academicYearsQuery.data ?? []) : []),
    [canViewAcademicYears, academicYearsQuery.data],
  );
  const divisions = useMemo(
    () => (canViewDivisions ? (divisionsQuery.data ?? []) : []),
    [canViewDivisions, divisionsQuery.data],
  );

  const yearNameById = useMemo(
    () => new Map(academicYears.map((item) => [item.id, item.name])),
    [academicYears],
  );
  const divisionNameById = useMemo(
    () => new Map(divisions.map((item) => [item.id, item.name])),
    [divisions],
  );

  const rows: ClassroomRow[] = useMemo(
    () =>
      (list.data?.items ?? []).map((item) => ({
        id: item.id,
        academicYearId: item.academicYearId,
        classCode: item.classCode,
        name: item.name,
        divisionId: item.divisionId,
        academicYearName: yearNameById.get(item.academicYearId) ?? "—",
        division: divisionNameById.get(item.divisionId) ?? "—",
      })),
    [list.data?.items, yearNameById, divisionNameById],
  );

  const clamp = useCallback(
    (page: number) => changeQuery({ page }, true),
    [changeQuery],
  );
  const pages = useClampListPage(
    query.page,
    query.pageSize,
    list.data?.totalCount,
    clamp,
  );
  const selectedClassrooms = rows.filter((classroom) => selection[classroom.id]);

  const refresh = useCallback(async () => {
    await client.invalidateQueries({
      queryKey: isLive ? liveClassroomListKey : classroomListKey,
    });
  }, [client, isLive]);

  const write = useMutation({
    mutationFn: ({ id, draft }: { id?: ClassroomId; draft: ClassroomDraft }) =>
      id ? service.update(id, draft) : service.create(draft),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (ids: SelectedClassroomIds) => service.deleteSelected(ids),
    onSuccess: async (_result, ids) => {
      const deletedSet = new Set<string>(ids);
      setSelection((current) => {
        const remaining: Record<string, boolean> = {};
        for (const [key, value] of Object.entries(current)) {
          if (value && !deletedSet.has(key)) {
            remaining[key] = true;
          }
        }
        return remaining;
      });
      await refresh();
    },
    onError: async (error) => {
      if (
        error instanceof ClassroomBulkDeleteError &&
        (error.kind === "uncertain" || error.kind === "not-found")
      ) {
        setSelection({});
        await refresh();
      }
    },
  });

  const exportWorkbook = useMutation({
    mutationFn: (academicYearId?: string | null) =>
      service.exportWorkbook(academicYearId),
    onSuccess: ({ blob, filename }) => {
      triggerWorkbookDownload(blob, filename);
    },
  });

  const listImportTemplates = useCallback(
    (signal?: AbortSignal) => service.listImportTemplates(signal),
    [service],
  );

  const downloadBlankTemplate = useCallback(
    async (templateId: string) => {
      const { blob, filename } = await service.downloadBlankTemplate(templateId);
      triggerWorkbookDownload(blob, filename);
    },
    [service],
  );

  const previewImport = useCallback(
    (templateId: string, file: Blob, mode?: string, signal?: AbortSignal) =>
      service.previewImport(templateId, file, mode, signal),
    [service],
  );

  const confirmImport = useCallback(
    async (
      templateId: string,
      file: Blob,
      previewToken: string,
      mode?: string,
    ) => {
      const outcome = await service.confirmImport(
        templateId,
        file,
        previewToken,
        mode,
      );
      await refresh();
      return outcome;
    },
    [service, refresh],
  );

  const academicYearLookupUnavailable =
    !canViewAcademicYears || academicYearsQuery.isError;
  const divisionLookupUnavailable = !canViewDivisions || divisionsQuery.isError;

  return {
    query,
    listIdentity,
    changeQuery,
    search,
    setSearch,
    academicYears,
    divisions,
    canViewAcademicYears,
    canViewDivisions,
    academicYearLookupUnavailable,
    divisionLookupUnavailable,
    academicYearLookupMessage: !canViewAcademicYears
      ? "Không có quyền xem danh mục năm học."
      : academicYearsQuery.isError
        ? "Không thể tải danh mục năm học."
        : null,
    divisionLookupMessage: !canViewDivisions
      ? "Không có quyền xem danh mục ngành."
      : divisionsQuery.isError
        ? "Không thể tải danh mục ngành."
        : null,
    list,
    rows,
    pages,
    selection,
    setSelection,
    selectedClassrooms,
    write,
    remove,
    exportWorkbook,
    importTemplatesQueryKey: classroomImportTemplatesKey,
    listImportTemplates,
    downloadBlankTemplate,
    previewImport,
    confirmImport,
  };
}
