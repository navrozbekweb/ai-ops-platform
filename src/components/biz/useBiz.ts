"use client";

import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { api, useApiErrorText } from "@/lib/client/api";
import type { EntityKey } from "@/lib/biz/types";

/**
 * Biznes yozuvlarini saqlash/o'chirish. Muvaffaqiyatda xabar chiqaradi va sahifani yangilaydi;
 * xatoda tarjima qilingan xato matnini qaytaradi (forma o'zi ko'rsatadi).
 */
export function useBiz() {
  const router = useRouter();
  const toast = useToast();
  const errorText = useApiErrorText();

  async function save(
    entity: EntityKey,
    id: string | null,
    body: unknown,
    message: string,
  ): Promise<string | null> {
    try {
      await api(`/api/biz/${entity}${id ? `/${id}` : ""}`, {
        method: id ? "PATCH" : "POST",
        body,
      });
      toast.show(message);
      router.refresh();
      return null;
    } catch (error) {
      return errorText(error);
    }
  }

  async function remove(
    entity: EntityKey,
    id: string,
    message: string,
  ): Promise<string | null> {
    try {
      await api(`/api/biz/${entity}/${id}`, { method: "DELETE" });
      toast.show(message);
      router.refresh();
      return null;
    } catch (error) {
      return errorText(error);
    }
  }

  return { save, remove };
}
