type ApiErrorBody = {
  error?: unknown;
};

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return typeof value === "object" && value !== null && "error" in value;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit | undefined,
  onUnauthorized: () => void,
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: "same-origin",
  });

  if (response.status === 401) {
    onUnauthorized();
    throw new Error("Sesi tidak valid. Silakan masuk kembali.");
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error(`Respons server tidak valid (${response.status})`);
  }

  if (!response.ok) {
    const message =
      isApiErrorBody(result) && typeof result.error === "string"
        ? result.error
        : `Permintaan gagal (${response.status})`;
    throw new Error(message);
  }

  return result as T;
}
