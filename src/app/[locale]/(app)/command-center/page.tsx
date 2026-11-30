import { getTranslations, setRequestLocale } from "next-intl/server";
import { CommandCenterHost } from "@/components/command-center/CommandCenterHost";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { requirePageActor } from "@/lib/auth/actor-page";
import { buildSession } from "@/lib/command-center/session";
import { getSettings } from "@/lib/data/sections";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return { title: t("command-center") };
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePageActor(locale, "command-center");
  const enabled = getSettings().aiEnabled;

  if (!enabled) {
    const t = await getTranslations("ai");
    const tn = await getTranslations("nav");
    return (
      <>
        <PageHeader title={tn("command-center")} />
        <div className="border-border bg-surface rounded-xl border">
          <EmptyState title={t("disabled.title")} text={t("disabled.text")} />
        </div>
      </>
    );
  }

  return (
    <CommandCenterHost session={buildSession(actor, locale)} route="command-center" />
  );
}
