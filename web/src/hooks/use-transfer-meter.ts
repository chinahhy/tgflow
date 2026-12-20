import { useEffect, useState } from "react";
import { useSocketFeed } from "./use-websocket";
import { WebSocketMessageType } from "@/lib/websocket-types";
import type { TDFile } from "@/lib/types";

type Sample = { bytes: number; at: number; speed: number; seen: number };
export function sample(
  previous: Sample | undefined,
  bytes: number,
  at: number,
  seen: number,
): Sample {
  if (previous && previous.at >= at) return previous;
  if (previous && bytes >= previous.bytes && at - previous.at < 350)
    return previous;
  const speed =
    previous && at - previous.at <= 5000
      ? Math.max(0, ((bytes - previous.bytes) * 1000) / (at - previous.at))
      : 0;
  return { bytes, at, speed, seen };
}

// One clock for every active transfer. No idle polling or individual row timers.
export function useTransferMeter() {
  const { subscribe, isReady } = useSocketFeed();
  const [rates, setRates] = useState(new Map<string, Sample>());
  useEffect(() => {
    const current = new Map<string, Sample>();
    let timer: number | undefined;
    const flush = () => {
      timer = undefined;
      const now = Date.now();
      for (const [key, item] of current)
        if (now - item.seen > 4000) current.delete(key);
      setRates(new Map(current));
      if (current.size) timer = window.setTimeout(flush, 500);
    };
    const unsubscribe = subscribe(({ type, data, timestamp }) => {
      if (type === WebSocketMessageType.FILE_UPDATE) {
        const file = (data as { file?: TDFile })?.file;
        const id = file?.remote?.uniqueId;
        const bytes = file?.local?.downloadedSize;
        if (!id || bytes === undefined || !Number.isFinite(timestamp)) return;
        if (file.local?.isDownloadingActive)
          current.set(
            id,
            sample(current.get(id), bytes, timestamp, Date.now()),
          );
        else current.delete(id);
      } else if (type === WebSocketMessageType.FILE_STATUS) {
        const status = data as {
          uniqueId: string;
          downloadStatus?: string;
          downloadedSize?: number;
        };
        if (!status?.downloadStatus || !status.uniqueId) return;
        if (status.downloadStatus === "downloading") {
          if (status.downloadedSize === undefined) return;
          current.set(
            status.uniqueId,
            sample(
              current.get(status.uniqueId),
              status.downloadedSize,
              timestamp,
              Date.now(),
            ),
          );
        } else current.delete(status.uniqueId);
      } else return;
      timer ??= window.setTimeout(flush, 250);
    });
    return () => {
      unsubscribe();
      window.clearTimeout(timer);
      setRates(new Map());
    };
  }, [subscribe, isReady]);
  return rates;
}
