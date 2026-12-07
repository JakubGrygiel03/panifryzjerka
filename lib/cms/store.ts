import { findVariant, SERVICE_CATALOG } from "@/lib/booking/catalog";
import { readJson, saveDocument } from "@/lib/persist/documents";
import type { ServiceGroup } from "@/lib/booking/types";
import { FAQ } from "@/lib/content/guides";
import type { HomeSection } from "@/lib/cms/section-types";
import type { DeviceVisibility } from "@/lib/cms/devices";
import type { ComparisonPair } from "@/lib/cms/showcase-types";
import { DEFAULT_LENGTH_GUIDE, LENGTH_ORDER, type LengthGuide, type LengthGuideItem } from "@/lib/content/length-guide";
import type { OpeningHour, Review, SalonContent, SalonSettings } from "@/lib/content/types";

export type FaqItem = { q: string; a: string; ru?: { q: string; a: string } };
export type PricePatch = { priceCents: number; durationMinutes: number };

type CmsFile = {
  settings?: Partial<SalonSettings>;
  prices?: Record<string, PricePatch>;
  reviews?: Review[];
  faq?: FaqItem[];
  sections?: HomeSection[];
  heroSlides?: string[];
  heroDevices?: Record<string, DeviceVisibility>;
  comparisons?: ComparisonPair[];
  galleryOrder?: string[];
  lengthGuide?: { note?: string; items?: Partial<LengthGuideItem>[]; ru?: { note?: string; items?: Partial<LengthGuideItem>[] } };
};

export async function writeCms(next: CmsFile) {
  await saveDocument("cms", next);
}

export async function readCms(): Promise<CmsFile> {
  const value = await readJson<CmsFile>("cms", {});
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function clamp(value: unknown, min: number, max: number, fallback: number) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function clampDecimal(value: unknown, min: number, max: number, fallback: number) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number * 10) / 10));
}

export async function applyCms(content: SalonContent): Promise<SalonContent> {
  const cms = await readCms();
  const settings = { ...content.settings, ...(cms.settings ?? {}) };
  if (!Array.isArray(settings.openingHours) || settings.openingHours.length === 0) {
    settings.openingHours = content.settings.openingHours;
  }
  settings.googleRating = clampDecimal(settings.googleRating, 0, 5, content.settings.googleRating);
  settings.googleReviewCount = clamp(settings.googleReviewCount, 0, 100000, content.settings.googleReviewCount);
  settings.bookingLeadMinutes = clamp(settings.bookingLeadMinutes, 0, 240, 15);
  settings.noticeEnabled = Boolean(settings.noticeEnabled);
  settings.noticeText = String(settings.noticeText ?? "");
  settings.noticeTextRu = String(settings.noticeTextRu ?? "");
  settings.openingHours = settings.openingHours.map((row) => ({
    day: String(row.day ?? ""),
    hours: String(row.hours ?? ""),
    dayRu: String(row.dayRu ?? ""),
    hoursRu: String(row.hoursRu ?? ""),
  }));
  settings.phone = String(settings.phone || content.settings.phone);

  return {
    ...content,
    settings,
    services: applyPrices(content.services, cms.prices ?? {}).filter((service) => service.category !== "Paznokcie & Rzęsy"),
    reviews: cleanReviews(cms.reviews) ?? content.reviews,
  };
}

export function applyPrices(services: ServiceGroup[], prices: Record<string, PricePatch>): ServiceGroup[] {
  return services.map((group) => ({
    ...group,
    variants: group.variants.map((variant) => {
      const patch = prices[variant.id];
      if (!patch) return variant;
      return {
        ...variant,
        priceCents: clamp(patch.priceCents, 0, 500_000, variant.priceCents),
        durationMinutes: clamp(patch.durationMinutes, 5, 600, variant.durationMinutes),
      };
    }),
  }));
}

