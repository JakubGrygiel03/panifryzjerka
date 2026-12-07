import { readFile } from "node:fs/promises";
import path from "node:path";
import { createAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ file: string }> }) {
  const { file } = await context.params;
  if (!/^[a-f0-9]{16}\.webp$/.test(file)) {
    return new Response("Nie ma takiego zdjęcia.", { status: 404 });
  }

  const local = path.join(process.cwd(), "public", "salon", "library", file);
  try {
    const bytes = await readFile(local);
    return image(new Uint8Array(bytes));
  } catch {
    // Wgrane zdjęcie jest w bazie, nie na dysku serwera.
  }

  if (!isSupabaseAdminConfigured()) {
    return new Response("Nie ma takiego zdjęcia.", { status: 404 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin.storage.from("salon-library").download(file);
  if (error || !data) return new Response("Nie ma takiego zdjęcia.", { status: 404 });
  return image(new Uint8Array(await data.arrayBuffer()));
}

function image(bytes: Uint8Array) {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return new Response(copy, {
    headers: {
      "content-type": "image/webp",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
