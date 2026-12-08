import { NextRequest, NextResponse } from "next/server";
import { SESSION_MAX_AGE_SECONDS, signSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabaseServer";

type LoginPayload = {
  username: string;
  password: string;
};

function isLoginPayload(value: unknown): value is LoginPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    "username" in value &&
    typeof value.username === "string" &&
    "password" in value &&
    typeof value.password === "string"
  );
}

export async function POST(request: NextRequest) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body tidak valid" },
      { status: 400 },
    );
  }

  if (!isLoginPayload(payload)) {
    return NextResponse.json(
      { error: "Username dan password wajib diisi" },
      { status: 400 },
    );
  }

  try {
    const { data, error } = await supabaseServer
      .from("users")
      .select("*")
      .eq("username", payload.username.trim())
      .eq("password", payload.password.trim())
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json(
        { error: "Username atau password salah" },
        { status: 401 },
      );
    }

    if (
      (typeof data.id !== "string" && typeof data.id !== "number") ||
      typeof data.username !== "string" ||
      typeof data.role !== "string"
    ) {
      return NextResponse.json(
        { error: "Data akun tidak memiliki identitas yang valid" },
        { status: 500 },
      );
    }

    const rawGroupId = data.kelompok_id ?? data.id_kelompok;
    const groupId =
      rawGroupId === null || rawGroupId === undefined
        ? null
        : Number.isInteger(Number(rawGroupId))
          ? Number(rawGroupId)
          : null;
    const sessionToken = signSession({
      id: data.id,
      username: data.username,
      role: data.role,
      kelompok_id: groupId,
    });
    const safeUser = { ...data };
    delete safeUser.password;

    const response = NextResponse.json(safeUser, { status: 200 });
    response.cookies.set("pesra_session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memproses login",
      },
      { status: 500 },
    );
  }
}
