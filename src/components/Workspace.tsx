"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Archive,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Copy,
  Download,
  FileText,
  Fingerprint,
  FolderOpen,
  GitBranch,
  History,
  Info,
  LayoutDashboard,
  Link2,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Badge, Brand, copyText, Modal } from "./UI";
import DecisionGraph from "./DecisionGraph";
import Inspector from "./Inspector";
import Intake from "./Intake";
import ClientForm from "./ClientForm";
import AnswerReview from "./AnswerReview";
import { playEntrySound } from "@/lib/entry-sound";
import { reviewAnswer } from "@/lib/answer-review";
import { compileAnalysis } from "@/lib/analyze";
import { composeBrief, currentItems, deliverables } from "@/lib/brief";
import { compareScope, type Change } from "@/lib/changes";
import {
  decodeQuestions,
  encodeQuestions,
  ReplySchema,
  type QuestionSet,
} from "@/lib/clarify";
import { interpretationCheck, questionImpact, shortLabel } from "@/lib/graph";
import { maskPrivateText, restoreText } from "@/lib/privacy";
import { makeProject, withEvent } from "@/lib/project";
import { samples } from "@/lib/samples";
import {
  downloadFile,
  DraftSchema,
  readProjects,
  writeProjects,
} from "@/lib/storage";
import type { RawCandidateItem } from "@/lib/engine/verify";
import type { AuditItem, Draft, Stage } from "@/lib/types";

