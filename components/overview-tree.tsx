"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";

type StageKey = "acquire" | "build" | "contain";
type StageColor = "blue" | "green" | "orange";
type StatusKey = "active" | "planned" | "paused";

type Segment = {
  id: string;
  label: string;
  value: string;
  status: StatusKey;
};

type Condition = {
  id: string;
  label: string;
  value: string;
  segments: Segment[];
};

type StageData = {
  key: StageKey;
  label: string;
  subtitle: string;
  total: string;
  color: StageColor;
  conditions: Condition[];
};

type Connector = {
  from: string;
  to: string;
  color: StageColor;
};

const treeData: Record<StageKey, StageData> = {
  acquire: {
    key: "acquire",
    label: "Acquire",
    subtitle: "New patients",
    total: "12.4k pts",
    color: "blue",
    conditions: [
      {
        id: "diabetes",
        label: "Diabetes",
        value: "5.0k · 40.3%",
        segments: [
          { id: "dia-undiagnosed", label: "Undiagnosed", value: "3.2k · 25.9%", status: "active" },
          { id: "dia-prediabetic", label: "Pre-diabetic", value: "2.0k · 15.8%", status: "planned" },
        ],
      },
      {
        id: "hypertension",
        label: "Hypertension",
        value: "4.5k · 36.1%",
        segments: [
          { id: "hyp-undiagnosed", label: "Undiagnosed", value: "2.6k · 20.9%", status: "active" },
          { id: "hyp-risk", label: "At-Risk", value: "1.9k · 15.2%", status: "paused" },
        ],
      },
      {
        id: "obesity",
        label: "Obesity",
        value: "1.9k · 15.3%",
        segments: [{ id: "obesity-bmi", label: "BMI > 30", value: "1.9k · 15.3%", status: "planned" }],
      }
    ],
  },
  build: {
    key: "build",
    label: "Build",
    subtitle: "Enhance care",
    total: "9.8k pts",
    color: "green",
    conditions: [
      {
        id: "diabetes",
        label: "Diabetes",
        value: "3.6k · 36.7%",
        segments: [
          { id: "dia-followup", label: "Follow-up Care", value: "2.1k · 21.4%", status: "active" },
          { id: "dia-coaching", label: "Lifestyle Coaching", value: "1.5k · 15.3%", status: "planned" },
        ],
      },
      {
        id: "hypertension",
        label: "Hypertension",
        value: "2.8k · 28.4%",
        segments: [
          { id: "hyp-med", label: "Medication Adherence", value: "1.6k · 16.4%", status: "active" },
          { id: "hyp-monitor", label: "Remote Monitoring", value: "1.2k · 12.0%", status: "planned" },
        ],
      },
      {
        id: "obesity",
        label: "Obesity",
        value: "1.9k · 19.4%",
        segments: [{ id: "obesity-nutrition", label: "Nutrition Program", value: "1.9k · 19.4%", status: "active" }],
      }
    ],
  },
  contain: {
    key: "contain",
    label: "Contain",
    subtitle: "Retain at-risk",
    total: "7.3k pts",
    color: "orange",
    conditions: [
      {
        id: "diabetes",
        label: "Diabetes",
        value: "2.5k · 34.2%",
        segments: [
          { id: "dia-relapse", label: "Relapse Risk", value: "1.6k · 21.9%", status: "paused" },
          { id: "dia-reengage", label: "Re-engagement", value: "0.9k · 12.3%", status: "planned" },
        ],
      },
      {
        id: "hypertension",
        label: "Hypertension",
        value: "1.8k · 24.6%",
        segments: [
          { id: "hyp-watch", label: "Watchlist", value: "1.0k · 13.7%", status: "active" },
          { id: "hyp-return", label: "Care Return", value: "0.8k · 10.9%", status: "planned" },
        ],
      },
      {
        id: "obesity",
        label: "Obesity",
        value: "1.6k · 21.9%",
        segments: [{ id: "obesity-drop", label: "Drop-off Risk", value: "1.6k · 21.9%", status: "paused" }],
      }
    ],
  },
};

const statusLabelMap: Record<StatusKey, string> = {
  active: "Active",
  planned: "Planned",
  paused: "Paused",
};

const colorStrokeMap: Record<StageColor, string> = {
  blue: "#8CA5C3",
  green: "#8FC3A1",
  orange: "#E9BE8C",
};

function makePath(x1: number, y1: number, x2: number, y2: number) {
  const curve = Math.max(32, Math.abs(x2 - x1) * 0.38);
  return `M ${x1} ${y1} C ${x1 + curve} ${y1}, ${x2 - curve} ${y2}, ${x2} ${y2}`;
}

