import "server-only";

import { NextRequest, NextResponse } from "next/server";
import {
  getUserKelompokId,
  verifySession,
  type PesraSessionPayload,
} from "@/lib/session";
import { supabaseServer } from "@/lib/supabaseServer";

type AuthResult =
  | { authenticated: true; session: PesraSessionPayload }
  | { authenticated: false; response: NextResponse };

export async function authenticateRequest(
  request: NextRequest,
): Promise<AuthResult> {
  try {
    const signedSession = verifySession(
      request.cookies.get("pesra_session")?.value,
    );

    if (!signedSession) {
      return {
        authenticated: false,
        response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      };
    }

    const { data: user, error } = await supabaseServer
      .from("users")
      .select("*")
      .eq("id", signedSession.id)
      .maybeSingle();

    if (error) {
      return {
        authenticated: false,
        response: NextResponse.json({ error: error.message }, { status: 500 }),
      };
    }
    if (!user || typeof user.role !== "string") {
      return {
        authenticated: false,
        response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      };
    }

    const session: PesraSessionPayload = {
      id: signedSession.id,
      username:
        typeof user.username === "string"
          ? user.username
          : signedSession.username,
      role: user.role,
      kelompok_id: getUserKelompokId(user),
    };

    return { authenticated: true, session };
  } catch (error) {
    return {
      authenticated: false,
      response: NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Gagal memverifikasi session",
        },
        { status: 500 },
      ),
    };
  }
}

export function getAllowedGroupIds(
  role: string,
  kelompokId: number | null,
): readonly number[] | null | undefined {
  switch (role) {
    case "admin":
    case "ketua":
    case "bendahara":
      return null;
    case "instruktur_putra":
      return kelompokId === null ? [1, 2] : [kelompokId];
    case "instruktur_putri":
      return kelompokId === null ? [3, 4] : [kelompokId];
    default:
      return role.startsWith("instruktur")
        ? kelompokId === null
          ? []
          : [kelompokId]
        : undefined;
  }
}

export function canAccessGroup(
  role: string,
  groupId: number,
  kelompokId: number | null,
) {
  const allowedGroupIds = getAllowedGroupIds(role, kelompokId);
  return (
    allowedGroupIds !== undefined &&
    (allowedGroupIds === null || allowedGroupIds.includes(groupId))
  );
}