const tabs: { id: Stage; label: string; icon: typeof GitBranch }[] = [
  { id: "graph", label: "Decision graph", icon: GitBranch },
  { id: "review", label: "Evidence ledger", icon: Fingerprint },
  { id: "questions", label: "Client questions", icon: MessageSquare },
  { id: "brief", label: "Project brief", icon: FileText },
  { id: "scope", label: "Scope guard", icon: ShieldCheck },
  { id: "replay", label: "Replay", icon: History },
];
type Page = "workspace" | "saved" | "examples" | "settings";
type Dialog = "intake" | "export" | "share" | "help" | "baseline" | null;
const dateLabel = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
function HighlightedSource({
  text,
  items,
  selected,
  onSelect,
}: {
  text: string;
  items: AuditItem[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  const spans = items
    .filter((i) => i.quote && i.start != null && i.end != null)
    .sort((a, b) => a.start! - b.start! || b.end! - a.end!);
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  for (const item of spans) {
    if (item.start! < cursor) continue;
    parts.push(text.slice(cursor, item.start!));
    parts.push(
      <button
        key={item.id}
        onClick={() => onSelect(item.id)}
        className={`source-highlight ${item.status.startsWith("Confirmed") ? "confirmed" : "unclear"} ${selected === item.id ? "highlight-selected" : ""}`}
        title={`Inspect: ${shortLabel(item)}`}
      >
        {text.slice(item.start!, item.end!)}
      </button>,
    );
    cursor = item.end!;
  }
  parts.push(text.slice(cursor));
  return <div className="source-text">{parts}</div>;
}

export default function Workspace() {
  const [draft, setDraft] = useState<Draft>(() =>
    makeProject(samples[0].title, samples[0].text, "demo-lumina"),
  );
  const [stage, setStage] = useState<Stage>("graph");
  const [page, setPage] = useState<Page>("workspace");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [saved, setSaved] = useState<Draft[]>([]);
  const [dirty, setDirty] = useState(false);
  const [selected, setSelected] = useState(
    () =>
      compileAnalysis(samples[0].text).items.find(
        (i) => i.status === "Unclear" && i.category === "date",
      )?.id || "source",
  );
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sessionKey, setSessionKey] = useState("");
  const [configured, setConfigured] = useState(false);
  const [model, setModel] = useState("gemini-2.5-flash");
  const [defaultMode, setDefaultMode] = useState<"local" | "gemini">("local");
  const [questionSet, setQuestionSet] = useState<QuestionSet | null>(null);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [allQuestions, setAllQuestions] = useState(false);
  const [friendly, setFriendly] = useState(true);
  const [baselineReason, setBaselineReason] = useState("");
  const [baselineCheck, setBaselineCheck] = useState(false);
  const [followup, setFollowup] = useState("");
  const [changes, setChanges] = useState<Change[]>([]);
  const [dispositions, setDispositions] = useState<Record<string, string>>({});
  const [fee, setFee] = useState("");
  const [timing, setTiming] = useState("");
  const [approval, setApproval] = useState("");
  const [approvalCheck, setApprovalCheck] = useState(false);
  const [baselineIndex, setBaselineIndex] = useState(-1);
  const [pendingDelete, setPendingDelete] = useState("");
  const backupInput = useRef<HTMLInputElement>(null),
    replyInput = useRef<HTMLInputElement>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const [intakeInitial, setIntakeInitial] = useState<{
    title: string;
    text: string;
  }>({ title: "", text: "" });
  useEffect(() => {
    playEntrySound();
    setSaved(readProjects());
    const hash = window.location.hash;
    if (hash.startsWith("#view=")) {
      const view = hash.slice(6);
      if (tabs.some((t) => t.id === view)) setStage(view as Stage);
    }
    if (hash.startsWith("#clarify=")) {
      const set = decodeQuestions(hash.slice(9));
      if (set) setQuestionSet(set);
      else setToast("This clarification link is invalid or too large.");
    }
    fetch("/api/analyze")
      .then((r) => r.json())
      .then((r) => {
        setConfigured(r.configured);
        setModel(r.model);
      })
      .catch(() => setConfigured(false));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
  const items = useMemo(
    () => currentItems(draft.analysis, draft.approved),
    [draft.analysis, draft.approved],
  );
  const currentItem = items.find((i) => i.id === selected);
  const counts = {
    Confirmed: items.filter((i) => i.status.startsWith("Confirmed")).length,
    Unclear: items.filter((i) => i.status === "Unclear").length,
    Missing: items.filter((i) => i.status === "Missing").length,
  };
  const openQuestions = draft.analysis.questions.filter(
    (q) => !draft.approved[q.linkedItemId || ""],
  );
  const selectedQuestions = openQuestions
    .slice(0, allQuestions ? 30 : 7)
    .filter((q) => !excluded.includes(q.id));
  const generatedBrief = composeBrief(
    draft.title,
    draft.analysis,
    draft.approved,
    draft.notes,
  );
  const baseline = draft.snapshots.at(-1);
  const activeSnapshot =
    baselineIndex >= 0 ? draft.snapshots[baselineIndex] : undefined;
  const update = (change: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...change, updatedAt: new Date().toISOString() }));
    setDirty(true);
  };
  const notify = (message: string) => setToast(message);
  const copy = async (text: string) => {
    try {
      await copyText(text);
      notify("Copied to clipboard.");
    } catch (e) {
      notify((e as Error).message);
    }
  };
  const save = () => {
    try {
      const value = { ...draft, updatedAt: new Date().toISOString() };
      const list = [value, ...saved.filter((p) => p.id !== value.id)];
      writeProjects(list);
      setSaved(list);
      setDirty(false);
      notify("Project saved in this browser.");
    } catch {
      notify(
        "Browser storage is unavailable or full. Download a JSON backup instead.",
      );
    }
  };
  const openProject = (project: Draft) => {
    if (
      dirty &&
      !window.confirm(
        "Open this project and discard unsaved changes? Save the current project first if you need it.",
      )
    )
      return;
    setDraft(project);
    setPage("workspace");
    setStage("graph");
    setSelected(
      project.analysis.items.find((i) => i.status === "Unclear")?.id ||
        "source",
    );
    setDirty(false);
    setChanges([]);
    setFollowup("");
    setDispositions({});
    setExcluded([]);
    setBaselineIndex(-1);
    setSearch("");
    setFilter("All");
  };
  const openIntake = (initial = { title: "", text: "" }) => {
    setIntakeInitial(initial);
    setError("");
    setDialog("intake");
  };
  const analyze = async (
    title: string,
    original: string,
    mode: "local" | "gemini",
  ) => {
    if (busy) return;
    if (original.trim().length < 3 || original.length > 5000) {
      setError("Paste between 3 and 5,000 characters.");
      return;
    }
    if (
      dirty &&
      !window.confirm(
        "Analyze as a new project and discard current unsaved changes?",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      let analysis;
      if (mode === "gemini") {
        const masked = maskPrivateText(original);
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: masked.masked,
            apiKey: sessionKey || undefined,
          }),
        });
        const result = await response.json();
        if (!response.ok)
          throw new Error(
            result.error ||
              "Gemini analysis failed. Select Local scanner to continue offline.",
          );
        const candidates = (result.candidates as RawCandidateItem[]).map(
          (c) => ({
            ...c,
            quote: restoreText(c.quote, masked.entries),
            label: restoreText(c.label, masked.entries),
            note: c.note ? restoreText(c.note, masked.entries) : null,
          }),
        );
        analysis = compileAnalysis(original, candidates);
      } else analysis = compileAnalysis(original);
      const project = makeProject(title, original);
      project.analysis = analysis;
      project.brief = composeBrief(title, analysis, {}, {});
      project.events[0].detail = `${analysis.mode === "gemini" ? "Gemini candidates checked by local quote and ambiguity verifiers" : "Deterministic local analysis"}. ${analysis.rejected} unsupported candidate(s) rejected.`;
      setDraft(project);
      setSelected(
        analysis.items.find((i) => i.status === "Unclear")?.id || "source",
      );
      setDirty(true);
      setDialog(null);
      setPage("workspace");
      setStage("graph");
      setExcluded([]);
      setChanges([]);
      setFollowup("");
      setBaselineIndex(-1);
      setDispositions({});
      setSearch("");
      setFilter("All");
      notify(
        `${mode === "gemini" ? "Gemini analysis verified" : "Local analysis complete"}. Review the evidence before using the brief.`,
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const approveAnswer = (itemId: string) => {
    const answer = draft.answers[itemId]?.trim();
    if (!answer || reviewAnswer(answer).unresolved) {
      notify(
        "This answer remains unresolved. Record a concrete client decision before applying it.",
      );
      return;
    }
    const approved = { ...draft.approved, [itemId]: answer };
    const question = draft.analysis.questions.find(
      (q) => q.linkedItemId === itemId,
    );
    if (question?.relatedQuote) {
      for (const item of draft.analysis.items)
        if (
          item.status === "Unclear" &&
          item.quote?.toLowerCase() === question.relatedQuote.toLowerCase()
        )
          approved[item.id] = answer;
    }
    setDraft((d) =>
      withEvent(
        d,
        { approved },
        "answer",
        "Client answer reviewed",
        `${d.analysis.items.find((i) => i.id === itemId)?.label || itemId}: ${answer}`,
      ),
    );
    setDirty(true);
    notify("Reviewed answer applied. Regenerate the brief when ready.");
  };
  const backup = () =>
    downloadFile(
      `${slug(draft.title)}.scopelens.json`,
      JSON.stringify(draft, null, 2),
      "application/json",
    );
  const importBackup = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024)
        throw new Error("Choose a project backup smaller than 2 MB.");
      const result = DraftSchema.safeParse(JSON.parse(await file.text()));
      if (!result.success)
        throw new Error("This is not a valid ScopeLens project backup.");
      const imported = result.data;
      if (saved.some((p) => p.id === imported.id))
        imported.id = crypto.randomUUID();
      openProject(imported);
      setDirty(true);
      notify(
        "Backup imported as a working draft. Save to keep it in this browser.",
      );
    } catch (e) {
      notify((e as Error).message);
    }
  };
  const importReply = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 250_000) throw new Error("Answer file is too large.");
      const reply = ReplySchema.parse(JSON.parse(await file.text()));
      if (reply.projectId !== draft.id)
        throw new Error("These answers belong to a different project.");
      const allowed = new Set(
        draft.analysis.questions.map((q) => q.linkedItemId),
      );
      const answers = { ...draft.answers };
      for (const answer of reply.answers)
        if (allowed.has(answer.itemId)) answers[answer.itemId] = answer.answer;
      update({ answers });
      setStage("questions");
      notify(
        "Answers imported as pending. Review and apply each answer separately.",
      );
    } catch {
      notify("Could not import answers. Check the file format and project ID.");
    }
  };
  const questionText = (q: (typeof openQuestions)[number]) =>
    draft.questionEdits[q.id] || q.question;
  const questionMessage = `${friendly ? "Hi! Before we start, could you help clarify a few details?" : "Please confirm the following project decisions:"}\n\n${selectedQuestions.map((q, n) => `${n + 1}. ${questionText(q)}`).join("\n\n")}\n\n${friendly ? "It’s fine to leave anything undecided—we’ll keep it open in the brief." : "Undecided items will remain marked To be confirmed."}`;
  const shareUrl =
    typeof window !== "undefined" && selectedQuestions.length
      ? `${window.location.origin}${window.location.pathname}#clarify=${encodeQuestions({ v: 1, projectId: draft.id, title: draft.title, questions: selectedQuestions.map((q) => ({ id: q.id, itemId: q.linkedItemId || q.id, text: questionText(q) })) })}`
      : "";
  const createBaseline = () => {
    const snapshot = {
      id: crypto.randomUUID(),
      label: `Baseline v${draft.snapshots.length + 1}`,
      createdAt: new Date().toISOString(),
      items: currentItems(draft.analysis, draft.approved).map((i) => ({
        ...i,
      })),
      approved: { ...draft.approved },
      brief: draft.brief,
      reason:
        baselineReason.trim() ||
        "Reviewed scope snapshot; unresolved decisions remain open.",
    };
    setDraft((d) =>
      withEvent(
        d,
        { snapshots: [...d.snapshots, snapshot] },
        "baseline",
        `${snapshot.label} recorded`,
        snapshot.reason,
      ),
    );
    setDirty(true);
    setDialog(null);
    setBaselineCheck(false);
    setBaselineReason("");
    notify(
      "Baseline recorded in this working draft. Save the project to retain it.",
    );
  };
  const proposalChanges = changes.filter(
    (c) => dispositions[c.id] === "Propose",
  );
  const proposal = `Scope change proposal — ${draft.title}\nCompared with ${baseline?.label || "no baseline"}\n\n${proposalChanges.map((c, n) => `${n + 1}. ${c.kind}: ${c.quote}`).join("\n")}\n\nAdditional fee / revised total: ${fee || "To be confirmed"}\nTimeline impact: ${timing || "To be confirmed"}\n\nPlease confirm which changes you approve. This proposal does not update the baseline until approval is recorded and reviewed.`;
  const applyChanges = () => {
    if (
      !baseline ||
      !approvalCheck ||
      approval.trim().length < 8 ||
      !proposalChanges.length
    )
      return;
    if (
      /\b(?:not approved|do not approve|don.t approve|reject|not agreed|maybe|undecided)\b/i.test(
        approval,
      )
    ) {
      notify(
        "This approval text appears unresolved or negative. Clarify it before recording changes.",
      );
      return;
    }
    const additions: AuditItem[] = proposalChanges.map((c, n) => ({
      id: `change-${Date.now()}-${n}`,
      category:
        c.kind === "Constraint change" || c.kind === "Potential removal"
          ? "constraint"
          : "feature",
      status: "Confirmed by client reply",
      label:
        c.kind === "Potential removal" ? `Scope removal: ${c.quote}` : c.quote,
      quote: null,
      start: null,
      end: null,
      note: `Recorded approval: ${approval}. Fee: ${fee || "To be confirmed"}. Timeline: ${timing || "To be confirmed"}.`,
      confidence: "medium",
      why: "A builder reviewed a supplied approval statement; the client identity is not authenticated.",
      answer:
        c.kind === "Potential removal"
          ? `Removed from scope: ${c.quote}`
          : c.quote,
      replyQuote: approval,
    }));
    const removedIds = new Set(
      proposalChanges
        .filter((c) => c.kind === "Potential removal")
        .flatMap((c) => c.related),
    );
    const reversedExclusions = new Set(
      proposalChanges
        .filter((c) => c.kind === "Potential addition")
        .flatMap((c) => c.related)
        .filter((id) =>
          /\b(no|without|not included|excluded)\b/i.test(
            draft.analysis.items.find((i) => i.id === id)?.quote || "",
          ),
        ),
    );
    const approved = { ...draft.approved };
    for (const id of removedIds) delete approved[id];
    const changedItems = [
      ...draft.analysis.items.map((i) =>
        reversedExclusions.has(i.id)
          ? { ...i, note: "Superseded by reviewed change: " + approval }
          : removedIds.has(i.id)
            ? {
                ...i,
                status: "Unclear" as const,
                note: "Reviewed removal may affect part of this source item. Confirm the exact remaining scope; no unrelated deliverables were automatically deleted.",
              }
            : i,
      ),
      ...additions,
    ];
    const analysis = { ...draft.analysis, items: changedItems };
    const brief = composeBrief(draft.title, analysis, approved, {
      ...draft.notes,
      changeTerms: `Reviewed change proposal. Fee: ${fee || "To be confirmed"}; timeline: ${timing || "To be confirmed"}. Approval record: ${approval}`,
    });
    const snapshot = {
      id: crypto.randomUUID(),
      label: `Baseline v${draft.snapshots.length + 1}`,
      createdAt: new Date().toISOString(),
      items: currentItems(analysis, approved),
      approved,
      brief,
      reason: `Recorded approval (not authenticated): ${approval}`,
    };
    setDraft((d) =>
      withEvent(
        d,
        { analysis, approved, brief, snapshots: [...d.snapshots, snapshot] },
        "change",
        "Reviewed changes recorded",
        proposal + "\n\nRecorded approval: " + approval,
      ),
    );
    setDirty(true);
    setChanges([]);
    setDispositions({});
    setApproval("");
    setApprovalCheck(false);
    setFollowup("");
    setFee("");
    setTiming("");
    notify(
      "New baseline recorded. Partial removals remain open for exact review; save this project to retain changes.",
    );
  };
  if (questionSet) return <ClientForm set={questionSet} />;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <aside className="sidebar">
        <button
          className="brand-button"
          onClick={() => {
            setPage("workspace");
            setStage("graph");
          }}
          aria-label="ScopeLens workspace"
        >
          <Brand />
        </button>
        <button
          className="team-switch"
          onClick={() => {
            setPage("settings");
          }}
        >
          <span className="team-avatar">BC</span>
          <span>
            <b>ByteCoders</b>
            <small>Project workspace</small>
          </span>
          <ChevronDown size={13} />
        </button>
        <div className="sidebar-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          {(
            [
              {
                id: "workspace",
                label: "Project intelligence",
                icon: LayoutDashboard,
              },
              { id: "saved", label: "Saved projects", icon: Archive },
              { id: "examples", label: "Example library", icon: BookOpen },
              { id: "settings", label: "Settings", icon: Settings },
            ] as const
          ).map((link) => (
            <button
              key={link.id}
              className={`nav-link ${page === link.id ? "active" : ""}`}
              onClick={() => {
                setPage(link.id);
                setSearch("");
              }}
              aria-label={link.label}
              aria-current={page === link.id ? "page" : undefined}
            >
              <link.icon size={17} />
              <span>{link.label}</span>
              {link.id === "saved" && (
                <span className="nav-count">{saved.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-project">
          <div className="sidebar-label">CURRENT PROJECT</div>
          <button onClick={() => setPage("workspace")}>
            <span className="project-dot" />
            <span>{draft.title}</span>
            <ChevronRight size={13} />
          </button>
          <span className="sidebar-project-meta">
            {draft.snapshots.length
              ? `${draft.snapshots.length} scope version${draft.snapshots.length === 1 ? "" : "s"}`
              : "No baseline recorded yet"}
          </span>
        </div>
        <div className="sidebar-bottom">
          <Link href="/" className="nav-link">
            <ArrowUpRight size={16} />
            Back to overview
          </Link>
          <div className="sidebar-tip">
            <ShieldCheck size={18} />
            <b>Evidence before agreement.</b>
            <p>Every source claim has a quote. Every unknown stays open.</p>
          </div>
          <button className="nav-link" onClick={() => setDialog("help")}>
            <CircleHelp size={16} />
            Help & product guide
            <ArrowUpRight size={12} />
          </button>
          <a href="/source.zip" className="source-link" download>
            <GitBranch size={13} />
            Source & credits
            <ArrowDownToLine size={12} />
          </a>
          <span className="sidebar-version">SCOPELENS / BY BYTECODERS</span>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <ChevronRight size={12} />
            <b>
              {page === "workspace"
                ? draft.title
                : page === "saved"
                  ? "Saved projects"
                  : page === "examples"
                    ? "Example library"
                    : "Settings"}
            </b>
          </div>
          <div className="topbar-actions">
            <button
              className="engine-status"
              onClick={() => setPage("settings")}
            >
              <i />
              {draft.analysis.mode === "gemini"
                ? "GEMINI + VERIFICATION"
                : "LOCAL SCANNER ACTIVE"}
            </button>
            <button
              className="icon-button help-button"
              onClick={() => setDialog("help")}
              aria-label="Open help"
            >
              <CircleHelp size={18} />
            </button>
            <button
              className="avatar"
              onClick={() => setPage("settings")}
              aria-label="ByteCoders workspace settings"
            >
              BC
            </button>
          </div>
        </header>
        <main id="main-content" className="content">
          {page === "workspace" && (
            <>
              <section className="page-heading">
                <div>
                  <div className="eyebrow">
                    <span className="tiny-square" />
                    {draft.id === "demo-lumina"
                      ? "Fictional demo project"
                      : "Evidence & decision workspace"}
                  </div>
                  <h1>
                    Project intelligence<span className="heading-dot">.</span>
                  </h1>
                  <p>Every requirement. A reason behind it.</p>
                </div>
                <div className="heading-actions">
                  <button className="button secondary" onClick={save}>
                    <Save size={15} />
                    {dirty ? "Save project" : "Save locally"}
                  </button>
                  <button
                    className="button secondary"
                    onClick={() => setDialog("export")}
                  >
                    <ArrowDownToLine size={15} />
                    Export
                  </button>
                  <button
                    className="button primary"
                    onClick={() => openIntake()}
                  >
                    <Plus size={16} />
                    New project
                  </button>
                </div>
              </section>
              <div className="stats-grid">
                {(["Confirmed", "Unclear", "Missing"] as const).map(
                  (status) => (
                    <button
                      key={status}
                      className={`stat ${status.toLowerCase()}`}
                      onClick={() => {
                        setFilter(status);
                        setStage("review");
                      }}
                    >
                      <span>
                        <i />
                        {status}
                      </span>
                      <b>{counts[status]}</b>
                      <ArrowUpRight size={14} />
                    </button>
                  ),
                )}
                <button
                  className="stat questions"
                  onClick={() => setStage("questions")}
                >
                  <span>
                    <i />
                    Client questions
                  </span>
                  <b>{openQuestions.length}</b>
                  <ArrowUpRight size={14} />
                </button>
              </div>
              <div className="view-tabs" aria-label="Project views">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    className={stage === tab.id ? "active" : ""}
                    onClick={() => setStage(tab.id)}
                    aria-pressed={stage === tab.id}
                  >
                    <tab.icon size={14} />
                    {tab.label}
                    {tab.id === "questions" && openQuestions.length > 0 && (
                      <span className="tab-count">{openQuestions.length}</span>
                    )}
                  </button>
                ))}
              </div>

              {stage === "graph" && (
                <>
                  <div className="graph-layout">
                    <DecisionGraph
                      analysis={draft.analysis}
                      approved={draft.approved}
                      selected={selected}
                      onSelect={setSelected}
                      onBrief={() => setStage("brief")}
                    />
                    <Inspector
                      item={currentItem}
                      analysis={draft.analysis}
                      note={draft.notes[selected] || ""}
                      onNote={(value) =>
                        update({ notes: { ...draft.notes, [selected]: value } })
                      }
                      onQuestion={() => setStage("questions")}
                    />
                  </div>
                  <div className="next-question">
                    <div className="next-question-icon">
                      <GitBranch size={21} />
                    </div>
                    <div>
                      <span className="eyebrow">
                        The next useful conversation
                      </span>
                      <h3>
                        {openQuestions[0]
                          ? questionText(openQuestions[0])
                          : "All suggested questions have reviewed answers."}
                      </h3>
                      <p>
                        {openQuestions[0]?.why ||
                          "Review the brief for omissions, then record a baseline."}
                      </p>
                    </div>
                    <button
                      className="button secondary"
                      onClick={() =>
                        setStage(openQuestions.length ? "questions" : "brief")
                      }
                    >
                      {openQuestions.length
                        ? "Resolve questions"
                        : "Review brief"}
                      <ArrowRight size={15} />
                    </button>
                  </div>
                  <div className="workspace-foot">
                    <span>
                      <Fingerprint size={13} />
                      {draft.analysis.items.filter((i) => i.quote).length}{" "}
                      source-linked items · {draft.analysis.rejected}{" "}
                      unsupported candidates rejected
                    </span>
                    <span>Clarity is a process. You make the final call.</span>
                  </div>
                </>
              )}

              {stage === "review" && (
                <div className="ledger-layout">
                  <section className="panel source-panel">
                    <div className="panel-heading">
                      <span className="eyebrow">
                        <FileText size={14} />
                        Original request
                      </span>
                      <button
                        className="text-button"
                        onClick={() =>
                          openIntake({
                            title: draft.title,
                            text: draft.original,
                          })
                        }
                      >
                        New analysis
                        <ArrowUpRight size={12} />
                      </button>
                    </div>
                    <div className="source-author">
                      <span className="source-avatar">CL</span>
                      <div>
                        <b>Client message</b>
                        <span>Original wording · read only</span>
                      </div>
                      <span className="meta">SOURCE / 01</span>
                    </div>
                    <HighlightedSource
                      text={draft.original}
                      items={items}
                      selected={selected}
                      onSelect={setSelected}
                    />
                    <div className="source-caption">
                      <span className="legend-dot confirmed" />
                      Explicitly stated
                      <span className="legend-dot unclear" />
                      Needs clarification
                    </div>
                    <div className="notice small-notice">
                      <Info size={15} />
                      “Confirmed” means stated explicitly, not a signed
                      agreement. Builder notes are separate.
                    </div>
                  </section>
                  <section className="ledger-panel">
                    <div className="ledger-controls">
                      <div className="filter-pills">
                        {["All", "Confirmed", "Unclear", "Missing"].map((f) => (
                          <button
                            key={f}
                            className={filter === f ? "active" : ""}
                            onClick={() => setFilter(f)}
                            aria-pressed={filter === f}
                          >
                            {f}
                            <span>
                              {f === "All"
                                ? items.length
                                : counts[f as keyof typeof counts]}
                            </span>
                          </button>
                        ))}
                      </div>
                      <div className="search-box">
                        <Search size={14} />
                        <input
                          aria-label="Search requirements"
                          placeholder="Find a requirement…"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="finding-list">
                      {items
                        .filter(
                          (i) =>
                            (filter === "All" ||
                              (filter === "Confirmed"
                                ? i.status.startsWith("Confirmed")
                                : i.status === filter)) &&
                            `${i.label} ${i.quote} ${i.answer}`
                              .toLowerCase()
                              .includes(search.toLowerCase()),
                        )
                        .map((item, n) => (
                          <article
                            className={`finding ${selected === item.id ? "finding-selected" : ""}`}
                            key={item.id}
                          >
                            <button
                              className="finding-select"
                              onClick={() =>
                                setSelected(selected === item.id ? "" : item.id)
                              }
                              aria-expanded={selected === item.id}
                            >
                              <span className="finding-number">
                                {String(n + 1).padStart(2, "0")}
                              </span>
                              <span>
                                <span className="finding-title">
                                  {shortLabel(item)}
                                </span>
                                <span className="finding-subtitle">
                                  {item.category} ·{" "}
                                  {item.answer
                                    ? "reviewed client answer"
                                    : item.quote
                                      ? "source linked"
                                      : "open decision"}
                                </span>
                              </span>
                              <Badge status={item.status} />
                              <ChevronDown size={15} />
                            </button>
                            {selected === item.id && (
                              <div className="finding-detail">
                                {item.quote && (
                                  <blockquote>“{item.quote}”</blockquote>
                                )}
                                {item.answer && (
                                  <div className="notice">
                                    <Check size={15} />
                                    Recorded answer: {item.answer}
                                  </div>
                                )}
                                <p>{item.note || item.why}</p>
                                {item.start != null && (
                                  <span className="meta">
                                    EXACT SOURCE SPAN · {item.start}–{item.end}
                                  </span>
                                )}
                                {item.status === "Unclear" &&
                                  interpretationCheck(item) && (
                                    <div className="reading-grid">
                                      <div>
                                        <span className="eyebrow">
                                          Strict reading
                                        </span>
                                        <p>
                                          {interpretationCheck(item)!.strict}
                                        </p>
                                      </div>
                                      <div>
                                        <span className="eyebrow">
                                          Broader possibility
                                        </span>
                                        <p>
                                          {interpretationCheck(item)!.broad}
                                        </p>
                                      </div>
                                    </div>
                                  )}
                                <label htmlFor={`note-${item.id}`}>
                                  Builder note · not a client commitment
                                </label>
                                <textarea
                                  id={`note-${item.id}`}
                                  value={draft.notes[item.id] || ""}
                                  onChange={(e) =>
                                    update({
                                      notes: {
                                        ...draft.notes,
                                        [item.id]: e.target.value,
                                      },
                                    })
                                  }
                                  rows={2}
                                  placeholder="Keep internal context separate…"
                                  maxLength={2000}
                                />
                                {!item.status.startsWith("Confirmed") && (
                                  <button
                                    className="text-button"
                                    onClick={() => setStage("questions")}
                                  >
                                    Review client questions
                                    <ArrowUpRight size={13} />
                                  </button>
                                )}
                              </div>
                            )}
                          </article>
                        ))}
                      {!items.some(
                        (i) =>
                          (filter === "All" ||
                            (filter === "Confirmed"
                              ? i.status.startsWith("Confirmed")
                              : i.status === filter)) &&
                          `${i.label} ${i.quote} ${i.answer}`
                            .toLowerCase()
                            .includes(search.toLowerCase()),
                      ) && (
                        <div className="empty-state">
                          <Search size={28} />
                          <h3>No matching requirements</h3>
                          <p>Try another search or filter.</p>
                        </div>
                      )}
                    </div>
                  </section>
                </div>
              )}

              {stage === "questions" && (
                <div className="questions-layout">
                  <section>
                    <div className="section-heading">
                      <div>
                        <span className="eyebrow">
                          Clarify before committing
                        </span>
                        <h2>Ask less. Resolve more.</h2>
                        <p className="muted">
                          Prioritized by decision importance and suggested
                          planning dependencies.
                        </p>
                      </div>
                      <button
                        className="button secondary small"
                        onClick={() => setAllQuestions(!allQuestions)}
                      >
                        {allQuestions
                          ? "Show top 7"
                          : `All ${openQuestions.length} questions`}
                      </button>
                    </div>
                    <div className="question-list">
                      {openQuestions
                        .slice(0, allQuestions ? 30 : 7)
                        .map((q, n) => {
                          const itemId = q.linkedItemId || q.id;
                          return (
                            <article className="question-card" key={q.id}>
                              <div className="question-top">
                                <label className="question-select">
                                  <input
                                    type="checkbox"
                                    checked={!excluded.includes(q.id)}
                                    onChange={() =>
                                      setExcluded(
                                        excluded.includes(q.id)
                                          ? excluded.filter((id) => id !== q.id)
                                          : [...excluded, q.id],
                                      )
                                    }
                                  />
                                  <span className="meta">
                                    QUESTION {String(n + 1).padStart(2, "0")}
                                  </span>
                                </label>
                                <span className={`priority ${q.priority}`}>
                                  {q.priority === "high"
                                    ? "Must clarify"
                                    : "Good to clarify"}
                                </span>
                              </div>
                              <label
                                className="sr-only"
                                htmlFor={`question-${q.id}`}
                              >
                                Edit question {n + 1}
                              </label>
                              <textarea
                                className="question-editor"
                                id={`question-${q.id}`}
                                rows={2}
                                value={questionText(q)}
                                maxLength={1200}
                                onChange={(e) =>
                                  update({
                                    questionEdits: {
                                      ...draft.questionEdits,
                                      [q.id]: e.target.value,
                                    },
                                  })
                                }
                              />
                              <p className="question-why">{q.why}</p>
                              {questionImpact(draft.analysis, itemId) > 0 && (
                                <span className="impact-tag">
                                  <GitBranch size={12} />
                                  Informs{" "}
                                  {questionImpact(draft.analysis, itemId)}{" "}
                                  source items
                                </span>
                              )}
                              <details
                                className="answer-details"
                                open={!!draft.answers[itemId]}
                              >
                                <summary>
                                  <MessageSquare size={14} />
                                  Record a client answer
                                  <Plus size={14} />
                                </summary>
                                <label htmlFor={`answer-${q.id}`}>
                                  Paste the client’s actual answer
                                </label>
                                <textarea
                                  id={`answer-${q.id}`}
                                  rows={3}
                                  value={draft.answers[itemId] || ""}
                                  onChange={(e) =>
                                    update({
                                      answers: {
                                        ...draft.answers,
                                        [itemId]: e.target.value,
                                      },
                                    })
                                  }
                                  maxLength={5000}
                                  placeholder="Their exact words. Leave undecided answers open."
                                />
                                <small>
                                  Review the answer against the question.
                                  Applying it records your review; it does not
                                  authenticate the client.
                                </small>
                                <AnswerReview
                                  answer={draft.answers[itemId] || ""}
                                  item={draft.analysis.items.find(
                                    (i) => i.id === itemId,
                                  )}
                                  previousAnswer={draft.approved[itemId]}
                                  onApply={() => approveAnswer(itemId)}
                                />
                              </details>
                            </article>
                          );
                        })}
                      {!openQuestions.length && (
                        <div className="empty-state">
                          <CheckCheck size={34} />
                          <h3>Suggested questions resolved.</h3>
                          <p>
                            Review the brief for any omissions before recording
                            a baseline.
                          </p>
                          <button
                            className="button primary"
                            onClick={() => setStage("brief")}
                          >
                            Review project brief
                            <ArrowRight size={15} />
                          </button>
                        </div>
                      )}
                    </div>
                    {Object.keys(draft.approved).length > 0 && (
                      <details className="panel approved-answers">
                        <summary>
                          <CheckCheck size={16} />
                          {Object.keys(draft.approved).length} reviewed
                          answer(s)
                        </summary>
                        {Object.entries(draft.approved).map(([id, answer]) => (
                          <div className="approved-answer" key={id}>
                            <b>
                              {draft.analysis.items.find((i) => i.id === id)
                                ?.label || id}
                            </b>
                            <p>{answer}</p>
                            {draft.answers[id]?.trim() &&
                              draft.answers[id].trim() !== answer.trim() && (
                                <div className="notice">
                                  <div>
                                    <span className="eyebrow">
                                      New pending reply · review before
                                      replacing
                                    </span>
                                    <AnswerReview
                                      answer={draft.answers[id]}
                                      previousAnswer={answer}
                                      onApply={() => approveAnswer(id)}
                                    />
                                  </div>
                                </div>
                              )}
                            <button
                              className="text-button"
                              onClick={() => {
                                const approved = { ...draft.approved };
                                delete approved[id];
                                setDraft((d) =>
                                  withEvent(
                                    d,
                                    { approved },
                                    "answer",
                                    "Answer reopened",
                                    id,
                                  ),
                                );
                                setDirty(true);
                              }}
                            >
                              Reopen decision
                              <RotateCcw size={12} />
                            </button>
                          </div>
                        ))}
                      </details>
                    )}
                  </section>
                  <aside className="panel question-send">
                    <span className="eyebrow">
                      <MessageSquare size={14} />
                      Client-ready message
                    </span>
                    <h3>A clearer conversation.</h3>
                    <div className="segmented">
                      <button
                        className={friendly ? "active" : ""}
                        onClick={() => setFriendly(true)}
                      >
                        Friendly
                      </button>
                      <button
                        className={!friendly ? "active" : ""}
                        onClick={() => setFriendly(false)}
                      >
                        Formal
                      </button>
                    </div>
                    <pre>{questionMessage}</pre>
                    <button
                      className="button primary full"
                      disabled={!selectedQuestions.length}
                      onClick={() => copy(questionMessage)}
                    >
                      <Copy size={14} />
                      Copy {selectedQuestions.length} question(s)
                    </button>
                    <button
                      className="button secondary full"
                      disabled={!selectedQuestions.length}
                      onClick={() => setDialog("share")}
                    >
                      <Link2 size={14} />
                      Create client question link
                    </button>
                    <button
                      className="text-button"
                      onClick={() => replyInput.current?.click()}
                    >
                      <Upload size={13} />
                      Import client answers
                    </button>
                    <p className="fine-print">
                      Only you send the questions. Links include selected
                      questions and the project title; replies return as a file
                      for your review.
                    </p>
                  </aside>
                </div>
              )}

              {stage === "brief" && (
                <div className="brief-layout">
                  <section className="panel brief-editor-panel">
                    <div className="panel-heading">
                      <div>
                        <span className="eyebrow">Reviewable draft</span>
                        <h2>The project, in clear terms.</h2>
                      </div>
                      <button
                        className="button secondary small"
                        onClick={() => {
                          if (
                            draft.brief !== generatedBrief &&
                            !window.confirm(
                              "Replace the current brief with a new version generated from reviewed decisions? Download a copy first to preserve edits.",
                            )
                          )
                            return;
                          update({ brief: generatedBrief });
                          notify(
                            "Brief regenerated from the current reviewed decisions.",
                          );
                        }}
                      >
                        <RotateCcw size={13} />
                        Regenerate
                      </button>
                    </div>
                    <div className="brief-note">
                      <Info size={14} />
                      Editable text is your draft, not new client evidence.
                      Regenerate after applying answers to include them.
                    </div>
                    <label className="sr-only" htmlFor="brief-editor">
                      Project brief editor
                    </label>
                    <textarea
                      id="brief-editor"
                      className="brief-editor"
                      value={draft.brief}
                      onChange={(e) => update({ brief: e.target.value })}
                      maxLength={100000}
                      spellCheck
                    />
                    <div className="editor-footer">
                      <span className="meta">
                        {draft.brief.split(/\s+/).filter(Boolean).length} WORDS
                        · MARKDOWN
                      </span>
                      <button
                        className="text-button"
                        onClick={() => copy(draft.brief)}
                      >
                        <Copy size={13} />
                        Copy brief
                      </button>
                    </div>
                  </section>
                  <aside className="brief-side">
                    <div className="panel checklist-panel">
                      <span className="eyebrow">
                        <CheckCheck size={14} />
                        Deliverables checklist
                      </span>
                      <h3>What we can point to.</h3>
                      {deliverables(draft.analysis, draft.approved).map((i) => (
                        <label key={i.id} className="checklist-item">
                          <input
                            type="checkbox"
                            checked={draft.checked.includes(i.id)}
                            onChange={() =>
                              update({
                                checked: draft.checked.includes(i.id)
                                  ? draft.checked.filter((id) => id !== i.id)
                                  : [...draft.checked, i.id],
                              })
                            }
                          />
                          <span>{i.answer || i.quote || i.label}</span>
                        </label>
                      ))}
                      {!deliverables(draft.analysis, draft.approved).length && (
                        <p className="muted">
                          Deliverables are to be confirmed.
                        </p>
                      )}
                      <span className="fine-print">
                        Completion ticks are builder tracking, not client
                        acceptance.
                      </span>
                    </div>
                    <div className="baseline-card">
                      <ShieldCheck size={23} />
                      <h3>Make scope a reference point.</h3>
                      <p>
                        Record a dated snapshot before reviewing future changes.
                        Open decisions stay visible.
                      </p>
                      {baseline && (
                        <span className="baseline-label">
                          <Check size={13} />
                          {baseline.label} recorded
                        </span>
                      )}
                      <button
                        className="button primary full"
                        onClick={() => {
                          setBaselineCheck(false);
                          setDialog("baseline");
                        }}
                        disabled={draft.snapshots.length >= 50}
                      >
                        {baseline
                          ? "Record new baseline"
                          : "Record scope baseline"}
                        <ArrowRight size={15} />
                      </button>
                      <small>
                        Local record. No authenticated client signature.
                      </small>
                    </div>
                    <button
                      className="button secondary full"
                      onClick={() => setDialog("export")}
                    >
                      <Download size={15} />
                      Export & handoff
                    </button>
                  </aside>
                </div>
              )}

              {stage === "scope" &&
                (!baseline ? (
                  <div className="empty-state scope-empty">
                    <ShieldCheck size={44} />
                    <span className="eyebrow">
                      A reference before a comparison
                    </span>
                    <h2>First, define the starting point.</h2>
                    <p>
                      Review the brief and record a scope baseline. Then compare
                      follow-up requests against that exact snapshot.
                    </p>
                    <button
                      className="button primary"
                      onClick={() => setStage("brief")}
                    >
                      Review brief & record baseline
                      <ArrowRight size={16} />
                    </button>
                  </div>
                ) : (
                  <div className="scope-layout">
                    <section className="panel scope-input">
                      <div className="panel-heading">
                        <div>
                          <span className="eyebrow">Change intelligence</span>
                          <h2>Small request. Bigger scope?</h2>
                        </div>
                        <span className="baseline-label">
                          <ShieldCheck size={13} />
                          {baseline.label}
                        </span>
                      </div>
                      <p className="muted">
                        Compare a follow-up against the latest recorded
                        baseline. Results are suggestions for human review.
                      </p>
                      <label htmlFor="followup">New client message</label>
                      <textarea
                        id="followup"
                        rows={5}
                        value={followup}
                        onChange={(e) => {
                          setFollowup(e.target.value);
                          if (changes.length) {
                            setChanges([]);
                            setDispositions({});
                          }
                        }}
                        maxLength={5000}
                        placeholder="Could we also add…"
                      />
                      <div className="button-row">
                        <button
                          className="button primary"
                          disabled={followup.trim().length < 3}
                          onClick={() => {
                            setChanges(compareScope(baseline, followup));
                            setDispositions({});
                            setApproval("");
                            setApprovalCheck(false);
                          }}
                        >
                          <ShieldCheck size={15} />
                          Compare with baseline
                        </button>
                        <button
                          className="text-button"
                          onClick={() => {
                            setFollowup(
                              "Could we also add a rewards programme and delivery tracking? Please add online payments too. Make it feel smoother before launch.",
                            );
                            setChanges([]);
                          }}
                        >
                          Use sample follow-up
                          <ArrowUpRight size={12} />
                        </button>
                      </div>
                      {changes.length > 0 && (
                        <div className="change-list">
                          {changes.map((c) => (
                            <article className="change-card" key={c.id}>
                              <div>
                                <span
                                  className={`change-kind ${c.kind === "Potential addition" ? "addition" : ""}`}
                                >
                                  {c.kind}
                                </span>
                                <select
                                  aria-label={`Review change: ${c.quote}`}
                                  value={dispositions[c.id] || "Review needed"}
                                  onChange={(e) =>
                                    setDispositions({
                                      ...dispositions,
                                      [c.id]: e.target.value,
                                    })
                                  }
                                >
                                  <option>Review needed</option>
                                  <option>Propose</option>
                                  <option>Reject</option>
                                  <option>Ask client</option>
                                </select>
                              </div>
                              <blockquote>“{c.quote}”</blockquote>
                              <p>{c.reason}</p>
                              <span className="meta">
                                {c.related.length} POSSIBLE BASELINE
                                CONNECTION(S)
                              </span>
                              {c.related.length > 0 && (
                                <details>
                                  <summary>
                                    View related baseline wording
                                  </summary>
                                  {baseline.items
                                    .filter((i) => c.related.includes(i.id))
                                    .map((i) => (
                                      <p key={i.id}>
                                        “{i.answer || i.quote || i.label}”
                                      </p>
                                    ))}
                                </details>
                              )}
                            </article>
                          ))}
                        </div>
                      )}
                    </section>
                    <aside className="panel change-proposal">
                      <span className="eyebrow">
                        <FileText size={14} />
                        Human-reviewed proposal
                      </span>
                      <h3>Agree before adding.</h3>
                      <p className="muted">
                        Choose “Propose” on specific changes. Fees and dates
                        come from you.
                      </p>
                      <label htmlFor="change-fee">Fee or revised total</label>
                      <input
                        id="change-fee"
                        value={fee}
                        onChange={(e) => setFee(e.target.value)}
                        placeholder="To be confirmed"
                        maxLength={300}
                      />
                      <label htmlFor="change-time">Timeline impact</label>
                      <input
                        id="change-time"
                        value={timing}
                        onChange={(e) => setTiming(e.target.value)}
                        placeholder="To be confirmed"
                        maxLength={300}
                      />
                      <pre>{proposal}</pre>
                      <button
                        className="button secondary full"
                        disabled={!proposalChanges.length}
                        onClick={() => copy(proposal)}
                      >
                        <Copy size={14} />
                        Copy change proposal
                      </button>
                      <div className="approval-record">
                        <label htmlFor="approval-text">
                          Client’s explicit approval
                        </label>
                        <textarea
                          id="approval-text"
                          value={approval}
                          onChange={(e) => setApproval(e.target.value)}
                          rows={3}
                          placeholder="Paste the approval you actually received…"
                          maxLength={3000}
                        />
                        <label className="checkbox-label">
                          <input
                            type="checkbox"
                            checked={approvalCheck}
                            onChange={(e) => setApprovalCheck(e.target.checked)}
                          />
                          I reviewed this approval against the selected changes.
                        </label>
                        <button
                          className="button primary full"
                          disabled={
                            !proposalChanges.length ||
                            approval.trim().length < 8 ||
                            !approvalCheck ||
                            draft.snapshots.length >= 50
                          }
                          onClick={applyChanges}
                        >
                          Record reviewed changes
                          <Check size={14} />
                        </button>
                        <small>
                          Records your review, not an authenticated client
                          signature. No automatic fee or schedule estimates.
                        </small>
                      </div>
                    </aside>
                  </div>
                ))}

              {stage === "replay" && (
                <div className="replay-layout">
                  <section>
                    <div className="section-heading">
                      <div>
                        <span className="eyebrow">Decision history</span>
                        <h2>How the scope got here.</h2>
                        <p className="muted">
                          A local record of analysis, reviewed answers,
                          baselines and changes.
                        </p>
                      </div>
                      <span className="meta">{draft.events.length} EVENTS</span>
                    </div>
                    <div className="timeline">
                      {draft.events.map((e, n) => (
                        <article className="timeline-event" key={e.id}>
                          <div className={`timeline-dot ${e.kind}`}>
                            <span>{String(n + 1).padStart(2, "0")}</span>
                          </div>
                          <div className="timeline-content">
                            <span className="meta">
                              {e.kind.toUpperCase()} · {dateLabel(e.createdAt)}
                            </span>
                            <h3>{e.title}</h3>
                            <p>{e.detail}</p>
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                  <aside className="panel snapshot-panel">
                    <span className="eyebrow">
                      <History size={14} />
                      Scope snapshots
                    </span>
                    <h3>Keep the starting points.</h3>
                    {draft.snapshots.length ? (
                      draft.snapshots.map((s, n) => (
                        <button
                          className={`snapshot-button ${baselineIndex === n ? "active" : ""}`}
                          key={s.id}
                          onClick={() =>
                            setBaselineIndex(baselineIndex === n ? -1 : n)
                          }
                        >
                          <ShieldCheck size={17} />
                          <span>
                            <b>{s.label}</b>
                            <small>{dateLabel(s.createdAt)}</small>
                          </span>
                          <ChevronRight size={14} />
                        </button>
                      ))
                    ) : (
                      <p className="muted">
                        No baseline yet. Record one from Project brief.
                      </p>
                    )}
                    {activeSnapshot && (
                      <div className="snapshot-preview">
                        <p>{activeSnapshot.reason}</p>
                        <pre>{activeSnapshot.brief}</pre>
                        <button
                          className="text-button"
                          onClick={() =>
                            downloadFile(
                              `${slug(draft.title)}-${activeSnapshot.label}.md`,
                              activeSnapshot.brief,
                            )
                          }
                        >
                          Download snapshot
                          <Download size={12} />
                        </button>
                        {baselineIndex > 0 && (
                          <div className="snapshot-diff">
                            <span className="eyebrow">
                              Compared with previous
                            </span>
                            <p>
                              {activeSnapshot.items.length -
                                draft.snapshots[baselineIndex - 1].items
                                  .length}{" "}
                              net review item(s) changed.
                            </p>
                            <p>
                              {Object.keys(activeSnapshot.approved).length -
                                Object.keys(
                                  draft.snapshots[baselineIndex - 1].approved,
                                ).length}{" "}
                              net reviewed answer(s) changed.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                    <p className="fine-print">
                      Browser data and backups can be edited. This is a review
                      history, not a tamper-proof audit or legal record.
                    </p>
                  </aside>
                </div>
              )}
            </>
          )}

          {page === "saved" && (
            <>
              <section className="page-heading">
                <div>
                  <span className="eyebrow">Your browser workspace</span>
                  <h1>
                    Saved projects<span className="heading-dot">.</span>
                  </h1>
                  <p>Pick up where the last conversation left off.</p>
                </div>
                <div className="button-row">
                  <button
                    className="button secondary"
                    onClick={() => backupInput.current?.click()}
                  >
                    <Upload size={15} />
                    Import backup
                  </button>
                  <button
                    className="button primary"
                    onClick={() => openIntake()}
                  >
                    <Plus size={15} />
                    New project
                  </button>
                </div>
              </section>
              <div className="notice">
                <ShieldCheck size={17} />
                Projects are saved only in this browser. Export a JSON backup
                before switching devices or clearing browser data.
              </div>
              <div className="search-box project-search">
                <Search size={16} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search saved projects…"
                  aria-label="Search saved projects"
                />
              </div>
              <div className="project-grid">
                {saved
                  .filter((p) =>
                    p.title.toLowerCase().includes(search.toLowerCase()),
                  )
                  .map((p) => (
                    <article className="project-card" key={p.id}>
                      <div className="project-card-top">
                        <span className="project-folder">
                          <FolderOpen size={24} />
                        </span>
                        <span className="meta">
                          {p.analysis.mode.toUpperCase()}
                        </span>
                      </div>
                      <h3>{p.title}</h3>
                      <p>{p.original.slice(0, 120)}…</p>
                      <div className="project-card-stats">
                        <span>{p.analysis.items.length} review items</span>
                        <span>{p.snapshots.length} baselines</span>
                      </div>
                      <div className="project-card-footer">
                        <span className="meta">{dateLabel(p.updatedAt)}</span>
                        <button
                          className="text-button"
                          onClick={() => openProject(p)}
                        >
                          Open project
                          <ArrowUpRight size={14} />
                        </button>
                      </div>
                      {pendingDelete === p.id ? (
                        <div className="delete-confirm">
                          <span>Delete from this browser?</span>
                          <button
                            className="text-button error-text"
                            onClick={() => {
                              try {
                                const next = saved.filter((v) => v.id !== p.id);
                                writeProjects(next);
                                setSaved(next);
                                setPendingDelete("");
                                notify(
                                  "Saved project deleted from this browser.",
                                );
                              } catch {
                                notify("Could not update browser storage.");
                              }
                            }}
                          >
                            Delete
                          </button>
                          <button
                            className="text-button"
                            onClick={() => setPendingDelete("")}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          className="project-delete icon-button"
                          aria-label={`Delete ${p.title}`}
                          onClick={() => setPendingDelete(p.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </article>
                  ))}
              </div>
              {!saved.filter((p) =>
                p.title.toLowerCase().includes(search.toLowerCase()),
              ).length && (
                <div className="empty-state">
                  <Archive size={38} />
                  <h2>
                    {saved.length
                      ? "No matching projects."
                      : "A place for your next clear brief."}
                  </h2>
                  <p>
                    {saved.length
                      ? "Try another project name."
                      : "Save the current project or create a new one. Nothing is saved automatically."}
                  </p>
                  <button
                    className="button primary"
                    onClick={() => {
                      setPage("workspace");
                      save();
                    }}
                  >
                    <Save size={15} />
                    Save current project
                  </button>
                </div>
              )}
            </>
          )}

          {page === "examples" && (
            <>
              <section className="page-heading">
                <div>
                  <span className="eyebrow">
                    Fictional scenarios, real analysis
                  </span>
                  <h1>
                    Start with a conversation
                    <span className="heading-dot">.</span>
                  </h1>
                  <p>
                    Explore different project types and the decisions hiding
                    inside them.
                  </p>
                </div>
              </section>
              <div className="example-grid">
                {samples.map((s, n) => (
                  <article className="example-card" key={s.title}>
                    <div className="example-art">
                      <span className="example-index">0{n + 1}</span>
                      <div className={`example-shape shape-${n}`}>
                        <GitBranch size={58} strokeWidth={1} />
                      </div>
                      <span className="eyebrow">{s.category}</span>
                    </div>
                    <div className="example-copy">
                      <h2>{s.title}</h2>
                      <p>{s.text.slice(0, 155)}…</p>
                      <button
                        className="text-button"
                        onClick={() =>
                          openIntake({ title: s.title, text: s.text })
                        }
                      >
                        Analyze this request
                        <ArrowUpRight size={15} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              <div className="notice">
                <Info size={17} />
                These are synthetic examples for exploring the workflow. They
                are not real clients, user research or evidence of product
                impact.
              </div>
            </>
          )}

          {page === "settings" && (
            <>
              <section className="page-heading">
                <div>
                  <span className="eyebrow">
                    Your workspace, your boundaries
                  </span>
                  <h1>
                    A little configuration<span className="heading-dot">.</span>
                  </h1>
                  <p>
                    Choose how your request is analyzed and where your data
                    goes.
                  </p>
                </div>
              </section>
              <div className="settings-grid">
                <section className="panel settings-card">
                  <span className="eyebrow">
                    <Sparkles size={14} />
                    Analysis engine
                  </span>
                  <h2>Gemini, with guardrails.</h2>
                  <p className="muted">
                    The local scanner always works without a key. Gemini adds
                    semantic extraction; code checks quotes and ambiguity before
                    the results reach your brief.
                  </p>
                  <div className="config-status">
                    <span
                      className={`status-circle ${configured || sessionKey ? "on" : ""}`}
                    />
                    <span>
                      {configured
                        ? "Server key configured"
                        : sessionKey
                          ? "Session key supplied · not validated"
                          : "No Gemini key configured"}
                    </span>
                    <span className="meta">{model}</span>
                  </div>
                  <label htmlFor="gemini-key">
                    Session API key <span className="muted">· optional</span>
                  </label>
                  <input
                    id="gemini-key"
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={sessionKey}
                    onChange={(e) => setSessionKey(e.target.value)}
                    placeholder="Paste your Gemini API key"
                    maxLength={256}
                  />
                  <p className="fine-print">
                    Kept in memory for this tab only and sent to this app’s
                    server for Gemini requests. Never saved in project backups
                    or browser storage. For hosting, set GEMINI_API_KEY in the
                    server environment.
                  </p>
                  <div className="button-row">
                    <button
                      className="button secondary small"
                      onClick={() => {
                        setSessionKey("");
                        notify("Session key cleared from app memory.");
                      }}
                    >
                      Clear session key
                    </button>
                    <button
                      className="text-button"
                      onClick={async () => {
                        try {
                          const r = await (await fetch("/api/analyze")).json();
                          setConfigured(r.configured);
                          setModel(r.model);
                          notify(
                            r.configured
                              ? "Server key is configured. Run an analysis to verify provider access."
                              : "No server key configured. You can use a session key or the local scanner.",
                          );
                        } catch {
                          notify("Could not reach the local API.");
                        }
                      }}
                    >
                      Refresh configuration
                      <RotateCcw size={12} />
                    </button>
                  </div>
                  <label htmlFor="default-engine">
                    Default engine for new requests
                  </label>
                  <select
                    id="default-engine"
                    value={defaultMode}
                    onChange={(e) =>
                      setDefaultMode(e.target.value as "local" | "gemini")
                    }
                  >
                    <option value="local">Local deterministic scanner</option>
                    <option value="gemini">
                      Gemini + deterministic verification
                    </option>
                  </select>
                </section>
                <section className="panel settings-card">
                  <span className="eyebrow">
                    <ShieldCheck size={14} />
                    Privacy & storage
                  </span>
                  <h2>Clear data boundaries.</h2>
                  <ul className="privacy-list">
                    <li>
                      <b>Local analysis</b>
                      <p>Request text is processed in this browser.</p>
                    </li>
                    <li>
                      <b>Gemini analysis</b>
                      <p>
                        Common emails, URLs and phone numbers are masked in the
                        browser. Masking is incomplete: remove other sensitive
                        details yourself.
                      </p>
                    </li>
                    <li>
                      <b>Document & image import</b>
                      <p>
                        PDF and text extraction happen locally. Screenshot
                        transcription sends the entire image to Gemini after
                        your explicit action.
                      </p>
                    </li>
                    <li>
                      <b>Saved work</b>
                      <p>
                        Projects stay in browser localStorage when you choose
                        Save. Backups and question links are readable,
                        unencrypted data.
                      </p>
                    </li>
                    <li>
                      <b>Human review</b>
                      <p>
                        Source quotes can be genuine while their interpretation
                        is wrong. Review outputs. Recorded client approval is
                        not an authenticated signature.
                      </p>
                    </li>
                  </ul>
                  <button className="button secondary" onClick={backup}>
                    <Download size={14} />
                    Download current project backup
                  </button>
                </section>
                <section className="panel settings-card about-card">
                  <span className="eyebrow">
                    <GitBranch size={14} />
                    About ScopeLens
                  </span>
                  <h2>Built by ByteCoders.</h2>
                  <p>
                    ScopeLens combines source-linked review, dependency
                    guidance, client clarification, editable briefs and
                    versioned change review. Selected code and design ideas come
                    from the nine repositories supplied for this project.
                  </p>
                  <p>
                    Adapted John-Varghese-EH modules are AGPL-3.0; the app is
                    distributed under AGPL-3.0 with source and notices. Other
                    preserved notices appear in the source bundle. AI assistance
                    and reused material are disclosed.
                  </p>
                  <a className="button secondary" href="/source.zip" download>
                    <Download size={14} />
                    Download source & credits
                  </a>
                </section>
              </div>
            </>
          )}

          <footer className="app-footer">
            <Brand small />
            <span>Clarity before commitment.</span>
            <span>
              BY BYTECODERS · {dirty ? "UNSAVED CHANGES" : "SAVE IS EXPLICIT"}
            </span>
          </footer>
        </main>
      </div>

      <input
        type="file"
        accept=".json"
        ref={backupInput}
        className="sr-only"
        onChange={(e) => {
          void importBackup(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        type="file"
        accept=".json"
        ref={replyInput}
        className="sr-only"
        onChange={(e) => {
          void importReply(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {dialog === "intake" && (
        <Modal
          title="A clearer project starts here."
          onClose={() => {
            if (!busy) setDialog(null);
          }}
          wide
        >
          <Intake
            initialTitle={intakeInitial.title}
            initialText={intakeInitial.text}
            initialMode={defaultMode}
            onAnalyze={analyze}
            apiKey={sessionKey}
            busy={busy}
            error={error}
          />
        </Modal>
      )}
      {dialog === "export" && (
        <Modal
          title="Ready for the next conversation."
          onClose={() => setDialog(null)}
        >
          <p className="muted">
            Export the current editable draft. Unknowns, builder notes and
            source evidence stay labeled.
          </p>
          <div className="export-options">
            <button
              onClick={() => {
                downloadFile(
                  `${slug(draft.title)}.md`,
                  draft.brief,
                  "text/markdown",
                );
                notify("Markdown brief downloaded.");
              }}
            >
              <FileText size={23} />
              <span>
                <b>Markdown brief</b>
                <small>Editable, readable and ready for handoff.</small>
              </span>
              <Download size={16} />
            </button>
            <button onClick={() => copy(draft.brief)}>
              <Copy size={23} />
              <span>
                <b>Copy full brief</b>
                <small>Paste into email, a document or your notes.</small>
              </span>
              <ChevronRight size={16} />
            </button>
            <button
              onClick={() => {
                setDialog(null);
                setTimeout(() => window.print(), 150);
              }}
            >
              <ArrowDownToLine size={23} />
              <span>
                <b>Print / save as PDF</b>
                <small>Opens the browser’s print dialog.</small>
              </span>
              <ChevronRight size={16} />
            </button>
            <button onClick={backup}>
              <Archive size={23} />
              <span>
                <b>Portable project backup</b>
                <small>JSON with evidence, answers and snapshots.</small>
              </span>
              <Download size={16} />
            </button>
          </div>
          <p className="fine-print">
            JSON backups include the original text and internal notes. Check the
            recipient before sharing.
          </p>
        </Modal>
      )}
      {dialog === "share" && (
        <Modal
          title="Questions, without the noise."
          onClose={() => setDialog(null)}
        >
          <p className="muted">
            This link opens a client form with only your selected questions and
            project title.
          </p>
          <div className="notice">
            <ShieldCheck size={18} />
            <div>
              Original messages, evidence quotes, internal notes and your API
              key are not included. Anyone holding the link can read its
              questions.
            </div>
          </div>
          <label htmlFor="question-link">Client question link</label>
          <textarea
            id="question-link"
            value={shareUrl}
            readOnly
            rows={3}
            onFocus={(e) => e.target.select()}
          />
          <button
            className="button primary full"
            onClick={() => copy(shareUrl)}
          >
            <Link2 size={15} />
            Copy client link
          </button>
          <a
            className="button secondary full"
            href={shareUrl}
            target="_blank"
            rel="noreferrer"
          >
            Preview client form
            <ArrowUpRight size={15} />
          </a>
          <p className="fine-print">
            The client downloads an answer file and sends it back to you. Import
            it under Client questions, then review each answer. A localhost link
            only works on your machine; use your hosted app’s address to share
            externally.
          </p>
        </Modal>
      )}
      {dialog === "baseline" && (
        <Modal
          title="A reference point for the work."
          onClose={() => setDialog(null)}
        >
          <p className="muted">
            Save the current reviewed items and editable brief as a dated scope
            snapshot. This does not resolve open decisions or verify client
            agreement.
          </p>
          <div className="baseline-summary">
            <span>
              <b>{counts.Confirmed}</b> stated / reviewed
            </span>
            <span>
              <b>{counts.Unclear + counts.Missing}</b> still open
            </span>
            <span>
              <b>v{draft.snapshots.length + 1}</b> next baseline
            </span>
          </div>
          <label htmlFor="baseline-reason">
            Review note or agreement context
          </label>
          <textarea
            id="baseline-reason"
            value={baselineReason}
            onChange={(e) => setBaselineReason(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="What was reviewed? Which decisions remain open?"
          />
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={baselineCheck}
              onChange={(e) => setBaselineCheck(e.target.checked)}
            />
            I reviewed the current brief and understand unresolved decisions
            remain open.
          </label>
          <button
            className="button primary full"
            disabled={!baselineCheck}
            onClick={createBaseline}
          >
            <ShieldCheck size={15} />
            Record baseline v{draft.snapshots.length + 1}
          </button>
        </Modal>
      )}
      {dialog === "help" && (
        <Modal
          title="From loose request to clear scope."
          onClose={() => setDialog(null)}
          wide
        >
          <div className="help-flow">
            {[
              {
                n: "01",
                t: "Capture",
                p: "Paste the real request, import text or a PDF, or transcribe a screenshot. Review imported wording.",
              },
              {
                n: "02",
                t: "Inspect",
                p: "Use the graph and ledger to trace exact quotes. Solid edges are evidence; dashed edges are planning guidance.",
              },
              {
                n: "03",
                t: "Clarify",
                p: "Edit prioritized questions, send selected questions, and review actual client answers before applying them.",
              },
              {
                n: "04",
                t: "Baseline",
                p: "Edit the brief, mark unresolved fields, and record a reviewed snapshot before comparing changes.",
              },
              {
                n: "05",
                t: "Protect",
                p: "Compare new requests, review proposed changes, supply fee and timeline impacts, and record an actual approval statement.",
              },
            ].map((s) => (
              <div key={s.n}>
                <span>{s.n}</span>
                <div>
                  <h3>{s.t}</h3>
                  <p>{s.p}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="notice">
            <Info size={17} />
            <div>
              ScopeLens supports judgment; it does not replace it. Local rules
              have limited language coverage, graph dependencies are
              suggestions, and quote matching cannot prove an interpretation.
              Save projects explicitly and keep backups.
            </div>
          </div>
          <button
            className="button primary"
            onClick={() => {
              setDialog(null);
              openIntake();
            }}
          >
            Start a project
            <ArrowRight size={15} />
          </button>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={16} />
          <span>{toast}</span>
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={14} />
          </button>
        </div>
      )}
      <div className="print-document" ref={printRef}>
        <h1>{draft.title}</h1>
        <p>ScopeLens · ByteCoders · Draft for review</p>
        <pre>{draft.brief}</pre>
      </div>
    </div>
  );
}
function slug(title: string) {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "scopelens-project"
  );
}
