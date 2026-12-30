import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { useDemoChildren } from "@/context/DemoDataContext";
import { useClampListPage, useListUrlState } from "@/hooks/useListUrlState";
import {
  parseChildListQuery,
  serializeChildListQuery,
} from "./childrenListQuery";
import {
  childImportTemplatesKey,
  childListKey,
  childrenListKey,
} from "./childrenQueryKeys";
import {
  ChildBulkDeleteError,
  type Child,
  type ChildId,
  type ChildrenDemoService,
  type ChildrenLiveService,
  type LiveChild,
  type LiveChildDraft,
  type SelectedChildIds,
} from "./childrenTypes";

function splitDemoName(fullName: string): {
  surnameAndMiddleName: string;
  givenName: string;
} {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) {
    return { surnameAndMiddleName: parts[0] ?? "", givenName: parts[0] ?? "" };
  }
  const givenName = parts[parts.length - 1];
  const surnameAndMiddleName = parts.slice(0, -1).join(" ");
  return { surnameAndMiddleName, givenName };
}

function adaptDemoChild(child: Child): LiveChild {
  const { surnameAndMiddleName, givenName } = splitDemoName(child.name);
  return {
    id: child.id,
    saintName: "",
    surnameAndMiddleName,
    givenName,
    dateOfBirth: child.birthDate,
    parentPhone: "",
    fullName: child.name,
  };
}

function createDemoAdapter(demo: ChildrenDemoService): ChildrenLiveService {
  return {
    async list(query, signal) {
      const page = await demo.list(query, signal);
      return {
        items: page.items.map(adaptDemoChild),
        page: page.page,
        pageSize: page.pageSize,
        totalCount: page.totalCount,
      };
    },
    async create(input) {
      const created = await demo.create({
        name: [input.saintName, input.surnameAndMiddleName, input.givenName]
          .filter(Boolean)
          .join(" "),
        birthDate: input.dateOfBirth,
        division: "Thiếu nhi",
        classroom: "",
      });
      return adaptDemoChild(created);
    },
    async update(id, input) {
      const updated = await demo.update(id, {
        name: [input.saintName, input.surnameAndMiddleName, input.givenName]
          .filter(Boolean)
          .join(" "),
        birthDate: input.dateOfBirth,
        division: "Thiếu nhi",
        classroom: "",
      });
      return adaptDemoChild(updated);
    },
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

export function triggerWorkbookDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function useChildrenController(injectedService?: ChildrenLiveService) {
  const demoService = useDemoChildren();
  const service = useMemo(
    () => injectedService ?? createDemoAdapter(demoService),
    [injectedService, demoService],
  );
  const client = useQueryClient();
  const { query, changeQuery, search, setSearch, selection, setSelection } =
    useListUrlState({
      parse: parseChildListQuery,
      serialize: serializeChildListQuery,
    });

  const listIdentity = useMemo(
    () => serializeChildListQuery(query).toString(),
    [query],
  );

  const list = useQuery({
    queryKey: childrenListKey(query),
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
  const selectedChildren = (list.data?.items ?? []).filter(
    (child) => selection[child.id],
  );

  const refresh = useCallback(async () => {
    await client.invalidateQueries({ queryKey: childListKey });
  }, [client]);

  const write = useMutation({
    mutationFn: ({ id, draft }: { id?: ChildId; draft: LiveChildDraft }) =>
      id ? service.update(id, draft) : service.create(draft),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (ids: SelectedChildIds) => service.deleteSelected(ids),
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
        error instanceof ChildBulkDeleteError &&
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
    selectedChildren,
    write,
    remove,
    loadDetail: service.get
      ? (id: ChildId, signal?: AbortSignal) => service.get!(id, signal)
      : undefined,
    exportWorkbook,
    importTemplatesQueryKey: childImportTemplatesKey,
    listImportTemplates,
    downloadBlankTemplate,
    previewImport,
    confirmImport,
  };
}
