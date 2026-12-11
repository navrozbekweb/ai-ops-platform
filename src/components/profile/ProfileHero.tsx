import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { initials } from "@/lib/initials";
import type { ProfileStats } from "@/lib/backend/services";

type HeroProfile = {
  name: string;
  email: string;
  roleLabel: string;
  dept: string;
  managerName: string | null;
  organizationName: string;
  branchName: string | null;
};

const TONES = {
  open: "bg-blue-500",
  done: "bg-emerald-500",
  late: "bg-red-500",
} as const;

/** Profil sahifasining yuqori qismi: avatar, asosiy ma'lumot va shaxsiy ko'rsatkichlar. */
export async function ProfileHero({
  profile,
  stats,
}: {
  profile: HeroProfile;
  stats: ProfileStats;
}) {
  const t = await getTranslations("profile");

  const tiles = [
    { key: "open", href: "/tasks", value: stats.open },
    { key: "done", href: "/tasks", value: stats.done },
    { key: "late", href: "/tasks", value: stats.late },
  ] as const;

  return (
    <section
      aria-label={t("hero.label")}
      className="border-border bg-surface overflow-hidden rounded-xl border"
    >
      <div
        aria-hidden="true"
        className="h-24 bg-gradient-to-r from-indigo-700 via-blue-600 to-sky-500 dark:from-indigo-900 dark:via-blue-800 dark:to-sky-700"
      />
      <div className="flex flex-col gap-5 px-5 pb-5">
        <div className="-mt-10 flex flex-wrap items-end gap-4">
          <span
            aria-hidden="true"
            className="ring-surface flex size-20 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-2xl font-bold text-indigo-900 ring-4 dark:bg-indigo-950 dark:text-indigo-200"
          >
            {initials(profile.name)}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1 pt-11">
            <h2 className="truncate text-xl font-bold tracking-tight">{profile.name}</h2>
            <p className="text-muted truncate text-sm">{profile.email}</p>
          </div>
        </div>

        <ul className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <li className="bg-accent/10 text-accent-text rounded-full px-3 py-1">
            {profile.roleLabel}
          </li>
          <li className="bg-surface-2 text-muted rounded-full px-3 py-1">
            {profile.dept}
          </li>
          <li className="bg-surface-2 text-muted rounded-full px-3 py-1">
            {profile.organizationName}
          </li>
          {profile.branchName ? (
            <li className="bg-surface-2 text-muted rounded-full px-3 py-1">
              {profile.branchName}
            </li>
          ) : null}
          {profile.managerName ? (
            <li className="text-muted px-1 font-medium">
              {t("hero.manager", { name: profile.managerName })}
            </li>
          ) : null}
        </ul>

        <div>
          <h3 className="text-muted mb-2 text-xs font-semibold tracking-wide uppercase">
            {t("stats.title")}
          </h3>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {tiles.map((tile) => (
              <li key={tile.key}>
                <Link
                  href={tile.href}
                  className="border-border bg-surface-2/50 hover:bg-surface-2 focus-visible:outline-accent flex min-h-20 flex-col justify-between gap-1 rounded-lg border p-3 transition focus-visible:outline-2 focus-visible:outline-offset-1"
                >
                  <span className="flex items-center gap-2 text-xs font-medium">
                    <span
                      aria-hidden="true"
                      className={`size-2 rounded-full ${TONES[tile.key]}`}
                    />
                    <span className="text-muted">{t(`stats.${tile.key}`)}</span>
                  </span>
                  <span
                    className={`text-2xl font-bold tabular-nums ${
                      tile.key === "late" && tile.value > 0 ? "text-danger" : ""
                    }`}
                  >
                    {tile.value}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
