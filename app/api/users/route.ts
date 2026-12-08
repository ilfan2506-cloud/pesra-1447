import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/api-auth";
import { supabaseServer } from "@/lib/supabaseServer";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseUserId(value: unknown): string | number | null {
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  return null;
}

async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function adminOnlyResponse() {
  return NextResponse.json({ error: "Akses khusus admin" }, { status: 403 });
}

export async function GET(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }
  if (auth.session.role !== "admin") {
    return adminOnlyResponse();
  }

  const { data, error } = await supabaseServer
    .from("users")
    .select("id, username, role")
    .order("username", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function PATCH(request: NextRequest) {
  const auth = authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }
  if (auth.session.role !== "admin") {
    return adminOnlyResponse();
  }

  const payload = await readJson(request);
  const id = isRecord(payload) ? parseUserId(payload.id) : null;
  const newPassword =
    isRecord(payload) && typeof payload.newPassword === "string"
      ? payload.newPassword.trim()
      : "";

  if (!id || newPassword.length < 6) {
    return NextResponse.json(
      { error: "ID akun valid dan password minimal 6 karakter wajib diisi" },
      { status: 400 },
    );
  }

  const { data, error } = await supabaseServer
    .from("users")
    .update({ password: newPassword })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json(
      { error: "Akun tidak ditemukan" },
      { status: 404 },
    );
  }

  return NextResponse.json({ updated: data.id });
}
