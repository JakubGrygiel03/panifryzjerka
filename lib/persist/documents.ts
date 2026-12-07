import { cache } from "react";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { createAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase/admin";

function fileFor(key: string) {
  if (!/^[a-z0-9-]{1,40}$/.test(key)) throw new Error("Zły klucz dokumentu.");
  return path.join(process.cwd(), "data", `${key}.json`);
}

async function readLocal(key: string): Promise<unknown | null> {
  try {
    const raw = (await readFile(fileFor(key), "utf8")).replace(/^\uFEFF/, "").trim();
    if (!raw) return null;
    return JSON.parse(raw) as unknown;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function writeLocal(key: string, value: unknown) {
  const file = fileFor(key);
  await mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  await writeFile(temp, JSON.stringify(value, null, 2), "utf8");
  await rename(temp, file);
}

const loadDocument = cache(async (key: string): Promise<unknown | null> => {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminClient();
    const { data, error } = await admin.from("app_documents").select("value").eq("key", key).maybeSingle();
    if (error) throw new Error("Nie udało się odczytać danych salonu.");
    return data?.value ?? null;
  }
  return readLocal(key);
});

export async function readJson<T>(key: string, fallback: T): Promise<T> {
  const value = await loadDocument(key);
  if (value == null) return fallback;
  return value as T;
}

export async function saveDocument(key: string, value: unknown) {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminClient();
    const { error } = await admin.from("app_documents").upsert(
      { key, value, updated_at: new Date().toISOString() },
      { onConflict: "key" },
    );
    if (error) throw new Error("Nie udało się zapisać danych salonu.");
    return;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Zapis wymaga konfiguracji Supabase.");
  }
  await writeLocal(key, value);
}
