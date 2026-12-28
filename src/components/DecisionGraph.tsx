"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FileText,
  GitBranch,
  Check,
  HelpCircle,
  Plus,
  Minus,
  Maximize2,
  ArrowUpRight,
} from "lucide-react";
import { buildGraph } from "@/lib/graph";
import type { Analysis } from "@/lib/types";
export default function DecisionGraph({
  analysis,
  approved,
  selected,
  onSelect,
  onBrief,
}: {
  analysis: Analysis;
  approved: Record<string, string>;
  selected: string;
  onSelect: (id: string) => void;
  onBrief: () => void;
}) {
  const [all, setAll] = useState(false);
  const [zoom, setZoom] = useState(0.8);
  const holder = useRef<HTMLDivElement>(null);
  const graph = useMemo(
    () => buildGraph(analysis, approved, all),
    [analysis, approved, all],
  );
  const fit = () => {
    if (holder.current)
      setZoom(
        holder.current.clientWidth < 600
          ? 0.8
          : Math.min(
              1.12,
              Math.max(0.68, (holder.current.clientWidth - 36) / 1010),
            ),
      );
  };
  useEffect(() => {
    const element = holder.current;
    const observer = new ResizeObserver(fit);
    if (element) observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const connected = new Set(
    graph.edges
      .filter((e) => e.from === selected || e.to === selected)
      .flatMap((e) => [e.from, e.to]),
  );
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  return (
    <section className="graph-panel" aria-label="Evidence and decision graph">
      <div className="graph-toolbar">
        <span className="eyebrow">
          <GitBranch size={13} /> Live decision map
        </span>
        <button className="text-button" onClick={() => setAll(!all)}>
          {all
            ? "Show key decisions"
            : `Show all ${analysis.items.length} items`}
          <ArrowUpRight size={13} />
        </button>
      </div>
      <div className="graph-viewport" ref={holder}>
        <div
          className="graph-space"
          style={{
            width: 1010 * zoom + 28,
            height: Math.max(360, graph.height * zoom + 40),
          }}
        >
          <div
            className="graph-canvas"
            style={{
              width: 1010,
              height: graph.height,
              transform: `scale(${zoom})`,
            }}
          >
            <div className="graph-col-label" style={{ left: 27 }}>
              01 / SOURCE
            </div>
            <div className="graph-col-label" style={{ left: 258 }}>
              02 / STATED REQUIREMENTS
            </div>
            <div className="graph-col-label" style={{ left: 535 }}>
              03 / OPEN DECISIONS
            </div>
            <svg
              width="1010"
              height={graph.height}
              aria-hidden="true"
              className="graph-lines"
            >
              <defs>
                <marker
                  id="arrow-green"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#888888" />
                </marker>
                <marker
                  id="arrow-amber"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#bbbbbb" />
                </marker>
              </defs>
              {graph.edges.map((edge, n) => {
                const a = nodeMap.get(edge.from)!;
                const b = nodeMap.get(edge.to)!;
                const active = edge.from === selected || edge.to === selected;
                const x1 = a.x + 180,
                  y1 = a.y + 38,
                  x2 = b.x,
                  y2 = b.y + 38;
                const mid = (x1 + x2) / 2;
                return (
                  <path
                    key={`${edge.from}-${edge.to}-${n}`}
                    d={`M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2 - 5} ${y2}`}
                    className={`graph-edge ${edge.kind} ${active ? "edge-active" : ""}`}
                    style={{ opacity: selected && !active ? 0.22 : undefined }}
                    markerEnd={
                      edge.kind === "dependency"
                        ? "url(#arrow-amber)"
                        : "url(#arrow-green)"
                    }
                  >
                    <title>{edge.reason}</title>
                  </path>
                );
              })}
            </svg>
            {graph.nodes.map((node, n) => {
              const kind = node.status.startsWith("Confirmed")
                ? "confirmed"
                : node.status === "Unclear"
                  ? "unclear"
                  : node.kind === "decision"
                    ? "missing"
                    : "neutral";
              return (
                <button
                  key={node.id}
                  className={`graph-node ${kind} ${node.kind} ${selected === node.id ? "node-selected" : ""} ${connected.has(node.id) ? "node-connected" : ""}`}
                  style={{ left: node.x, top: node.y }}
                  onClick={() =>
                    node.kind === "brief" ? onBrief() : onSelect(node.id)
                  }
                  aria-pressed={selected === node.id}
                >
                  <span className="node-meta">
                    <span className="node-square">
                      {node.kind === "source" ? (
                        <FileText size={12} />
                      ) : node.kind === "brief" ? (
                        <FileText size={12} />
                      ) : kind === "confirmed" ? (
                        <Check size={10} />
                      ) : (
                        <HelpCircle size={10} />
                      )}
                    </span>
                    <span>
                      {node.kind === "source"
                        ? "SOURCE / 01"
                        : node.kind === "brief"
                          ? "OUTPUT"
                          : `${node.kind === "decision" ? "DEC" : "REQ"}-${String(n).padStart(2, "0")}`}
                    </span>
                  </span>
                  <span className="node-title">{node.label}</span>
                  <span className="node-status">
                    {node.status === "Confirmed by client reply"
                      ? "Reviewed answer"
                      : node.status}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="graph-footer">
        <div className="graph-legend">
          <span>
            <i className="line-sample" />
            Evidence
          </span>
          <span>
            <i className="line-sample dashed" />
            Planning dependency
          </span>
        </div>
        <div className="zoom-controls">
          <button
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(0.35, z - 0.1))}
          >
            <Minus size={14} />
          </button>
          <span>{Math.round(zoom * 100)}%</span>
          <button
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(1.6, z + 0.1))}
          >
            <Plus size={14} />
          </button>
          <button aria-label="Fit graph to view" onClick={fit}>
            <Maximize2 size={14} />
          </button>
        </div>
      </div>
      <div className="graph-footnote">
        {graph.hidden > 0
          ? `${graph.hidden} more items in the full graph · `
          : ""}
        Dashed connections are suggested planning relationships, not client
        commitments.
      </div>
    </section>
  );
}
