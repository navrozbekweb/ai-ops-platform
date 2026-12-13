import { ACCOUNTS_BACKEND } from "./fixtures/accounts";
import { backendCall, backendLogin } from "./fixtures/backend";

type Me = { organizations: { id: number; name: string }[] };
type Invitation = { token?: string };

/**
 * Testlar uchun backend holatini tayyorlaydi (idempotent): `admin@aiops.uz` ikkinchi tashkilotga
 * (Beta Savdo) ham a'zo bo'lishi kerak. Tashkilot almashtirish va ma'lumotlar ajratilishi shu bilan sinaladi.
 */
export default async function globalSetup() {
  const aziza = ACCOUNTS_BACKEND.admin;
  const azizaTokens = await backendLogin(aziza.email, aziza.password);
  const me = await backendCall<Me>(azizaTokens.access_token, "/auth/me");
  if (me.body.organizations.length >= 2) return;

  const beta = ACCOUNTS_BACKEND.betaAdmin;
  const betaTokens = await backendLogin(beta.email, beta.password);
  const invite = await backendCall<Invitation>(betaTokens.access_token, "/invitations/", {
    method: "POST",
    json: { email: aziza.email, role: "manager", locale: "uz" },
  });
  const token = invite.body?.token;
  if (!token) throw new Error("Backend taklif tokenini qaytarmadi (dev rejimi kerak)");
  const accepted = await fetch(
    `${process.env.BACKEND_API_URL ?? "http://127.0.0.1:8000/api/v1"}/invitations/accept`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password: aziza.password }),
    },
  );
  if (!accepted.ok) throw new Error(`Taklifni qabul qilib bo'lmadi: ${accepted.status}`);
}
