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
      rule: {
        ...defaults.transfer.rule,
        ...auto.transfer?.rule,
        destination: auto.transfer?.rule?.destination ?? "",
        extra: auto.transfer?.rule?.extra ?? {},
      },
    },
  };
}

export function automationValidationError(auto: Auto): string | undefined {
  const rule = auto.download.rule;
  if (
    auto.download.enabled &&
    ((rule.minSize != null &&
      (!Number.isFinite(rule.minSize) || rule.minSize < 0)) ||
      (rule.maxSize != null &&
        (!Number.isFinite(rule.maxSize) || rule.maxSize < (rule.minSize ?? 0))))
  )
    return "Maximum size must be greater than or equal to minimum size.";
  if (
    auto.download.enabled &&
    ((rule.extensions?.length ?? 0) > 32 ||
      rule.extensions?.some((ext) => !/^[a-z0-9][a-z0-9_-]{0,15}$/i.test(ext)))
  )
    return "Use up to 32 extensions such as mp4 or mkv, without wildcards.";
  const path = auto.transfer.rule.destination;
  if (
    auto.transfer.enabled &&
    (!path?.trim() ||
      /[<>:"|?*]/.test(path) ||
      path.split(/[\\/]/).includes(".."))
  )
    return "Please enter a valid destination folder path";
}

export function isSubscribed(auto?: Auto) {
  return Boolean(
    auto?.download?.enabled ||
    auto?.preload?.enabled ||
    auto?.transfer?.enabled,
  );
}

export function subscriptionDraft(auto?: Auto): Auto {
  if (isSubscribed(auto)) return readAutomation(auto);
  const draft = defaultAutomation();
  draft.download.enabled = true;
  return draft;
}

export const attachmentTypes = ["photo", "video", "audio", "file"] as const;
export function allTypes(types: Auto["download"]["rule"]["fileTypes"]) {
  return !types.length || attachmentTypes.every((type) => types.includes(type));
}

export function parseExtensions(text: string) {
  return [
    ...new Set(
      text
        .toLowerCase()
        .split(/[,;，；、\s]+/)
        .filter(Boolean)
        .map((ext) => ext.replace(/^\./, "")),
    ),
  ];
}
