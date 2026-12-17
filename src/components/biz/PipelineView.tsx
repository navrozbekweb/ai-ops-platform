"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { PlusOutlined } from "@ant-design/icons";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FilterSelect } from "@/components/ui/fields";
import type { Role } from "@/lib/auth/roles";
import { leadSchema } from "@/lib/biz/schemas";
import { LEAD_STAGES, type Customer, type Lead, type LeadStage } from "@/lib/biz/types";
import { formatDate } from "@/lib/client/api";
import { STAGE_TONES } from "./badges";
import { EntityFormModal, type Field } from "./EntityFormModal";
import { useMoney } from "./format";
import { DeleteDialog } from "./shared";
import { useBiz } from "./useBiz";

type Dialog =
  | { kind: "form"; lead: Lead | null; stage?: LeadStage }
  | { kind: "delete"; lead: Lead }
  | null;

export function PipelineView({
  leads,
  customers,
  role,
  today,
}: {
  leads: Lead[];
  customers: Customer[];
  role: Role;
  today: string;
}) {
  const t = useTranslations("biz.pipeline");
  const tc = useTranslations("biz.common");
  const money = useMoney();
  const { save } = useBiz();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [owner, setOwner] = useState("all");
  const [query, setQuery] = useState("");
  const [moveError, setMoveError] = useState<string | null>(null);

  const owners = useMemo(
    () => [...new Map(leads.map((l) => [l.ownerEmail, l.ownerName])).entries()],
    [leads],
  );
  const needle = query.trim().toLowerCase();
  const visible = leads.filter(
    (l) =>
      (owner === "all" || l.ownerEmail === owner) &&
      (!needle || `${l.title} ${l.customerName}`.toLowerCase().includes(needle)),
  );
  const canDelete = role !== "employee";
  const close = () => setDialog(null);

  const move = async (lead: Lead, stage: LeadStage) => {
    setMoveError(null);
    const error = await save(
      "leads",
      lead.id,
      { stage },
      t("toast.moved", { stage: t(`stage.${stage}`) }),
    );
    if (error) setMoveError(error);
  };

  const fields: Field[] = [
    { name: "title", label: t("form.title"), kind: "text", required: true, full: true },
    {
      name: "customerId",
      label: t("form.customer"),
      kind: "select",
      required: true,
      placeholder: t("form.customerPlaceholder"),
      options: customers.map((c) => ({ value: c.id, label: c.name })),
      full: true,
    },
    {
      name: "stage",
      label: t("form.stage"),
      kind: "select",
      required: true,
      options: LEAD_STAGES.map((s) => ({ value: s, label: t(`stage.${s}`) })),
    },
    { name: "amount", label: t("form.amount"), kind: "number", required: true, min: 0 },
    {
      name: "expectedClose",
      label: t("form.expectedClose"),
      kind: "date",
      required: true,
    },
    {
      name: "lostReason",
      label: t("form.lostReason"),
      kind: "text",
      visibleWhen: (v) => v.stage === "lost",
    },
  ];

  const editing = dialog?.kind === "form" ? dialog.lead : null;
  const initial = editing
    ? {
        title: editing.title,
        customerId: editing.customerId,
        stage: editing.stage,
        amount: editing.amount,
        expectedClose: editing.expectedClose,
        lostReason: editing.lostReason,
      }
    : {
        title: "",
        customerId: "",
        stage: dialog?.kind === "form" ? (dialog.stage ?? "new") : "new",
        amount: 0,
        expectedClose: today,
        lostReason: "",
      };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="min-w-56 flex-1 sm:max-w-xs">
          <label htmlFor="pipeline-search" className="sr-only">
            {t("search")}
          </label>
          <input
            id="pipeline-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("search")}
            className="border-border bg-surface h-10 w-full rounded-lg border px-3 text-sm"
          />
        </div>
        {role !== "employee" ? (
          <FilterSelect label={t("owner")} value={owner} onChange={setOwner}>
            <option value="all">{tc("all")}</option>
            {owners.map(([email, name]) => (
              <option key={email} value={email}>
                {name}
              </option>
            ))}
          </FilterSelect>
        ) : null}
        <Button
          size="sm"
          className="ml-auto"
          onClick={() => setDialog({ kind: "form", lead: null })}
        >
          <PlusOutlined aria-hidden="true" />
          {t("add")}
        </Button>
      </div>

      {moveError ? (
        <p role="alert" className="text-danger mb-3 text-sm">
          {moveError}
        </p>
      ) : null}

      <div
        className="relative grid auto-cols-[minmax(16.5rem,1fr)] grid-flow-col gap-4 overflow-x-auto pb-4"
        role="group"
        aria-label={t("board")}
      >
        {LEAD_STAGES.map((stage) => {
          const column = visible.filter((l) => l.stage === stage);
          const total = column.reduce((sum, l) => sum + l.amount, 0);
          return (
            <section
              key={stage}
              aria-labelledby={`stage-${stage}`}
              className="bg-surface-2 border-border flex min-h-48 flex-col gap-3 rounded-xl border p-3"
            >
              <header className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 id={`stage-${stage}`} className="text-sm font-semibold">
                    {t(`stage.${stage}`)}
                  </h2>
                  <Badge tone={STAGE_TONES[stage]}>{column.length}</Badge>
                </div>
                <p className="text-muted text-xs">{money(total)}</p>
              </header>
              <ul className="flex flex-col gap-2">
                {column.map((lead) => {
                  const overdue = !lead.closedAt && lead.expectedClose < today;
                  return (
                    <li
                      key={lead.id}
                      className="bg-surface border-border flex flex-col gap-2 rounded-lg border p-3"
                    >
                      <div>
                        <p className="text-sm font-semibold">{lead.title}</p>
                        <p className="text-muted text-xs">{lead.customerName}</p>
                      </div>
                      <p className="text-sm font-medium">{money(lead.amount)}</p>
                      <p className="text-muted flex flex-wrap items-center gap-x-2 text-xs">
                        <span>
                          {t("card.close")}: {formatDate(lead.expectedClose)}
                        </span>
                        {overdue ? (
                          <Badge tone="danger">{t("card.overdue")}</Badge>
                        ) : null}
                      </p>
                      {lead.stage === "lost" && lead.lostReason ? (
                        <p className="text-muted text-xs">
                          {t("card.reason")}: {lead.lostReason}
                        </p>
                      ) : null}
                      <p className="text-muted text-xs">{lead.ownerName}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="sr-only" htmlFor={`move-${lead.id}`}>
                          {t("card.moveAria", { title: lead.title })}
                        </label>
                        <select
                          id={`move-${lead.id}`}
                          value={lead.stage}
                          onChange={(event) =>
                            void move(lead, event.target.value as LeadStage)
                          }
                          className="border-border bg-surface h-9 min-w-0 flex-1 rounded-lg border px-2 text-xs"
                        >
                          {LEAD_STAGES.map((s) => (
                            <option key={s} value={s}>
                              {t(`stage.${s}`)}
                            </option>
                          ))}
                        </select>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-9 px-3 text-xs"
                          aria-label={tc("aria", {
                            action: tc("edit"),
                            name: lead.title,
                          })}
                          onClick={() => setDialog({ kind: "form", lead })}
                        >
                          {tc("edit")}
                        </Button>
                        {canDelete ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-9 px-3 text-xs"
                            aria-label={tc("aria", {
                              action: tc("delete"),
                              name: lead.title,
                            })}
                            onClick={() => setDialog({ kind: "delete", lead })}
                          >
                            {tc("delete")}
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {column.length === 0 ? (
                <p className="text-muted text-xs">{t("emptyColumn")}</p>
              ) : null}
            </section>
          );
        })}
      </div>

      <EntityFormModal
        open={dialog?.kind === "form"}
        onClose={close}
        entity="leads"
        schema={leadSchema}
        fields={fields}
        initial={initial}
        editingId={editing?.id}
        title={editing ? t("form.editTitle") : t("form.createTitle")}
        description={editing ? t("form.editDesc") : t("form.createDesc")}
        submitLabel={editing ? t("form.submitEdit") : t("form.submitCreate")}
        toast={editing ? t("toast.updated") : t("toast.created")}
      />
      <DeleteDialog
        entity="leads"
        target={
          dialog?.kind === "delete"
            ? { id: dialog.lead.id, name: dialog.lead.title }
            : null
        }
        onClose={close}
        title={t("confirm.deleteTitle")}
        message={t("confirm.deleteText", {
          name: dialog?.kind === "delete" ? dialog.lead.title : "",
        })}
        toast={t("toast.deleted")}
      />
    </>
  );
}
