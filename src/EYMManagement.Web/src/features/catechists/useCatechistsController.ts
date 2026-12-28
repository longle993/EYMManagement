import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { useDemoCatechists } from "@/context/DemoDataContext";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import {
  parseCatechistListQuery,
  serializeCatechistListQuery,
} from "./catechistsListQuery";
import {
  catechistImportTemplatesKey,
  catechistListKey,
  catechistsListKey,
} from "./catechistsQueryKeys";
import {
  CatechistBulkDeleteError,
  type CatechistDraft,
  type CatechistId,
  type CatechistsDemoService,
  type CatechistsLiveService,
  type SelectedCatechistIds,
} from "./catechistsTypes";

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

function createDemoAdapter(demo: CatechistsDemoService): CatechistsLiveService {
  return {
    list: (query, signal) => demo.list(query, signal),
    create: (input) => demo.create(input),
    update: (id, input) => demo.update(id, input),
    async deleteSelected(ids) {
      for (const id of ids) {
        await demo.remove(id);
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

export function useCatechistsController(
  injectedService?: CatechistsLiveService,
) {
  const demoService = useDemoCatechists();
  const service = useMemo(
    () => injectedService ?? createDemoAdapter(demoService),
    [injectedService, demoService],
  );
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseCatechistListQuery,
      serialize: serializeCatechistListQuery,
    });

  const listIdentity = useMemo(
    () => serializeCatechistListQuery(query).toString(),
    [query],
  );

  const list = useQuery({
    queryKey: catechistsListKey(query),
    queryFn: ({ signal }) => service.list(query, signal),
  });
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
  const selectedCatechists = (list.data?.items ?? []).filter(
    (catechist) => selection[catechist.id],
  );

  const refresh = useCallback(async () => {
    await client.invalidateQueries({ queryKey: catechistListKey });
  }, [client]);

  const write = useMutation({
    mutationFn: ({ id, draft }: { id?: CatechistId; draft: CatechistDraft }) =>
      id ? service.update(id, draft) : service.create(draft),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (ids: SelectedCatechistIds) => service.deleteSelected(ids),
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
        error instanceof CatechistBulkDeleteError &&
        (error.kind === "uncertain" || error.kind === "not-found")
      ) {
        setSelection({});
        await refresh();
      }
    },
  });

  const exportWorkbook = useMutation({
    mutationFn: () => service.exportWorkbook(),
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

  return {
    query,
    listIdentity,
    changeQuery,
    search,
    setSearch,
    list,
    pages,
    selection,
    setSelection,
    selectedCatechists,
    write,
    remove,
    exportWorkbook,
    importTemplatesQueryKey: catechistImportTemplatesKey,
    listImportTemplates,
    downloadBlankTemplate,
    previewImport,
    confirmImport,
  };
}
