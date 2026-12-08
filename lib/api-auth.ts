import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { verifySession, type PesraSessionPayload } from "@/lib/session";

type AuthResult =
  | { authenticated: true; session: PesraSessionPayload }
  | { authenticated: false; response: NextResponse };

export function authenticateRequest(request: NextRequest): AuthResult {
  try {
    const session = verifySession(request.cookies.get("pesra_session")?.value);

    if (!session) {
      return {
        authenticated: false,
        response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      };
    }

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
): readonly number[] | null | undefined {
  switch (role) {
    case "admin":
    case "ketua":
    case "bendahara":
      return null;
    case "instruktur_putra":
      return [1, 2];
    case "instruktur_putri":
      return [3, 4];
    default:
      return undefined;
  }
}

export function canAccessGroup(role: string, groupId: number) {
  const allowedGroupIds = getAllowedGroupIds(role);
  return (
    allowedGroupIds !== undefined &&
    (allowedGroupIds === null || allowedGroupIds.includes(groupId))
  );
}
