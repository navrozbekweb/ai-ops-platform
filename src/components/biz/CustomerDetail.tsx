"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SelectField, TextareaField } from "@/components/ui/fields";
import { Modal } from "@/components/ui/Modal";
import type { Role } from "@/lib/auth/roles";
import { interactionSchema } from "@/lib/biz/schemas";
import {
  INTERACTION_KINDS,
  type Customer,
  type Interaction,
  type InteractionKind,
  type Lead,
} from "@/lib/biz/types";
import { formatDate } from "@/lib/client/api";
import { CUSTOMER_TONES, STAGE_TONES, StatusPill } from "./badges";
import { useMoney } from "./format";
import { useBiz } from "./useBiz";

/**
 * Mijoz kartochkasi: ma'lumot, shu mijozning leadlari va aloqa tarixi (eng yangisi tepada).
 * Yangi aloqa yozuvi shu yerning o'zida qo'shiladi.
 */
export function CustomerDetail({
  customer,
  leads,
  interactions,
  role,
  onClose,
}: {
  customer: Customer | null;
  leads: Lead[];
  interactions: Interaction[];
  role: Role;
  onClose: () => void;
}) {
  const t = useTranslations("biz.customers");
  return (
    <Modal
      open={customer !== null}
      onClose={onClose}
      title={customer?.name ?? ""}
      description={customer ? t(`type.${customer.type}`) : undefined}
      size="lg"
    >
      {customer ? (
        <Body
          key={customer.id}
          customer={customer}
          leads={leads.filter((l) => l.customerId === customer.id)}
          interactions={interactions
            .filter((i) => i.customerId === customer.id)
            .sort((a, b) => b.at.localeCompare(a.at))}
          role={role}
        />
      ) : null}
    </Modal>
  );
}

function Body({
  customer,
  leads,
  interactions,
  role,
}: {
  customer: Customer;
  leads: Lead[];
  interactions: Interaction[];
  role: Role;
}) {
  const t = useTranslations("biz.customers");
  const tv = useTranslations("forms.validation");
  const tStage = useTranslations("biz.pipeline.stage");
  const money = useMoney();
  const { save, remove } = useBiz();
  const [kind, setKind] = useState<InteractionKind>("call");
  const [summary, setSummary] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const parsed = interactionSchema.safeParse({
      customerId: customer.id,
      kind,
      summary,
    });
    if (!parsed.success) {
      setError(tv(parsed.error.issues[0]?.message ?? "summaryRequired"));
      return;
    }
    setBusy(true);
    const failure = await save("interactions", null, parsed.data, t("history.added"));
    setBusy(false);
    if (failure) setError(failure);
    else setSummary("");
  };

  const info: [string, string][] = [
    [t("form.contactPerson"), customer.contactPerson],
    [t("form.phone"), customer.phone],
    [t("form.email"), customer.email],
    [t("form.city"), customer.city],
    [t("form.source"), t(`source.${customer.source}`)],
    [t("columns.owner"), customer.ownerName],
  ];

  return (
    <div className="flex flex-col gap-6 pb-2">
      <div className="flex items-center gap-3">
        <StatusPill
          namespace="customers"
          value={customer.status}
          tones={CUSTOMER_TONES}
        />
        <span className="text-muted text-sm">
          {t("columns.created")}: {formatDate(customer.createdAt.slice(0, 10))}
        </span>
      </div>

      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {info.map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted text-xs">{label}</dt>
            <dd className="text-sm font-medium">{value || "-"}</dd>
          </div>
        ))}
      </dl>
      {customer.notes ? (
        <p className="bg-surface-2 rounded-lg p-3 text-sm">{customer.notes}</p>
      ) : null}

      <section aria-labelledby="cd-leads" className="flex flex-col gap-2">
        <h3 id="cd-leads" className="text-sm font-semibold">
          {t("detail.leads")}
        </h3>
        {leads.length === 0 ? (
          <p className="text-muted text-sm">{t("detail.noLeads")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {leads.map((lead) => (
              <li
                key={lead.id}
                className="border-border flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
              >
                <span className="font-medium">{lead.title}</span>
                <span className="flex items-center gap-2">
                  <span className="text-muted">{money(lead.amount)}</span>
                  <Badge tone={STAGE_TONES[lead.stage]}>{tStage(lead.stage)}</Badge>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="cd-history" className="flex flex-col gap-3">
        <h3 id="cd-history" className="text-sm font-semibold">
          {t("history.title")}
        </h3>
        <form onSubmit={submit} noValidate className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
            <SelectField
              label={t("history.kind")}
              value={kind}
              onChange={(event) => setKind(event.target.value as InteractionKind)}
            >
              {INTERACTION_KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`history.kinds.${k}`)}
                </option>
              ))}
            </SelectField>
            <TextareaField
              label={t("history.summary")}
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              placeholder={t("history.placeholder")}
              maxLength={600}
            />
          </div>
          {error ? (
            <p role="alert" className="text-danger text-sm">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end">
            <Button type="submit" size="sm" loading={busy}>
              {t("history.add")}
            </Button>
          </div>
        </form>

        {interactions.length === 0 ? (
          <p className="text-muted text-sm">{t("history.empty")}</p>
        ) : (
          <ol className="border-border flex flex-col gap-3 border-l pl-4">
            {interactions.map((item) => (
              <li key={item.id} className="flex flex-col gap-1 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="info">{t(`history.kinds.${item.kind}`)}</Badge>
                  <time dateTime={item.at} className="text-muted text-xs">
                    {formatDate(item.at.slice(0, 10))}
                  </time>
                  <span className="text-muted text-xs">{item.authorName}</span>
                  {role !== "employee" ? (
                    <button
                      type="button"
                      className="text-muted hover:text-danger ml-auto min-h-8 px-2 text-xs underline"
                      aria-label={t("history.removeAria", {
                        summary: item.summary.slice(0, 30),
                      })}
                      onClick={() =>
                        void remove("interactions", item.id, t("history.removed"))
                      }
                    >
                      {t("history.remove")}
                    </button>
                  ) : null}
                </div>
                <p>{item.summary}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
