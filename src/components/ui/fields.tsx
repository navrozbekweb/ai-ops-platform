"use client";

import { useTranslations } from "next-intl";
import { EyeInvisibleOutlined, EyeOutlined } from "@ant-design/icons";
import {
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

/**
 * Panel ichidagi forma maydonlari (React Hook Form `register` bilan ishlaydi).
 * Label, majburiylik belgisi, izoh va xato matni bir joyda; `aria-invalid` va
 * `aria-describedby` avtomatik ulanadi.
 */
type Common = {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
};

const control =
  "w-full rounded-lg border bg-surface px-3 text-sm text-text placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60";

function Shell({
  id,
  label,
  error,
  hint,
  required,
  children,
}: Common & { id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {required ? (
          <span aria-hidden="true" className="text-danger ml-0.5">
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-muted text-xs">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-danger text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: string) {
  if (error) return `${id}-error`;
  return hint ? `${id}-hint` : undefined;
}

export function InputField({
  label,
  error,
  hint,
  required,
  className = "",
  ref,
  ...props
}: Common & InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} required={required}>
      <input
        id={id}
        ref={ref}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        aria-required={required || undefined}
        {...props}
        className={`h-11 ${control} ${error ? "border-red-500" : "border-border"} ${className}`}
      />
    </Shell>
  );
}

export function SelectField({
  label,
  error,
  hint,
  required,
  className = "",
  ref,
  children,
  ...props
}: Common & SelectHTMLAttributes<HTMLSelectElement> & { ref?: Ref<HTMLSelectElement> }) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} required={required}>
      <select
        id={id}
        ref={ref}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        aria-required={required || undefined}
        {...props}
        className={`h-11 ${control} ${error ? "border-red-500" : "border-border"} ${className}`}
      >
        {children}
      </select>
    </Shell>
  );
}

export function TextareaField({
  label,
  error,
  hint,
  required,
  className = "",
  ref,
  ...props
}: Common &
  TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} required={required}>
      <textarea
        id={id}
        ref={ref}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        aria-required={required || undefined}
        {...props}
        className={`min-h-24 resize-y py-2.5 ${control} ${error ? "border-red-500" : "border-border"} ${className}`}
      />
    </Shell>
  );
}

/** Tashqi (RHF'siz) filtr tanlagich: toolbar uchun, ko'rinadigan label bilan. */
export function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-muted text-sm whitespace-nowrap">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`h-10 ${control} border-border w-auto`}
      >
        {children}
      </select>
    </div>
  );
}

/** Belgilash katakchasi: butun qator bosiladi (kamida 44px), izoh `aria-describedby` bilan ulanadi. */
export function CheckboxField({
  label,
  hint,
  className = "",
  ref,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "id"> & {
  label: string;
  hint?: string;
  ref?: Ref<HTMLInputElement>;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium"
      >
        <input
          id={id}
          ref={ref}
          type="checkbox"
          aria-describedby={hint ? `${id}-hint` : undefined}
          {...props}
          className={`accent-accent size-5 shrink-0 cursor-pointer ${className}`}
        />
        {label}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="text-muted pl-8 text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Fayl tanlash maydoni (RHF'dan tashqarida, holat tashqarida saqlanadi). Tanlangan fayl nomi
 * brauzerning o'z kontrolida ko'rinadi; xato matni `aria-describedby` bilan ulanadi.
 */
export function FileField({
  label,
  error,
  hint,
  required,
  ref,
  ...props
}: Common &
  Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "id"> & {
    ref?: Ref<HTMLInputElement>;
  }) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} required={required}>
      <input
        id={id}
        ref={ref}
        type="file"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        {...props}
        className={`${control} file:bg-accent file:text-accent-text min-h-11 cursor-pointer py-1.5 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:px-3 file:py-1.5 file:text-sm file:font-medium ${
          error ? "border-danger" : "border-border"
        }`}
      />
    </Shell>
  );
}

/** Parol maydoni: o'ng tomonda "ko'rsatish / yashirish" tugmasi bor. */
export function PasswordField({
  label,
  error,
  hint,
  required,
  className = "",
  ref,
  ...props
}: Common &
  Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "id"> & {
    ref?: Ref<HTMLInputElement>;
  }) {
  const id = useId();
  const t = useTranslations("common");
  const [visible, setVisible] = useState(false);
  return (
    <Shell id={id} label={label} error={error} hint={hint} required={required}>
      <div className="relative">
        <input
          id={id}
          ref={ref}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          aria-required={required || undefined}
          {...props}
          className={`h-11 pr-12 ${control} ${error ? "border-red-500" : "border-border"} ${className}`}
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? t("hidePassword") : t("showPassword")}
          aria-pressed={visible}
          className="text-muted hover:text-text focus-visible:outline-accent absolute top-0 right-0 flex size-11 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-1"
        >
          {visible ? <EyeInvisibleOutlined /> : <EyeOutlined />}
        </button>
      </div>
    </Shell>
  );
}
