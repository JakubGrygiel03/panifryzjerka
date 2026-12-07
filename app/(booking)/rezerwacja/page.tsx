import type { Metadata } from "next";
import { BookingPage } from "@/components/booking/booking-page";
import { presentLengthGuide } from "@/lib/cms/present";
import { getLengthGuide } from "@/lib/cms/store";
import { getSalonContent } from "@/lib/content/get-salon-content";
import { getRequestLocale } from "@/lib/request-locale";

export const metadata: Metadata = { title: "Rezerwacja" };

export default async function ReservationPage() {
  const [content, locale] = await Promise.all([getSalonContent(), getRequestLocale()]);
  return (
    <section className="mx-auto flex h-[calc(100dvh-8.5rem)] max-w-3xl flex-col px-4 pt-4 md:h-[calc(100dvh-6.5rem)] md:py-6">
      <h1 className="mb-3 shrink-0 font-display text-3xl md:mb-4 md:text-4xl">Rezerwacja online</h1>
      <div className="min-h-0 flex-1">
        <BookingPage services={content.services} lengthGuide={presentLengthGuide(await getLengthGuide(), locale)} />
      </div>
    </section>
  );
}
