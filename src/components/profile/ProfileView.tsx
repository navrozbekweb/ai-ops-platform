"use client";

import { Suspense, useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { InputField, PasswordField } from "@/components/ui/fields";
import { useToast } from "@/components/ui/Toast";
import { ApiError, api, useApiErrorText } from "@/lib/client/api";
import {
  passwordChangeSchema,
  profileSchema,
  type PasswordChangeInput,
  type ProfileInput,
} from "@/lib/schemas/sections";

type ProfileData = {
  name: string;
  email: string;
};

const card = "border-border bg-surface flex flex-col gap-4 rounded-xl border p-5";

export function ProfileView({ profile }: { profile: ProfileData }) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <div className="flex flex-col gap-6">
        <DetailsForm profile={profile} />
        <PreferencesCard />
      </div>
      <PasswordForm />
    </div>
  );
}

function DetailsForm({ profile }: { profile: ProfileData }) {
  const t = useTranslations("profile.details");
  const tv = useTranslations("forms.validation");
  const apiError = useApiErrorText();
  const router = useRouter();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: profile.name },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await api("/api/profile", { method: "PATCH", body: values });
      toast.show(t("saved"));
      router.refresh();
    } catch (error) {
      setFormError(apiError(error));
    }
  });

  return (
    <section aria-labelledby="profile-details" className={card}>
      <h2 id="profile-details" className="text-base font-semibold">
        {t("title")}
      </h2>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <InputField
          label={t("name")}
          required
          autoComplete="name"
          error={errors.name?.message ? tv(errors.name.message) : undefined}
          {...register("name")}
        />
        <InputField
          label={t("email")}
          type="email"
          value={profile.email}
          readOnly
          disabled
          hint={t("emailLocked")}
        />
        {formError ? (
          <p role="alert" className="text-danger text-sm">
            {formError}
          </p>
        ) : null}
        <div>
          <Button type="submit" size="sm" loading={isSubmitting} disabled={!isDirty}>
            {t("save")}
          </Button>
        </div>
      </form>
    </section>
  );
}

function PreferencesCard() {
  const t = useTranslations("profile.prefs");
  const tc = useTranslations();
  return (
    <section aria-labelledby="profile-prefs" className={card}>
      <div className="flex flex-col gap-1">
        <h2 id="profile-prefs" className="text-base font-semibold">
          {t("title")}
        </h2>
        <p className="text-muted text-sm">{t("desc")}</p>
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-4">
        <div className="flex flex-col items-start gap-1.5">
          <span className="text-muted text-xs font-semibold">{tc("shell.language")}</span>
          <Suspense fallback={null}>
            <LanguageSwitcher />
          </Suspense>
        </div>
        <div className="flex flex-col items-start gap-1.5">
          <span className="text-muted text-xs font-semibold">{tc("shell.theme")}</span>
          <ThemeToggle />
        </div>
      </div>
    </section>
  );
}

const RULES = [
  { key: "length", test: (value: string) => value.length >= 8 },
  { key: "lower", test: (value: string) => /[a-z]/.test(value) },
  { key: "upper", test: (value: string) => /[A-Z]/.test(value) },
  { key: "digit", test: (value: string) => /\d/.test(value) },
] as const;

const LEVELS = ["", "weak", "fair", "good", "strong"] as const;
const LEVEL_BAR = [
  "",
  "bg-red-500",
  "bg-amber-500",
  "bg-lime-500",
  "bg-emerald-500",
] as const;

/** 0 = bo'sh, 1 = zaif ... 4 = kuchli. Server qoidasi (RULES) bajarilmaguncha "yaxshi"dan oshmaydi. */
function strengthLevel(value: string): number {
  if (!value) return 0;
  const passed = RULES.filter((rule) => rule.test(value)).length;
  if (passed <= 2) return 1;
  if (passed === 3) return 2;
  return value.length >= 12 && /[^A-Za-z0-9]/.test(value) ? 4 : 3;
}

function PasswordStrength({ value }: { value: string }) {
  const t = useTranslations("profile.password");
  const level = strengthLevel(value);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted font-medium">{t("strength.label")}</span>
          <span className="font-semibold">
            {level ? t(`strength.${LEVELS[level]}`) : "-"}
          </span>
        </div>
        <div aria-hidden="true" className="grid grid-cols-4 gap-1.5">
          {[1, 2, 3, 4].map((step) => (
            <span
              key={step}
              className={`h-1.5 rounded-full ${step <= level ? LEVEL_BAR[level] : "bg-surface-2"}`}
            />
          ))}
        </div>
      </div>
      <ul className="grid gap-1.5 text-xs sm:grid-cols-2">
        {RULES.map((rule) => {
          const met = rule.test(value);
          return (
            <li
              key={rule.key}
              className={`flex items-center gap-2 ${met ? "text-success" : "text-muted"}`}
            >
              <span aria-hidden="true" className="w-3 text-center font-bold">
                {met ? "✓" : "○"}
              </span>
              <span>{t(`rules.${rule.key}`)}</span>
              <span className="sr-only">{met ? t("rules.met") : t("rules.unmet")}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PasswordForm() {
  const t = useTranslations("profile.password");
  const tv = useTranslations("forms.validation");
  const apiError = useApiErrorText();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    control,
    formState: { errors, isSubmitting },
  } = useForm<PasswordChangeInput>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: { current: "", password: "", confirm: "" },
  });

  const [cleared, setCleared] = useState(false);
  // Tozalangandan keyin fokus "Joriy parol"ga qaytadi (yuborish tugmasi bloklangan paytda emas, undan keyin).
  useEffect(() => {
    if (cleared) setFocus("current");
  }, [cleared, setFocus]);
  const newPassword = useWatch({ control, name: "password" }) ?? "";

  const fieldError = (key?: string) => (key ? tv(key) : undefined);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setCleared(false);
    try {
      await api("/api/profile/password", { method: "POST", body: values });
      toast.show(t("success"));
      reset();
    } catch (error) {
      if (error instanceof ApiError && error.code === "wrongPassword") {
        // Joriy parol xato: xavfsizlik uchun uchala maydon tozalanadi, xato "Joriy parol" ostida ko'rinadi.
        reset({ current: "", password: "", confirm: "" });
        setError("current", { type: "server", message: apiError(error) });
        setCleared(true);
      } else {
        setFormError(apiError(error));
      }
    }
  });

  return (
    <section aria-labelledby="profile-password" className={card}>
      <div className="flex flex-col gap-1">
        <h2 id="profile-password" className="text-base font-semibold">
          {t("title")}
        </h2>
        <p className="text-muted text-sm">{t("desc")}</p>
      </div>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <PasswordField
          label={t("current")}
          required
          autoComplete="current-password"
          error={
            errors.current?.type === "server"
              ? errors.current.message
              : fieldError(errors.current?.message)
          }
          {...register("current")}
        />
        <PasswordField
          label={t("new")}
          required
          autoComplete="new-password"
          hint={t("hint")}
          error={fieldError(errors.password?.message)}
          {...register("password")}
        />
        <PasswordStrength value={newPassword} />
        <PasswordField
          label={t("confirm")}
          required
          autoComplete="new-password"
          error={fieldError(errors.confirm?.message)}
          {...register("confirm")}
        />
        {cleared ? (
          <p role="status" className="text-muted text-sm">
            {t("cleared")}
          </p>
        ) : null}
        {formError ? (
          <p role="alert" className="text-danger text-sm">
            {formError}
          </p>
        ) : null}
        <div>
          <Button type="submit" size="sm" loading={isSubmitting}>
            {t("submit")}
          </Button>
        </div>
      </form>
    </section>
  );
}
