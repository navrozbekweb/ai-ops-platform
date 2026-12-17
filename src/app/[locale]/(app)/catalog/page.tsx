import { getTranslations, setRequestLocale } from "next-intl/server";
import { CatalogView } from "@/components/biz/CatalogView";
import { PageHeader } from "@/components/layout/PageHeader";
import { requirePageActor } from "@/lib/auth/actor-page";
import { listEntity } from "@/lib/biz/service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return { title: t("catalog") };
}

export default async function CatalogPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePageActor(locale, "catalog");
  const t = await getTranslations("biz.catalog");
  const products = listEntity(actor, "products");
  if (!products.ok) throw new Error(products.error);

  return (
    <>
      <PageHeader title={t("title")} subtitle={t(`subtitle.${actor.role}`)} />
      <CatalogView products={products.value} role={actor.role} />
    </>
  );
}
