"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { BookingConfirmation } from "@/lib/booking/types";
import { formatWarsawDate, formatWarsawTime } from "@/lib/utils";
import { useLocaleStore } from "@/store/use-locale-store";

export default function SuccessPage() {
  const locale = useLocaleStore((state) => state.locale);
  const ru = locale === "RU";
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const raw = sessionStorage.getItem("pf-confirmation");
    if (raw) {
      try {
        setConfirmation(JSON.parse(raw) as BookingConfirmation);
      } catch {
        sessionStorage.removeItem("pf-confirmation");
      }
    }
    setReady(true);
  }, []);

  if (!ready) return null;

  if (!confirmation) {
    return (
      <section className="mx-auto max-w-xl px-4 py-16">
        <h1 className="font-display text-4xl">{ru ? "Нет свежей записи" : "Nie ma tu wizyty"}</h1>
        <p className="mt-4 text-base leading-7 text-ink/80">
          {ru
            ? "В этой вкладке нет только что сохранённой записи. Можно выбрать время заново."
            : "W tej karcie przeglądarki nie ma właśnie zapisanej wizyty. Możesz wybrać termin od nowa."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/rezerwacja" className="rounded-full bg-berry px-5 py-3 text-sm font-semibold text-white">
            {ru ? "Записаться" : "Umów wizytę"}
          </Link>
          <Link href="/" className="rounded-full bg-white px-5 py-3 text-sm font-semibold text-ink ring-1 ring-ink/10">
            {ru ? "На главную" : "Wróć na stronę"}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-xl px-4 py-16">
      <h1 className="font-display text-4xl">{ru ? "Визит записан" : "Wizyta zapisana"}</h1>
      <p className="mt-4">
        {confirmation.serviceName} · {confirmation.staffName}
      </p>
      <p className="text-mauve">
        {formatWarsawDate(confirmation.startsAt)} · {formatWarsawTime(confirmation.startsAt)}
      </p>
      <p className="mt-2">{ru ? "Гданьск, ул. Скарпова 24" : "Gdańsk, ul. Skarpowa 24"}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <a href={confirmation.googleCalendarUrl} className="inline-block rounded-full bg-berry px-4 py-2 text-sm font-semibold text-white">
          {ru ? "Добавить в Google Календарь" : "Dodaj do Kalendarza Google"}
        </a>
        <Link href="/" className="inline-block rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink ring-1 ring-ink/10">
          {ru ? "На главную" : "Wróć na stronę"}
        </Link>
      </div>
    </section>
  );
}