function cleanCopy(value: unknown, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

function cleanReviews(reviews: Review[] | undefined): Review[] | null {
  if (!reviews?.length) return null;
  const clean = reviews
    .map((review) => {
      const ru = review.ru;
      const service = cleanCopy(ru?.service, 80);
      const text = cleanCopy(ru?.text, 600);
      return {
        name: cleanCopy(review.name, 80),
        service: cleanCopy(review.service, 80),
        text: cleanCopy(review.text, 600),
        ru: service || text ? { service, text } : undefined,
      };
    })
    .filter((review) => review.name && review.text);
  return clean.length ? clean : null;
}

function textOr(value: unknown, fallback: string, max: number) {
  const text = String(value ?? "").trim().slice(0, max);
  return text || fallback;
}

export async function getLengthGuide(): Promise<LengthGuide> {
  const saved = (await readCms()).lengthGuide;
  const items = LENGTH_ORDER.map((id) => {
    const fallback = DEFAULT_LENGTH_GUIDE.items.find((item) => item.id === id) as LengthGuideItem;
    const row = saved?.items?.find((item) => item?.id === id);
    return {
      id,
      title: textOr(row?.title, fallback.title, 40),
      mark: textOr(row?.mark, fallback.mark, 40),
      hint: textOr(row?.hint, fallback.hint, 180),
    };
  });
  const ruItems = LENGTH_ORDER.map((id) => {
    const row = saved?.ru?.items?.find((item) => item?.id === id);
    return {
      id,
      title: textOr(row?.title, "", 40),
      mark: textOr(row?.mark, "", 40),
      hint: textOr(row?.hint, "", 180),
    };
  });
  const noteRu = textOr(saved?.ru?.note, "", 240);
  const hasRu = Boolean(noteRu || ruItems.some((item) => item.title || item.mark || item.hint));
  return { note: textOr(saved?.note, DEFAULT_LENGTH_GUIDE.note, 240), items, ru: hasRu ? { note: noteRu, items: ruItems } : undefined };
}

export async function getFaqItems(): Promise<FaqItem[]> {
  const saved = (await readCms()).faq;
  if (!saved?.length) return FAQ.map((item) => ({ q: item.q, a: item.a }));
  const clean = saved
    .map((item) => {
      const q = String(item.q ?? "").trim();
      const a = String(item.a ?? "").trim();
      const qRu = String(item.ru?.q ?? "").trim();
      const aRu = String(item.ru?.a ?? "").trim();
      return { q, a, ru: qRu || aRu ? { q: qRu, a: aRu } : undefined };
    })
    .filter((item) => item.q.trim() && item.a.trim());
  return clean.length ? clean : FAQ.map((item) => ({ q: item.q, a: item.a }));
}

export async function findPublishedVariant(variantId: string) {
  const prices = (await readCms()).prices ?? {};
  const match = findVariant(variantId);
  if (!match) return undefined;
  const patch = prices[variantId];
  if (!patch) return match;
  return {
    group: match.group,
    variant: {
      ...match.variant,
      priceCents: clamp(patch.priceCents, 0, 500_000, match.variant.priceCents),
      durationMinutes: clamp(patch.durationMinutes, 5, 600, match.variant.durationMinutes),
    },
  };
}

export async function currentPrices(): Promise<Record<string, PricePatch>> {
  const saved = (await readCms()).prices ?? {};
  const prices: Record<string, PricePatch> = {};
  for (const group of SERVICE_CATALOG) {
    for (const variant of group.variants) {
      const patch = saved[variant.id];
      prices[variant.id] = {
        priceCents: clamp(patch?.priceCents, 0, 500_000, variant.priceCents),
        durationMinutes: clamp(patch?.durationMinutes, 5, 600, variant.durationMinutes),
      };
    }
  }
  return prices;
}

export function phoneHref(display: string) {
  const digits = display.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return `tel:${digits}`;
  if (digits.startsWith("48")) return `tel:+${digits}`;
  return `tel:+48${digits}`;
}

export function openingHoursOr(hours: OpeningHour[] | undefined, fallback: OpeningHour[]) {
  if (!hours?.length) return fallback;
  return hours.map((row) => ({ day: String(row.day ?? ""), hours: String(row.hours ?? "") }));
}
