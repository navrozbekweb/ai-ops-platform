"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  Search,
  ShieldAlert,
  Slash,
  X,
  XCircle,
} from "lucide-react";
import type { Translations } from "../i18n/translations";
import type { AiTask, TaskStatus } from "../types/api";

interface AiTasksPageProps {
  tasks: AiTask[];
  isLoading: boolean;
  loadError: string | null;
  canDecideTasks?: boolean;
  onRetryLoad: () => void;
  onTaskDecision: (
    taskId: string,
    decision: "approve" | "reject",
    note?: string,
  ) => Promise<void>;
  t: Translations;
}

const TASK_STATUSES: ReadonlyArray<TaskStatus> = [
  "Pending",
  "Running",
  "Completed",
  "Failed",
  "Cancelled",
  "Awaiting Approval",
];

function StatusLabel({ status, label }: { status: TaskStatus; label: string }) {
  switch (status) {
    case "Completed":
      return (
        <span className="text-success inline-flex items-center gap-1.5 text-xs font-medium">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>{label}</span>
        </span>
      );
    case "Running":
      return (
        <span className="text-text inline-flex items-center gap-1.5 text-xs font-medium">
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
          <span>{label}</span>
        </span>
      );
    case "Awaiting Approval":
      return (
        <span className="text-warning inline-flex items-center gap-1.5 text-xs font-medium">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>{label}</span>
        </span>
      );
    case "Failed":
      return (
        <span className="text-danger inline-flex items-center gap-1.5 text-xs font-medium">
          <XCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{label}</span>
        </span>
      );
    case "Cancelled":
      return (
        <span className="text-muted inline-flex items-center gap-1.5 text-xs font-medium">
          <Slash className="h-3.5 w-3.5 shrink-0" />
          <span>{label}</span>
        </span>
      );
    case "Pending":
      return (
        <span className="text-text inline-flex items-center gap-1.5 text-xs font-medium">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>{label}</span>
        </span>
      );
  }
}