export function OverviewTree() {
  const [activeStage, setActiveStage] = useState<StageKey>("acquire");
  const [paths, setPaths] = useState<Array<{ id: string; d: string; color: StageColor }>>([]);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const stage = treeData[activeStage];

  const connectors = useMemo<Connector[]>(() => {
    const branchConnectors = stage.conditions.flatMap((condition) =>
      condition.segments.map((segment) => ({
        from: `condition-${condition.id}`,
        to: `segment-${segment.id}`,
        color: stage.color,
      })),
    );

    return [
      ...stage.conditions.map((condition) => ({
        from: "root",
        to: `condition-${condition.id}`,
        color: stage.color,
      })),
      ...branchConnectors,
    ];
  }, [stage]);

  useLayoutEffect(() => {
    const updatePaths = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        return;
      }

      const bounds = canvas.getBoundingClientRect();
      const nextPaths = connectors
        .map((connector) => {
          const fromNode = nodeRefs.current[connector.from];
          const toNode = nodeRefs.current[connector.to];
          if (!fromNode || !toNode) {
            return null;
          }

          const fromBounds = fromNode.getBoundingClientRect();
          const toBounds = toNode.getBoundingClientRect();

          const x1 = fromBounds.right - bounds.left;
          const y1 = fromBounds.top - bounds.top + fromBounds.height / 2;
          const x2 = toBounds.left - bounds.left;
          const y2 = toBounds.top - bounds.top + toBounds.height / 2;

          return {
            id: `${connector.from}-${connector.to}`,
            d: makePath(x1, y1, x2, y2),
            color: connector.color,
          };
        })
        .filter((item): item is { id: string; d: string; color: StageColor } => Boolean(item));

      setPaths(nextPaths);
    };

    updatePaths();

    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updatePaths) : null;
    if (resizeObserver && canvasRef.current) {
      resizeObserver.observe(canvasRef.current);
    }

    window.addEventListener("resize", updatePaths);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener("resize", updatePaths);
    };
  }, [connectors, stage]);

  return (
    <div className="overviewTree" ref={canvasRef}>
      <svg className="overviewTreeSvg" aria-hidden="true">
        {paths.map((path) => (
          <path
            key={path.id}
            d={path.d}
            className={`overviewTreePath ${path.color}`}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>

      <div className="overviewTreeHeaders">
        <span>CONDITION</span>
        <span>PATIENT SEGMENTS</span>
        <span>STATUS</span>
      </div>

      <div className="overviewTreeBody">
        <aside className="overviewTreeStages">
          {Object.values(treeData).map((item) => {
            const isActive = item.key === activeStage;
            return (
              <button
                key={item.key}
                type="button"
                className={`overviewTreeStageButton ${item.color} ${isActive ? "active" : ""}`}
                onClick={() => setActiveStage(item.key)}
              >
                <strong>{item.label}</strong>
                <span>{item.subtitle}</span>
              </button>
            );
          })}
        </aside>

        <div className="overviewTreeSelectedWrap">
          <div
            ref={(node) => {
              nodeRefs.current.root = node;
            }}
            className={`overviewTreeSelected ${stage.color}`}
          >
            <strong>{stage.label.toUpperCase()}</strong>
            <span>{stage.total}</span>
          </div>
        </div>

        <div className="overviewTreeColumns">
          <div className="overviewTreeConditionColumn">
            {stage.conditions.map((condition) => (
              <div key={condition.id} className="overviewTreeBranchRow">
                <div
                  ref={(node) => {
                    nodeRefs.current[`condition-${condition.id}`] = node;
                  }}
                  className={`overviewTreeBox overviewTreeCondition ${stage.color}`}
                >
                  <span>{condition.label}</span>
                  <strong>{condition.value}</strong>
                </div>
              </div>
            ))}
          </div>

          <div className="overviewTreeSegmentsColumn">
            {stage.conditions.map((condition) => (
              <div key={condition.id} className="overviewTreeSegmentStack">
                {condition.segments.map((segment) => (
                  <div key={segment.id} className="overviewTreeSegmentRow">
                    <div
                      ref={(node) => {
                        nodeRefs.current[`segment-${segment.id}`] = node;
                      }}
                      className={`overviewTreeBox overviewTreeSegment ${stage.color}`}
                    >
                      <span>{segment.label}</span>
                      <strong>{segment.value}</strong>
                    </div>
                    <span className={`overviewTreeStatus ${segment.status}`}>{statusLabelMap[segment.status]}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
