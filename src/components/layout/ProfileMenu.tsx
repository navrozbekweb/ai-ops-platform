"use client";

import { Suspense, useState } from "react";
import { useTranslations } from "next-intl";
import {
  CheckOutlined,
  DownOutlined,
  LogoutOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Link } from "@/i18n/navigation";
import { Popover } from "@/components/ui/Popover";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeToggle } from "./ThemeToggle";
import { initials } from "./nav-icons";
import type { ShellUser } from "./Sidebar";

export function ProfileMenu({
  user,
  onLogout,
  onSwitchOrganization,
}: {
  user: ShellUser;
  onLogout: () => void;
  /** Muvaffaqiyatda `null`, aks holda foydalanuvchiga ko'rsatiladigan xato matni. */
  onSwitchOrganization: (organizationId: string) => Promise<string | null>;
}) {
  const t = useTranslations();
  const [switchingTo, setSwitchingTo] = useState<string | null>(null);
  const [switchError, setSwitchError] = useState<string | null>(null);

  async function switchTo(organizationId: string, close: () => void) {
    if (switchingTo) return;
    setSwitchError(null);
    setSwitchingTo(organizationId);
    const error = await onSwitchOrganization(organizationId);
    setSwitchingTo(null);
    if (error) setSwitchError(error);
    else close();
  }

  return (
    <Popover
      label={t("shell.account")}
      triggerClassName="border-border hover:bg-surface-2 flex h-11 items-center gap-2 rounded-lg border pr-2 pl-1.5"
      trigger={
        <>
          {/* Bosh harflar CSS orqali chiziladi: ular tugma nomining (aria-label) bir qismi emas, shuning uchun
              matn DOM'ga kirmaydi va WCAG 2.5.3 (ko'rinadigan matn nomda bo'lishi) buzilmaydi. */}
          <span
            aria-hidden="true"
            data-initials={initials(user.name)}
            className="flex size-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-900 before:content-[attr(data-initials)] dark:bg-indigo-950 dark:text-indigo-200"
          />
          <DownOutlined aria-hidden="true" className="text-muted text-[10px]" />
        </>
      }
    >
      {(close) => (
        <div className="flex flex-col">
          <div className="border-border flex flex-col gap-0.5 border-b px-4 py-3">
            <span className="text-sm font-semibold">{user.name}</span>
            <span className="text-muted text-xs">{user.email}</span>
            <span className="text-accent-text mt-1 text-xs font-semibold">
              {t(`roles.${user.role}`)} · {user.dept}
            </span>
          </div>

          <div className="border-border flex flex-col gap-1.5 border-b px-4 py-3">
            <span id="org-switch-label" className="text-muted text-xs font-semibold">
              {t("shell.organization")}
            </span>
            {user.organizations.length > 1 ? (
              <ul aria-labelledby="org-switch-label" className="flex flex-col gap-1">
                {user.organizations.map((org) => {
                  const current = org.id === user.organization.id;
                  return (
                    <li key={org.id}>
                      <button
                        type="button"
                        aria-current={current ? "true" : undefined}
                        disabled={current || switchingTo !== null}
                        onClick={() => switchTo(org.id, close)}
                        className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm ${
                          current
                            ? "bg-surface-2 font-semibold"
                            : "hover:bg-surface-2 font-medium disabled:opacity-60"
                        }`}
                      >
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate">{org.name}</span>
                          <span className="text-muted text-xs font-normal">
                            {t(`roles.${org.role}`)}
                          </span>
                        </span>
                        {current ? (
                          <CheckOutlined
                            aria-hidden="true"
                            className="text-accent-text"
                          />
                        ) : switchingTo === org.id ? (
                          <span className="text-muted text-xs">
                            {t("shell.switching")}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <span aria-labelledby="org-switch-label" className="text-sm font-semibold">
                {user.organization.name}
              </span>
            )}
            {switchError ? (
              <p
                role="alert"
                className="text-xs font-medium text-red-600 dark:text-red-400"
              >
                {switchError}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-3 px-4 py-3">
            <div className="flex flex-col items-start gap-1.5">
              <span className="text-muted text-xs font-semibold">
                {t("shell.language")}
              </span>
              <Suspense fallback={null}>
                <LanguageSwitcher />
              </Suspense>
            </div>
            <div className="flex flex-col items-start gap-1.5">
              <span className="text-muted text-xs font-semibold">{t("shell.theme")}</span>
              <ThemeToggle />
            </div>
          </div>

          <div className="border-border flex flex-col gap-0.5 border-t p-2">
            <Link
              href="/profile"
              onClick={close}
              className="hover:bg-surface-2 flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium"
            >
              <UserOutlined aria-hidden="true" />
              {t("shell.profile")}
            </Link>
            <button
              type="button"
              onClick={onLogout}
              className="hover:bg-surface-2 flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-sm font-medium"
            >
              <LogoutOutlined aria-hidden="true" />
              {t("common.logout")}
            </button>
          </div>
        </div>
      )}
    </Popover>
  );
}
