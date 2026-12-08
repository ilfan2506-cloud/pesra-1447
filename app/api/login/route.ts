import { NextRequest, NextResponse } from "next/server";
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

    const safeUser = { ...data };
    delete safeUser.password;

    return NextResponse.json(safeUser, { status: 200 });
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
