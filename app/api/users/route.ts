import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/api-auth";
import { getUserKelompokId } from "@/lib/session";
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

function isInstructor(role: unknown): role is string {
  return typeof role === "string" && role.startsWith("instruktur");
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
  const auth = await authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }
  if (auth.session.role !== "admin") {
    return adminOnlyResponse();
  }

  const { data, error } = await supabaseServer
    .from("users")
    .select("id, username, role, kelompok_id")
    .order("username", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    (data ?? []).map((user) => ({
      id: user.id,
      username: user.username,
      role: user.role,
      kelompok_id: getUserKelompokId(user),
    })),
  );
}

export async function PATCH(request: NextRequest) {
  const auth = await authenticateRequest(request);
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

export async function PUT(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.authenticated) {
    return auth.response;
  }
  if (auth.session.role !== "admin") {
    return adminOnlyResponse();
  }

  const payload = await readJson(request);
  if (!isRecord(payload)) {
    return NextResponse.json(
      { error: "Request body tidak valid" },
      { status: 400 },
    );
  }

  const userId = parseUserId(payload.userId);
  const targetKelompokId =
    typeof payload.targetKelompokId === "number" &&
    Number.isSafeInteger(payload.targetKelompokId) &&
    payload.targetKelompokId > 0
      ? payload.targetKelompokId
      : typeof payload.targetKelompokId === "string" &&
          /^\d+$/.test(payload.targetKelompokId)
        ? Number(payload.targetKelompokId)
        : null;
  if (
    !userId ||
    !targetKelompokId ||
    !Number.isSafeInteger(targetKelompokId) ||
    ("swapWithExisting" in payload &&
      typeof payload.swapWithExisting !== "boolean")
  ) {
    return NextResponse.json(
      { error: "Akun, kelompok tujuan, atau opsi tukar tidak valid" },
      { status: 400 },
    );
  }

  const { data: accounts, error: accountsError } = await supabaseServer
    .from("users")
    .select("id, role, kelompok_id");
  if (accountsError) {
    return NextResponse.json({ error: accountsError.message }, { status: 500 });
  }

  const targetAccount = (accounts ?? []).find(
    (account) => String(account.id) === String(userId),
  );
  if (!targetAccount || !isInstructor(targetAccount.role)) {
    return NextResponse.json(
      { error: "Akun instruktur tidak ditemukan" },
      { status: 404 },
    );
  }

  const { data: targetGroup, error: groupError } = await supabaseServer
    .from("tb_kelompok")
    .select("id_kelompok")
    .eq("id_kelompok", targetKelompokId)
    .maybeSingle();
  if (groupError) {
    return NextResponse.json({ error: groupError.message }, { status: 500 });
  }
  if (!targetGroup) {
    return NextResponse.json(
      { error: "Kelompok tujuan tidak ditemukan" },
      { status: 404 },
    );
  }

  const currentKelompokId = getUserKelompokId(targetAccount);
  const occupants = (accounts ?? []).filter(
    (account) =>
      String(account.id) !== String(userId) &&
      isInstructor(account.role) &&
      getUserKelompokId(account) === targetKelompokId,
  );
  if (payload.swapWithExisting === true && occupants.length > 1) {
    return NextResponse.json(
      { error: "Kelompok tujuan memiliki lebih dari satu instruktur" },
      { status: 409 },
    );
  }

  const occupant = payload.swapWithExisting === true ? occupants[0] : undefined;
  if (
    occupant &&
    currentKelompokId === targetKelompokId
  ) {
    return NextResponse.json(
      { error: "Instruktur sudah berada di kelompok tujuan" },
      { status: 400 },
    );
  }

  const { error: updateTargetError } = await supabaseServer
    .from("users")
    .update({ kelompok_id: targetKelompokId })
    .eq("id", userId);
  if (updateTargetError) {
    return NextResponse.json(
      { error: updateTargetError.message },
      { status: 500 },
    );
  }

  if (occupant) {
    const { error: swapError } = await supabaseServer
      .from("users")
      .update({ kelompok_id: currentKelompokId })
      .eq("id", occupant.id);
    if (swapError) {
      const { error: rollbackError } = await supabaseServer
        .from("users")
        .update({ kelompok_id: currentKelompokId })
        .eq("id", userId);
      return NextResponse.json(
        {
          error: rollbackError
            ? `${swapError.message}; rollback gagal: ${rollbackError.message}`
            : swapError.message,
        },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({
    userId,
    kelompok_id: targetKelompokId,
    swappedWith: occupant?.id ?? null,
  });
}
