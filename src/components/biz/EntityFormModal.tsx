"use client";

import { useState } from "react";
import { useForm, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import type { ZodType } from "zod";
import { Button } from "@/components/ui/Button";
import {
  CheckboxField,
  InputField,
  SelectField,
  TextareaField,
} from "@/components/ui/fields";
import { Modal } from "@/components/ui/Modal";
import type { EntityKey } from "@/lib/biz/types";
import { useBiz } from "./useBiz";

export type FieldOption = { value: string; label: string };

export type Field = {
  name: string;
  label: string;
  kind: "text" | "email" | "tel" | "number" | "date" | "textarea" | "select" | "checkbox";
  options?: FieldOption[];
  /** Tanlov uchun bo'sh variant matni (majburiy maydonlarda). */
  placeholder?: string;
  required?: boolean;
  hint?: string;
  /** To'liq kenglikda (aks holda ikki ustunli to'rda yarim). */
  full?: boolean;
  min?: number;
  max?: number;
  /** Boshqa maydon qiymatiga qarab ko'rsatiladi. */
  visibleWhen?: (values: FieldValues) => boolean;
};

/**
 * Universal forma oynasi: maydonlar ro'yxati va zod sxemasi bo'yicha yaratish/tahrirlash.
 * Server o'sha sxemani qayta tekshiradi, shuning uchun bu yerdagi tekshiruv faqat qulaylik uchun.
 */
export function EntityFormModal({
  open,
  onClose,
  entity,
  schema,
  fields,
  initial,
  editingId,
  title,
  description,
  submitLabel,
  toast,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  entity: EntityKey;
  schema: ZodType;
  fields: Field[];
  initial: FieldValues;
  editingId?: string | null;
  title: string;
  description?: string;
  submitLabel: string;
  /** Muvaffaqiyatli saqlangandan keyingi xabar. */
  toast: string;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size={size}
    >
      <EntityForm
        key={editingId ?? "new"}
        entity={entity}
        schema={schema}
        fields={fields}
        initial={initial}
        editingId={editingId ?? null}
        submitLabel={submitLabel}
        toast={toast}
        onDone={onClose}
      />
    </Modal>
  );
}

function EntityForm({
  entity,
  schema,
  fields,
  initial,
  editingId,
  submitLabel,
  toast,
  onDone,
}: {
  entity: EntityKey;
  schema: ZodType;
  fields: Field[];
  initial: FieldValues;
  editingId: string | null;
  submitLabel: string;
  toast: string;
  onDone: () => void;
}) {
  const tv = useTranslations("forms.validation");
  const tu = useTranslations("ui");
  const { save } = useBiz();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FieldValues>({
    resolver: zodResolver(schema as never) as unknown as Resolver<FieldValues>,
    defaultValues: initial,
  });
  const values = watch();
  const fieldError = (name: string) => {
    const message = errors[name]?.message;
    return typeof message === "string" ? tv(message) : undefined;
  };

  const onSubmit = handleSubmit(async (data) => {
    setFormError(null);
    const error = await save(entity, editingId, data, toast);
    if (error) setFormError(error);
    else onDone();
  });

  let autofocusSet = false;
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4 pb-2">
      <div className="grid gap-4 sm:grid-cols-2">
        {fields
          .filter((field) => !field.visibleWhen || field.visibleWhen(values))
          .map((field) => {
            const common = {
              label: field.label,
              required: field.required,
              hint: field.hint,
              error: fieldError(field.name),
            };
            const focus = !autofocusSet && field.kind !== "checkbox";
            if (focus) autofocusSet = true;
            const wrapper =
              field.full || field.kind === "textarea" ? "sm:col-span-2" : "";
            let control;
            switch (field.kind) {
              case "textarea":
                control = (
                  <TextareaField
                    {...common}
                    data-autofocus={focus || undefined}
                    {...register(field.name)}
                  />
                );
                break;
              case "select":
                control = (
                  <SelectField
                    {...common}
                    data-autofocus={focus || undefined}
                    {...register(field.name)}
                  >
                    {field.placeholder ? (
                      <option value="">{field.placeholder}</option>
                    ) : null}
                    {field.options?.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </SelectField>
                );
                break;
              case "checkbox":
                control = (
                  <CheckboxField
                    label={field.label}
                    hint={field.hint}
                    {...register(field.name)}
                  />
                );
                break;
              case "number":
                control = (
                  <InputField
                    {...common}
                    type="number"
                    inputMode="numeric"
                    min={field.min}
                    max={field.max}
                    data-autofocus={focus || undefined}
                    {...register(field.name, { valueAsNumber: true })}
                  />
                );
                break;
              default:
                control = (
                  <InputField
                    {...common}
                    type={field.kind}
                    autoComplete="off"
                    data-autofocus={focus || undefined}
                    {...register(field.name)}
                  />
                );
            }
            return (
              <div key={field.name} className={wrapper}>
                {control}
              </div>
            );
          })}
      </div>

      {formError ? (
        <p role="alert" className="text-danger text-sm">
          {formError}
        </p>
      ) : null}

      <div className="border-border -mx-6 mt-2 flex flex-col-reverse gap-2 border-t px-6 pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDone}
          disabled={isSubmitting}
        >
          {tu("cancel")}
        </Button>
        <Button type="submit" size="sm" loading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
