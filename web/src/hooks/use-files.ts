import { useEffect, useMemo, useState, useRef } from "react";
import { type FileFilter, type TelegramFile } from "@/lib/types";
import { useSWRConfig } from "swr";
import useSWRInfinite from "swr/infinite";
import { useSocketFeed } from "@/hooks/use-websocket";
import { WebSocketMessageType } from "@/lib/websocket-types";
import { usePathname, useSearchParams } from "next/navigation";
import { readFileFilters, writeFileFilters } from "@/lib/file-filter-url";
import { useDebounce, useDebouncedCallback } from "use-debounce";

const DEFAULT_FILTERS: FileFilter = {
  search: "",
  type: "media",
  downloadStatus: undefined,
  transferStatus: undefined,
  offline: false,
  seedOnly: false,
  tags: [],
};

type FileResponse = {
  files: TelegramFile[];
  count?: number | null;
  nextFromMessageId: number;
  nextSeedOffset?: number;
  hasMore?: boolean;
};

export function useFiles(
  accountId: string,
  chatId: string,
  messageThreadId?: number,
  link?: string,
  taskOnly = false,
) {
  const noAccountSpecified = accountId === "-1" && chatId === "-1";
  const url = noAccountSpecified
    ? "/files"
    : `/telegram/${accountId}/chat/${chatId}/files`;
  const { subscribe, isReady } = useSocketFeed();
  const { mutate: revalidate } = useSWRConfig();
  type Patch = Partial<TelegramFile> & { removed?: boolean };
  const [latestFilesStatus, setLatestFileStatus] = useState<
    Record<string, Patch>
  >({});
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filters = useMemo(
    () =>
      readFileFilters(
        new URLSearchParams(searchParams.toString()),
        pathname,
        noAccountSpecified,
      ),
    [searchParams, pathname, noAccountSpecified],
  );
  const setFilters = (
    value: FileFilter | ((previous: FileFilter) => FileFilter),
  ) => {
    const next = typeof value === "function" ? value(filters) : value;
    const url = new URL(window.location.href);
    url.search = writeFileFilters(url.searchParams, next).toString();
    window.history.replaceState(null, "", url);
  };
  const clearFilters = () => {
    setFilters({
      ...DEFAULT_FILTERS,
      type: "all",
      offline: noAccountSpecified,
      downloadStatus: taskOnly ? filters.downloadStatus : undefined,
    });
  };
  const unfinishedOnly = taskOnly && !filters.downloadStatus;
  const getKey = (page: number, previousPageData: FileResponse) => {
    const params = new URLSearchParams({
      ...(filters.search && {
        search: window.encodeURIComponent(filters.search),
      }),
      ...(filters.type && { type: filters.type }),
      ...(filters.extensions && { extensions: filters.extensions }),
      ...(taskOnly && { taskOnly: "true" }),
      ...(unfinishedOnly && { unfinishedOnly: "true" }),
      ...(filters.downloadStatus && { downloadStatus: filters.downloadStatus }),
      ...(filters.transferStatus && { transferStatus: filters.transferStatus }),
      ...(filters.offline && { offline: "true" }),
      ...(noAccountSpecified && filters.seedOnly && { seedOnly: "true" }),
      ...(filters.tags.length > 0 && {
        tags: filters.tags.join(","),
      }),
      ...(messageThreadId && { messageThreadId: messageThreadId.toString() }),
      ...(link && { link: window.encodeURIComponent(link) }),
      ...(filters.dateType && { dateType: filters.dateType }),
      ...(filters.dateRange && { dateRange: filters.dateRange.join(",") }),
      ...(filters.sizeRange && { sizeRange: filters.sizeRange.join(",") }),
      ...(filters.sizeUnit && { sizeUnit: filters.sizeUnit }),
      ...(filters.sort && { sort: filters.sort }),
      ...(filters.order && { order: filters.order }),
    });

    if (page === 0) {
      return `${url}?${params.toString()}`;
    }

    if (!previousPageData) {
      return null;
    }

    if (noAccountSpecified && filters.seedOnly) {
      params.set(
        "seedOffset",
        (previousPageData.nextSeedOffset ?? 0).toString(),
      );
    } else {
      params.set(
        "fromMessageId",
        previousPageData.nextFromMessageId.toString(),
      );
    }
    if (filters.offline && previousPageData.files.length > 0) {
      const lastFile =
        previousPageData.files[previousPageData.files.length - 1];
      if (filters.sort === "size") {
        params.set("fromSortField", lastFile!.size.toString());
      } else if (filters.sort === "completion_date") {
        params.set("fromSortField", lastFile!.completionDate.toString());
      } else if (filters.sort === "date") {
        params.set("fromSortField", lastFile!.date.toString());
      } else if (filters.sort === "reaction_count") {
        params.set("fromSortField", lastFile!.reactionCount.toString());
      }
    }
    return `${url}?${params.toString()}`;
  };

  const {
    data: pages,
    isLoading,
    isValidating,
    size,
    setSize,
    error,
    mutate,
  } = useSWRInfinite<FileResponse, Error>(getKey, {
    revalidateFirstPage: false,
    keepPreviousData: false,
    // WebSocket events handle progress. Only reconcile the first page periodically.
    refreshInterval: noAccountSpecified
      ? (pages) => ((pages?.length ?? 0) > 1 ? 0 : 30000)
      : 0,
  });

  const [debounceLoading] = useDebounce(
    isLoading || (isValidating && size > (pages?.length ?? 0)),
    250,
    {
      leading: true,
      maxWait: 1000,
    },
  );

  // Work with the existing socket. Coalesce bursts by file, so updates for different
  // transfers in the same React render are not lost. Late frames for other chats
  // must not accumulate in this view.
  const reconcile = useDebouncedCallback(
    () => {
      if (!taskOnly || size === 1) void mutate();
    },
    1600,
    { maxWait: 10000 },
  );
  const updateTotals = useDebouncedCallback(
    () => {
      void revalidate("/files/count");
      void revalidate("/storage");
    },
    1800,
    { maxWait: 12000 },
  );
  const connected = useRef(false);
  useEffect(() => {
    if (!isReady) return;
    if (connected.current) {
      void mutate();
      if (taskOnly) updateTotals();
    }
    connected.current = true;
  }, [isReady, mutate, taskOnly, updateTotals]);
  // Appending another page leaves the first page intact. Do not undo live changes.
  const firstPage = pages?.[0];
  useEffect(() => setLatestFileStatus({}), [firstPage]);
  useEffect(() => {
    if (!pages) return;
    const known = new Map(
      pages.flatMap((page) =>
        page.files.map((f) => [f.uniqueId, f.downloadStatus] as const),
      ),
    );
    const unlisted = new Map<string, string>();
    const pending = new Map<string, Patch>();
    let timer: number | undefined;
    const flush = () => {
      const changes = Array.from(pending);
      timer = undefined;
      pending.clear();
      setLatestFileStatus((previous) => {
        const next = { ...previous };
        for (const [id, patch] of changes)
          next[id] = { ...previous[id], ...patch };
        return next;
      });
    };
    const unsubscribe = subscribe(({ type, data }) => {
      if (type !== WebSocketMessageType.FILE_STATUS || !data) return;
      const frame = data as Patch & { fileId?: number; type?: string };
      const id = frame.uniqueId;
      if (!id) return;
      if ((data as { type?: string }).type === "thumbnail") {
        if (!taskOnly) reconcile();
        return;
      }
      const status = frame.removed ? "idle" : frame.downloadStatus;
      if (
        taskOnly &&
        status &&
        status !== (known.get(id) ?? unlisted.get(id))
      ) {
        updateTotals();
        if (known.has(id)) known.set(id, status);
        else {
          if (unlisted.size >= 500) unlisted.clear();
          unlisted.set(id, status);
          if (
            status !== "idle" &&
            (filters.downloadStatus
              ? filters.downloadStatus === status
              : status !== "completed")
          )
            reconcile();
        }
      }
      if (!known.has(id)) return;
      const { fileId, ...rest } = frame;
      const patch: Patch = frame.removed
        ? {
            removed: true,
            downloadStatus: "idle",
            transferStatus: "idle",
            downloadedSize: 0,
            localPath: "",
            completionDate: 0,
          }
        : { ...rest, removed: false };
      if (!frame.removed) {
        if (!patch.downloadStatus) delete patch.downloadStatus;
        if (patch.localPath == null) delete patch.localPath;
        if (patch.completionDate == null) delete patch.completionDate;
      }
      if (fileId != null) patch.id = fileId;
      if (frame.downloadStatus && frame.downloadStatus !== "error") {
        patch.errorCode = null;
        patch.errorMessage = null;
        patch.errorAt = null;
      }
      pending.set(id, { ...pending.get(id), ...patch });
      timer ??= window.setTimeout(flush, 180);
    });
    return () => {
      unsubscribe();
      window.clearTimeout(timer);
      reconcile.cancel();
    };
  }, [
    pages,
    subscribe,
    reconcile,
    taskOnly,
    filters.downloadStatus,
    updateTotals,
  ]);

  const files = useMemo(() => {
    if (!pages) return [];
    const files: TelegramFile[] = [];
    pages.forEach((page) => {
      page.files.forEach((file) => {
        if (file.originalDeleted && latestFilesStatus[file.uniqueId]?.removed) {
          return;
        }
        const merged = { ...file, ...latestFilesStatus[file.uniqueId] };
        // Live WebSocket updates can change a row's status after it was fetched. When a status
        // filter is active, drop rows that no longer match so the filtered view stays consistent
        // (otherwise e.g. a "downloading" filter keeps showing files that just completed).
        if (
          unfinishedOnly &&
          (merged.downloadStatus === "completed" ||
            merged.downloadStatus === "idle")
        ) {
          return;
        }
        if (
          filters.downloadStatus &&
          merged.downloadStatus !== filters.downloadStatus
        ) {
          return;
        }
        if (
          filters.transferStatus &&
          merged.transferStatus !== filters.transferStatus
        ) {
          return;
        }
        files.push(merged);
      });
    });
    files.forEach((file, index) => {
      file.prev = files[index - 1];
      file.next = files[index + 1];
    });
    return files;
  }, [
    pages,
    latestFilesStatus,
    filters.downloadStatus,
    filters.transferStatus,
    unfinishedOnly,
  ]);

  const hasMore = useMemo(() => {
    if (!pages || pages.length === 0) return true;

    const fetchedCount = pages.reduce((acc, d) => acc + d.files.length, 0);
    const lastPage = pages[pages.length - 1];
    let hasMore = false;
    if (lastPage) {
      if (lastPage.hasMore !== undefined) return lastPage.hasMore;
      const count = lastPage.count;
      hasMore =
        (typeof count !== "number" || count > fetchedCount) &&
        lastPage.nextFromMessageId !== 0;
    }
    return hasMore;
  }, [pages]);

  const totalCount = useMemo(() => {
    if (!pages || pages.length === 0) return undefined;
    for (let index = pages.length - 1; index >= 0; index -= 1) {
      const count = pages[index]?.count;
      if (typeof count === "number") {
        return count;
      }
    }
    return undefined;
  }, [pages]);

  const handleLoadMore = async () => {
    if (isLoading || isValidating || !hasMore || error) return;
    await setSize(size + 1);
  };

  const handleFilterChange = async (newFilters: FileFilter) => {
    if (
      Object.keys(newFilters).every(
        (key) =>
          newFilters[key as keyof FileFilter] ===
          filters[key as keyof FileFilter],
      )
    ) {
      return;
    }
    setFilters(newFilters);
    await setSize(1);
  };

  const updateField = async (
    uniqueId: string,
    patch: Partial<TelegramFile>,
  ) => {
    await mutate((pages) => {
      if (!pages) return [];

      return pages.map((page) => {
        const newFiles = page.files.map((file) =>
          file.uniqueId === uniqueId ? { ...file, ...patch } : file,
        );
        return {
          ...page,
          files: newFiles,
        };
      });
    }, false);
  };

  return {
    size,
    files,
    filters,
    isLoading: isLoading || debounceLoading,
    error,
    refresh: mutate,
    updateField,
    handleFilterChange,
    clearFilters,
    handleLoadMore,
    hasMore,
    loadedCount: files.length,
    totalCount,
  };
}
