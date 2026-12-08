import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export type PesraSessionPayload = {
  id: string | number;
  username: string;
  role: string;
  kelompok_id: number | null;
};

export function normalizeKelompokId(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === "string" && /^\d+$/.test(value)) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }
  return null;
}

export function getUserKelompokId(value: unknown): number | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const record = value as Record<string, unknown>;
  return "kelompok_id" in record
    ? normalizeKelompokId(record.kelompok_id)
    : normalizeKelompokId(record.id_kelompok);
}

type SessionEnvelope = {
  payload: PesraSessionPayload;
  expiresAt: number;
};

function getSessionSecret() {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!secret) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi");
  }

  return secret;
}

function isSessionPayload(value: unknown): value is PesraSessionPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    (typeof value.id === "string" ||
      (typeof value.id === "number" && Number.isFinite(value.id))) &&
    "username" in value &&
    typeof value.username === "string" &&
    "role" in value &&
    typeof value.role === "string" &&
    "kelompok_id" in value &&
    (value.kelompok_id === null ||
      (typeof value.kelompok_id === "number" &&
        Number.isSafeInteger(value.kelompok_id) &&
        value.kelompok_id > 0))
  );
}

export function signSession(payload: PesraSessionPayload) {
  if (!isSessionPayload(payload)) {
    throw new Error("Payload session tidak valid");
  }

  const envelope: SessionEnvelope = {
    payload,
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(envelope)).toString(
    "base64url",
  );
  const signature = createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");

  return `${encodedPayload}.${signature}`;
}

export function verifySession(token: string | undefined) {
  if (!token) {
    return null;
  }

  const [encodedPayload, providedSignature, ...extraParts] = token.split(".");
  if (!encodedPayload || !providedSignature || extraParts.length > 0) {
    return null;
  }

  const expectedSignature = createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest();
  const actualSignature = Buffer.from(providedSignature, "base64url");

  if (
    actualSignature.length !== expectedSignature.length ||
    !timingSafeEqual(actualSignature, expectedSignature)
  ) {
    return null;
  }

  let envelope: unknown;
  try {
    envelope = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    );
  } catch {
    return null;
  }

  if (
    typeof envelope !== "object" ||
    envelope === null ||
    !("payload" in envelope) ||
    !isSessionPayload(envelope.payload) ||
    !("expiresAt" in envelope) ||
    typeof envelope.expiresAt !== "number" ||
    envelope.expiresAt <= Math.floor(Date.now() / 1000)
  ) {
    return null;
  }

  return envelope.payload;
}
