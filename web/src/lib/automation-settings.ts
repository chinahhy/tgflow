import type { Auto } from "@/lib/types";

export function defaultAutomation(): Auto {
  return {
    preload: { enabled: false },
    download: {
      enabled: false,
      rule: {
        query: "",
        fileTypes: [],
        downloadHistory: false,
        downloadCommentFiles: false,
        filterExpr: "",
      },
    },
    transfer: {
      enabled: false,
      rule: {
        transferHistory: false,
        destination: "",
        transferPolicy: "GROUP_BY_CHAT",
        duplicationPolicy: "SKIP",
        useCaptionName: false,
        extra: {},
      },
    },
  };
}

// Older chat records may omit inactive sections or use null for unbounded fields.
export function readAutomation(auto?: Auto): Auto {
  const defaults = defaultAutomation();
  if (!auto) return defaults;
  const rule = auto.download?.rule;
  return {
    ...auto,
    preload: auto.preload ?? defaults.preload,
    download: {
      ...defaults.download,
      ...auto.download,
      rule: {
        ...defaults.download.rule,
        ...rule,
        fileTypes: rule?.fileTypes ?? [],
        query: rule?.query ?? "",
        filterExpr: rule?.filterExpr ?? "",
      },
    },
    transfer: {
      ...defaults.transfer,
      ...auto.transfer,
      rule: { ...defaults.transfer.rule, ...auto.transfer?.rule },
    },
  };
}

export function automationValidationError(auto: Auto): string | undefined {
  const rule = auto.download.rule;
  if (
    (rule.minSize != null &&
      (!Number.isFinite(rule.minSize) || rule.minSize < 0)) ||
    (rule.maxSize != null &&
      (!Number.isFinite(rule.maxSize) || rule.maxSize < (rule.minSize ?? 0)))
  )
    return "Maximum size must be greater than or equal to minimum size.";
  if (
    auto.transfer.enabled &&
    (!auto.transfer.rule.destination ||
      !/^[\/\\]?(?:[^<>:"|?*\/\\]+[\/\\]?)*$/.test(
        auto.transfer.rule.destination,
      ))
  )
    return "Please enter a valid destination folder path";
}
