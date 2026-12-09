import "server-only";
import type { DocCreateInput } from "@/lib/schemas/sections";
import { readFile, removeFile, saveFile, validateUpload } from "./files";
import { fail, ok, type Result } from "./service";
import { db, nextId } from "./store";
import type { Doc, DocFile, DocView, Person } from "./types";

/**
 * Hujjatlar (hozircha xotirada, backendga ulanmagan). Ruxsatlar shu yerda (serverda) tekshiriladi.
 */

// ---------------------------------------------------------------- hujjatlar

/**
 * Hujjatlar xotiradagi mock omborda, uning egalari esa mock shaxslar. Backend foydalanuvchisini
 * email bo'yicha shunday shaxsga bog'laymiz (demo hisoblar uchun); mock omborda yo'q foydalanuvchi
 * o'z (yangi) hujjatlarini va umumiylarini ko'radi. Hujjatlar backendga ulanganda bu adapter olib tashlanadi.
 */
function asMockPerson(actor: Person): Person {
  const known = db().people.find(
    (p) => p.email.toLowerCase() === actor.email.toLowerCase(),
  );
  return known ?? { ...actor, id: `ext:${actor.id}`, managerId: null };
}

function managerOf(personId: string): string | null {
  return db().people.find((p) => p.id === personId)?.managerId ?? null;
}

function canSeeDoc(actor: Person, doc: Doc): boolean {
  if (actor.role === "admin" || doc.shared || doc.ownerId === actor.id) return true;
  return actor.role === "manager" && managerOf(doc.ownerId) === actor.id;
}

function docView(actor: Person, doc: Doc): DocView {
  return {
    ...doc,
    ownerName: db().people.find((p) => p.id === doc.ownerId)?.name ?? "-",
    canDelete: actor.role === "admin" || doc.ownerId === actor.id,
  };
}

export function listDocs(person: Person): DocView[] {
  const actor = asMockPerson(person);
  return db()
    .docs.filter((doc) => canSeeDoc(actor, doc))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((doc) => docView(actor, doc));
}

export type UploadedFile = { name: string; bytes: Uint8Array };

export function createDoc(
  person: Person,
  input: DocCreateInput,
  upload?: UploadedFile,
): Result<DocView> {
  const actor = asMockPerson(person);
  let file: DocFile | undefined;
  if (upload) {
    const checked = validateUpload(upload.name, upload.bytes);
    if (!checked.ok) return checked;
    file = checked.value;
  }
  const doc: Doc = {
    id: nextId("d"),
    title: input.title.trim(),
    category: input.category,
    description: input.description.trim(),
    ownerId: actor.id,
    shared: input.shared,
    updatedAt: new Date().toISOString(),
    ...(file ? { file } : {}),
  };
  if (upload && file) {
    const saved = saveFile(doc.id, upload.bytes);
    if (!saved.ok) return saved;
  }
  db().docs.push(doc);
  return ok(docView(actor, doc));
}

export function deleteDoc(person: Person, id: string): Result<null> {
  const actor = asMockPerson(person);
  const doc = db().docs.find((d) => d.id === id);
  if (!doc || !canSeeDoc(actor, doc)) return fail("notFound");
  if (!(actor.role === "admin" || doc.ownerId === actor.id)) return fail("forbidden");
  db().docs = db().docs.filter((d) => d.id !== id);
  removeFile(id);
  return ok(null);
}

/** Faylni yuklab olish: ko'rish huquqi hujjatniki bilan bir xil. Boshqaga "topilmadi" deyiladi. */
export function downloadDocFile(
  person: Person,
  id: string,
): Result<{ file: DocFile; bytes: Uint8Array }> {
  const actor = asMockPerson(person);
  const doc = db().docs.find((d) => d.id === id);
  if (!doc || !canSeeDoc(actor, doc) || !doc.file) return fail("notFound");
  const bytes = readFile(id);
  if (!bytes) return fail("notFound");
  return ok({ file: doc.file, bytes });
}
