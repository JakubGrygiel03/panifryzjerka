import { applyCms } from "@/lib/cms/store";
import { fallbackContent } from "@/lib/content/fallback";
import type { SalonContent } from "@/lib/content/types";

export async function getSalonContent(): Promise<SalonContent> {
  return applyCms(fallbackContent);
}
