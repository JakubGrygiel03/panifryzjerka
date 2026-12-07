"use client";

import { Phone } from "lucide-react";
import { usePathname } from "next/navigation";
import { t } from "@/lib/i18n";
import { useBookingStore } from "@/store/use-booking-store";
import { useLocaleStore } from "@/store/use-locale-store";

export function MobileBar({ phoneHref }: { phoneHref: string }) {
  const copy = t(useLocaleStore((state) => state.locale));
  const openBooking = useBookingStore((state) => state.openBooking);
  const pathname = usePathname();
  if (pathname.startsWith("/rezerwacja")) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-2 border-t border-ink/10 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
      <a href={phoneHref} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-berry bg-white px-3 py-3 text-center text-sm font-semibold leading-tight text-ink">
        <Phone size={16} className="shrink-0 text-berry" aria-hidden />
        {copy.call}
      </a>
      <button type="button" onClick={() => openBooking()} className="min-h-12 rounded-full bg-berry px-3 py-3 text-center text-sm font-semibold leading-tight text-white">
        {copy.reserve}
      </button>
    </div>
  );
}