export const AiTasksPage: React.FC<AiTasksPageProps> = ({
  tasks,
  isLoading,
  loadError,
  canDecideTasks = true,
  onRetryLoad,
  onTaskDecision,
  t,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | TaskStatus>("ALL");
  const [agentFilter, setAgentFilter] = useState<string>("ALL");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const uniqueAgents = useMemo(() => {
    return Array.from(new Set(tasks.map((task) => task.agentName))).sort();
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (statusFilter !== "ALL" && task.status !== statusFilter) return false;
      if (agentFilter !== "ALL" && task.agentName !== agentFilter) return false;
      if (!q) return true;
      return (
        task.id.toLowerCase().includes(q) ||
        task.title.toLowerCase().includes(q) ||
        task.agentName.toLowerCase().includes(q)
      );
    });
  }, [tasks, searchQuery, statusFilter, agentFilter]);

  const selectedTask = useMemo(
    () => tasks.find((task) => task.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId],
  );

  const handleDecision = async (decision: "approve" | "reject") => {
    if (!selectedTask) return;
    setDecisionError(null);
    setSubmittingDecision(true);
    try {
      await onTaskDecision(selectedTask.id, decision, decisionNote);
      setDecisionNote("");
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : "Unable to submit decision.");
    } finally {
      setSubmittingDecision(false);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-5">
      <div className="space-y-1">
        <h1 className="text-text text-2xl font-bold tracking-tight">{t.tasks.title}</h1>
        <p className="text-muted text-sm">{t.tasks.subtitle}</p>
      </div>

      {/* Explicit Financial Safety Policy Notice */}
      <div className="border-border bg-surface text-muted flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs">
        <ShieldAlert className="text-accent-text mt-0.5 h-4 w-4 shrink-0" />
        <span>{t.tasks.financialRestrictionNote}</span>
      </div>

      {/* Search & Filters */}
      <div className="border-border bg-surface flex flex-col gap-3 rounded-xl border p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="text-muted pointer-events-none absolute top-2.5 left-3 h-4 w-4" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.tasks.searchPlaceholder}
              aria-label={t.tasks.searchPlaceholder}
              className="border-border bg-surface-2 text-text placeholder:text-muted focus:border-border focus:bg-surface w-full rounded-lg border py-2 pr-3 pl-9 text-sm focus:outline-none"
            />
          </div>

          <select
            value={agentFilter}
            onChange={(e) => setAgentFilter(e.target.value)}
            aria-label={t.tasks.allAgents}
            className="border-border bg-surface-2 text-text focus:border-border rounded-lg border px-3 py-2 text-sm focus:outline-none"
          >
            <option value="ALL">{t.tasks.allAgents}</option>
            {uniqueAgents.map((agent) => (
              <option key={agent} value={agent}>
                {agent}
              </option>
            ))}
          </select>
        </div>

        {/* Status Segmented Tabs */}
        <div className="bg-bg flex flex-wrap items-center gap-1 rounded-lg p-1">
          <button
            type="button"
            onClick={() => setStatusFilter("ALL")}
            className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              statusFilter === "ALL"
                ? "bg-surface text-text ring-accent/30 shadow-xs ring-1"
                : "text-muted hover:text-text"
            }`}
          >
            {t.tasks.allStatuses}
          </button>
          {TASK_STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                statusFilter === status
                  ? "bg-surface text-text ring-accent/30 shadow-xs ring-1"
                  : "text-muted hover:text-text"
              }`}
            >
              {t.tasks.statuses[status]}
            </button>
          ))}
        </div>
      </div>

      {/* Tasks Table / States */}
      {isLoading ? (
        <div className="border-border bg-surface space-y-2 rounded-xl border p-4">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="bg-bg h-11 animate-pulse rounded-lg" />
          ))}
        </div>
      ) : loadError ? (
        <div className="border-danger/30 bg-surface flex flex-col items-center justify-center gap-3 rounded-xl border p-8 text-center">
          <XCircle className="text-danger h-7 w-7" />
          <div>
            <p className="text-text text-sm font-semibold">{t.tasks.errorTitle}</p>
            <p className="text-muted mt-1 text-xs">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={onRetryLoad}
            className="border-accent/40 bg-accent hover:bg-accent/90 inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t.tasks.retryLoad}</span>
          </button>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="border-border bg-surface rounded-xl border p-10 text-center">
          <p className="text-text text-sm font-semibold">{t.tasks.emptyTitle}</p>
          <p className="text-muted mt-1 text-xs">{t.tasks.emptySubtitle}</p>
        </div>
      ) : (
        <div className="border-border bg-surface overflow-x-auto rounded-xl border">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-border bg-surface-2 text-muted border-b text-xs font-semibold">
                <th className="px-4 py-3 max-sm:hidden">{t.tasks.taskId}</th>
                <th className="px-4 py-3">{t.tasks.taskName}</th>
                <th className="px-4 py-3">{t.tasks.agent}</th>
                <th className="px-4 py-3">{t.tasks.status}</th>
                <th className="px-4 py-3">{t.tasks.startedAt}</th>
                <th className="px-4 py-3">{t.tasks.completedAt}</th>
                <th className="px-4 py-3 text-right">{t.tasks.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {filteredTasks.map((task) => (
                <tr
                  key={task.id}
                  onClick={() => {
                    setSelectedTaskId(task.id);
                    setDecisionError(null);
                  }}
                  className="hover:bg-surface-2 cursor-pointer transition-colors"
                >
                  <td className="text-muted px-4 py-3 font-mono text-xs font-medium whitespace-nowrap tabular-nums max-sm:hidden">
                    {task.id}
                  </td>
                  <td className="max-w-xs px-4 py-3">
                    <p className="text-text truncate font-medium">{task.title}</p>
                  </td>
                  <td className="text-muted px-4 py-3 text-xs whitespace-nowrap">
                    {task.agentName}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <StatusLabel
                      status={task.status}
                      label={t.tasks.statuses[task.status]}
                    />
                  </td>
                  <td className="text-muted px-4 py-3 font-mono text-xs whitespace-nowrap tabular-nums">
                    {task.startedAt.slice(0, 16).replace("T", " ")}
                  </td>
                  <td className="text-muted px-4 py-3 font-mono text-xs whitespace-nowrap tabular-nums">
                    {task.completedAt
                      ? task.completedAt.slice(0, 16).replace("T", " ")
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedTaskId(task.id);
                        setDecisionError(null);
                      }}
                      className="border-border text-text hover:border-accent/40 hover:bg-bg rounded-md border px-2.5 py-1 text-xs font-medium"
                    >
                      {t.tasks.viewDetails}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Task Detail Modal */}
      {selectedTask && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
        >
          <div className="border-border bg-surface max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border shadow-xl">
            <div className="border-border flex items-start justify-between gap-4 border-b px-6 py-4">
              <div>
                <p className="text-muted font-mono text-xs tabular-nums">
                  {selectedTask.id} · {selectedTask.agentName}
                </p>
                <h2
                  id="task-detail-title"
                  className="text-text mt-1 text-lg font-semibold"
                >
                  {selectedTask.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTaskId(null)}
                aria-label={t.tasks.close}
                className="text-muted hover:bg-bg rounded-lg p-1.5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-6 text-sm">
              <div className="border-border bg-surface-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
                <StatusLabel
                  status={selectedTask.status}
                  label={t.tasks.statuses[selectedTask.status]}
                />
                <div className="text-muted font-mono text-xs tabular-nums">
                  {selectedTask.startedAt.slice(0, 19).replace("T", " ")}
                  {selectedTask.completedAt
                    ? ` → ${selectedTask.completedAt.slice(0, 19).replace("T", " ")}`
                    : ""}
                </div>
              </div>

              <p className="text-text">{selectedTask.summary}</p>

              {selectedTask.resultDetail && (
                <div className="space-y-1.5">
                  <h3 className="text-text text-xs font-semibold">
                    {t.tasks.resultSection}
                  </h3>
                  <div className="border-border bg-surface-2 text-text rounded-lg border p-3.5 text-xs leading-relaxed">
                    {selectedTask.resultDetail}
                  </div>
                </div>
              )}

              {selectedTask.errorReason && (
                <div className="space-y-1.5">
                  <h3 className="text-danger text-xs font-semibold">
                    {t.tasks.errorSection}
                  </h3>
                  <div className="border-danger/30 bg-danger/10 text-danger rounded-lg border p-3.5 font-mono text-xs">
                    {selectedTask.errorReason}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h3 className="text-text text-xs font-semibold">
                  {t.tasks.stepsSection}
                </h3>
                <ul className="divide-border border-border divide-y rounded-lg border">
                  {selectedTask.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                    >
                      <span className="text-text flex items-center gap-2">
                        {step.completed ? (
                          <CheckCircle2 className="text-success h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <Clock className="text-muted h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{step.label}</span>
                      </span>
                      <span className="text-muted font-mono text-[11px] tabular-nums">
                        {step.timestamp ?? "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {selectedTask.status === "Awaiting Approval" &&
                selectedTask.requiresHumanApproval && (
                  <div className="border-warning/30 bg-warning/10 space-y-3 rounded-xl border p-4">
                    <h3 className="text-warning text-xs font-semibold">
                      {t.tasks.approvalSection}
                    </h3>
                    {selectedTask.approvalActionLabel && (
                      <p className="text-text text-xs font-medium">
                        {selectedTask.approvalActionLabel}
                      </p>
                    )}

                    {canDecideTasks ? (
                      <>
                        <textarea
                          rows={2}
                          value={decisionNote}
                          onChange={(e) => setDecisionNote(e.target.value)}
                          placeholder={t.tasks.approvalNotePlaceholder}
                          className="border-border bg-surface text-text placeholder:text-muted focus:border-border w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                        />

                        {decisionError && (
                          <p className="text-danger text-xs">{decisionError}</p>
                        )}

                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={submittingDecision}
                            onClick={() => void handleDecision("reject")}
                            className="border-danger/40 bg-surface text-danger hover:bg-danger/10 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50"
                          >
                            {t.tasks.rejectAction}
                          </button>
                          <button
                            type="button"
                            disabled={submittingDecision}
                            onClick={() => void handleDecision("approve")}
                            className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
                          >
                            {t.tasks.approveAction}
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="text-warning text-xs">{t.tasks.readOnlyNotice}</p>
                    )}
                  </div>
                )}
            </div>

            <div className="border-border flex justify-end border-t px-6 py-3.5">
              <button
                type="button"
                onClick={() => setSelectedTaskId(null)}
                className="border-border text-text hover:bg-surface-2 rounded-lg border px-4 py-2 text-xs font-medium"
              >
                {t.tasks.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
