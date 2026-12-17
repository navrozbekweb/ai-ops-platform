"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { EntityKey } from "@/lib/biz/types";
import { useBiz } from "./useBiz";

/** Qatordagi "Tahrirlash / O'chirish" tugmalari; aria-label qator nomini o'z ichiga oladi. */
export function RowActions({
  name,
  onOpen,
  onEdit,
  onDelete,
  children,
}: {
  name: string;
  onOpen?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  children?: ReactNode;
}) {
  const t = useTranslations("biz.common");
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      {children}
      {onOpen ? (
        <Button
          size="sm"
          variant="ghost"
          aria-label={t("aria", { action: t("open"), name })}
          onClick={onOpen}
        >
          {t("open")}
        </Button>
      ) : null}
      {onEdit ? (
        <Button
          size="sm"
          variant="ghost"
          aria-label={t("aria", { action: t("edit"), name })}
          onClick={onEdit}
        >
          {t("edit")}
        </Button>
      ) : null}
      {onDelete ? (
        <Button
          size="sm"
          variant="ghost"
          aria-label={t("aria", { action: t("delete"), name })}
          onClick={onDelete}
        >
          {t("delete")}
        </Button>
      ) : null}
    </div>
  );
}

/** O'chirishni tasdiqlash oynasi (xato bo'lsa oynada ko'rsatiladi). */
export function DeleteDialog({
  entity,
  target,
  onClose,
  title,
  message,
  toast,
}: {
  entity: EntityKey;
  target: { id: string; name: string } | null;
  onClose: () => void;
  title: string;
  message: string;
  toast: string;
}) {
  const t = useTranslations("biz.common");
  const { remove } = useBiz();
  return (
    <ConfirmDialog
      open={target !== null}
      onClose={onClose}
      title={title}
      message={message}
      confirmLabel={t("delete")}
      onConfirm={async () => {
        if (!target) return;
        const error = await remove(entity, target.id, toast);
        if (error) throw new Error(error);
      }}
    />
  );
}
