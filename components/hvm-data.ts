import rawDataset from "../public/data/hvm-dataset.json";

export type StageKey = "acquire" | "build" | "contain";
export type StageColor = "blue" | "green" | "orange";
export type StatusKey = "active" | "planned" | "paused";

export type HvmDatasetRow = {
  campaignId: string;
  provider: string;
  stage: string;
  campaignName: string;
  condition: string;
  subCondition: number | string;
  status: string;
  period: string;
  booked: number | string | null;
  target: number | string | null;
  contacted: number | string | null;
  enrolled: number | string | null;
  attended: number | string | null;
  seenRate: number | string | null;
  engagement: number | string | null;
  conversion: number | string | null;
  revenue: number | string | null;
  avgRevPatient: number | string | null;
  costMember: number | string | null;
};

export type Segment = {
  id: string;
  label: string;
  value: string;
  total: number;
  status: StatusKey;
};

export type Condition = {
  id: string;
  label: string;
  value: string;
  total: number;
  segments: Segment[];
};

export type StageData = {
  key: StageKey;
  label: string;
  subtitle: string;
  total: string;
  color: StageColor;
  conditions: Condition[];
};

const stageMeta: Record<StageKey, Omit<StageData, "total" | "conditions">> = {
  acquire: {
    key: "acquire",
    label: "Acquire",
    subtitle: "New patients",
    color: "blue",
  },
  build: {
    key: "build",
    label: "Build",
    subtitle: "Enhance care",
    color: "green",
  },
  contain: {
    key: "contain",
    label: "Contain",
    subtitle: "Retain at-risk",
    color: "orange",
  },
};

const stageKeyMap: Record<string, StageKey> = {
  acquire: "acquire",
  build: "build",
  contain: "contain",
};

const statusMap: Record<string, StatusKey> = {
  live: "active",
  active: "active",
  completed: "active",
  planned: "planned",
  upcoming: "planned",
  paused: "paused",
  hold: "paused",
};

export const hvmDataset = rawDataset as HvmDatasetRow[];

function toNumber(value: HvmDatasetRow[keyof HvmDatasetRow]) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.replace(/,/g, ""));
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function formatCompact(value: number) {
  const abs = Math.abs(value);

  if (abs >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
  }

  if (abs >= 1_000) {
    return `${(value / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}k`;
  }

  return Math.round(value).toLocaleString();
}

function formatShare(value: number, total: number) {
  if (!total) {
    return "0.0%";
  }

  return `${((value / total) * 100).toFixed(1)}%`;
}

function statusForRows(rows: HvmDatasetRow[]): StatusKey {
  const statuses = rows.map((row) => statusMap[String(row.status).toLowerCase()] ?? "planned");

  if (statuses.includes("active")) {
    return "active";
  }

  if (statuses.includes("paused")) {
    return "paused";
  }

  return "planned";
}

export function getOverviewTreeData(): Record<StageKey, StageData> {
  return (Object.keys(stageMeta) as StageKey[]).reduce(
    (result, stageKey) => {
      const stageRows = hvmDataset.filter((row) => stageKeyMap[String(row.stage).toLowerCase()] === stageKey);
      const stageTotal = stageRows.reduce((sum, row) => sum + toNumber(row.target), 0);
      const conditionNames = Array.from(new Set(stageRows.map((row) => String(row.condition || "Unknown"))));

      const conditions = conditionNames
        .map<Condition>((conditionName) => {
          const conditionRows = stageRows.filter((row) => String(row.condition || "Unknown") === conditionName);
          const conditionTotal = conditionRows.reduce((sum, row) => sum + toNumber(row.target), 0);
          const segmentNames = Array.from(new Set(conditionRows.map((row) => String(row.subCondition || "Unknown"))));

          const segments = segmentNames
            .map((segmentName) => {
              const segmentRows = conditionRows.filter((row) => String(row.subCondition || "Unknown") === segmentName);
              const segmentTotal = segmentRows.reduce((sum, row) => sum + toNumber(row.target), 0);

              return {
                total: segmentTotal,
                id: `${slugify(conditionName)}-${slugify(segmentName)}`,
                label: segmentName === "Unknown" ? "Unknown cohort" : `Cohort ${segmentName}`,
                value: `${formatCompact(segmentTotal)} · ${formatShare(segmentTotal, stageTotal)}`,
                status: statusForRows(segmentRows),
              };
            })
            .sort((a, b) => b.total - a.total);

          return {
            id: slugify(conditionName),
            label: conditionName,
            value: `${formatCompact(conditionTotal)} · ${formatShare(conditionTotal, stageTotal)}`,
            total: conditionTotal,
            segments,
          };
        })
        .sort((a, b) => b.total - a.total);

      result[stageKey] = {
        ...stageMeta[stageKey],
        total: `${formatCompact(stageTotal)} pts`,
        conditions,
      };

      return result;
    },
    {} as Record<StageKey, StageData>,
  );
}
