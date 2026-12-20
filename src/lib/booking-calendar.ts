import type { BookingResult } from "../data/booking";
import { track } from "./analytics";

const dayMs = 24 * 3600_000;

/** Runs the booking calendar of components/Booking.astro. Days are handled as "YYYY-MM-DD" in the call's time zone. */
export function setUpBooking(root: HTMLElement): void {
  const find = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const { lang, zone: timeZone, locale } = root.dataset as Record<string, string>;
  const minutes = Number(root.dataset.minutes);
  const messages: Record<string, string> = JSON.parse(root.dataset.messages!);

  const picker = find("picker");
  const previous = find<HTMLButtonElement>("previous");
  const next = find<HTMLButtonElement>("next");
  const status = find("status");
  const calendar = find("calendar");
  const days = find("days");
  const times = find("times");
  const details = find<HTMLFormElement>("details");
  const error = find("error");
  const progress = find("progress");
  const book = find<HTMLButtonElement>("book");

  const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const time = new Intl.DateTimeFormat(lang, { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const hour = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" });
  const longDay = new Intl.DateTimeFormat(lang, { timeZone, weekday: "long", day: "numeric", month: "long" });
  // Calendar days carry no time, so they are written and read in UTC.
  const utc = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, { timeZone: "UTC", ...options });
  const weekday = utc({ weekday: "short" });
  const monthName = utc({ month: "long" });
  const month = utc({ month: "long", year: "numeric" });

  const addDays = (day: string, count: number) => new Date(Date.parse(day) + count * dayMs).toISOString().slice(0, 10);
  const mondayOf = (day: string) => addDays(day, -((new Date(day).getUTCDay() + 6) % 7));
  const say = (slot: string) => {
    const start = new Date(slot);
    const end = new Date(start.getTime() + minutes * 60_000);
    const text = `${longDay.format(start)}, ${time.format(start)} – ${time.format(end)}`;
    return text.charAt(0).toLocaleUpperCase() + text.slice(1);
  };

  let byDay = new Map<string, string[]>();
  let weeks: string[] = [];
  let week = 0;
  let day = "";
  let chosen = "";

  const clone = (name: string) =>
    find<HTMLTemplateElement>(name).content.firstElementChild!.cloneNode(true) as HTMLButtonElement;

  function showTimes() {
    for (const button of days.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.day === day));
    }
    const slots = byDay.get(day) ?? [];
    for (const part of times.querySelectorAll<HTMLElement>("[data-part]")) {
      const inPart = slots.filter(
        (slot) => Number(hour.format(new Date(slot))) < 12 === (part.dataset.part === "morning"),
      );
      part.hidden = !inPart.length;
      part.querySelector("[data-slots]")!.replaceChildren(
        ...inPart.map((slot) => {
          const button = clone("slot-template");
          button.textContent = time.format(new Date(slot));
          button.addEventListener("click", () => choose(slot));
          return button;
        }),
      );
    }
  }

  function showWeek() {
    const monday = weeks[week];
    const all = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
    // Saturday and Sunday only appear when a call can be booked then.
    const shown = all.filter((date, index) => index < 5 || byDay.has(date));
    days.replaceChildren(
      ...shown.map((date) => {
        const button = clone("day-template");
        const value = new Date(date);
        button.dataset.day = date;
        button.disabled = !byDay.has(date);
        button.querySelector("[data-weekday]")!.textContent = weekday.format(value);
        button.querySelector("[data-number]")!.textContent = String(value.getUTCDate());
        button.querySelector("[data-in-month]")!.textContent = monthName.format(value);
        button.addEventListener("click", () => {
          day = date;
          showTimes();
        });
        return button;
      }),
    );
    const first = shown.find((date) => byDay.has(date));
    const title = month.format(new Date(first ?? monday));
    find("month").textContent = title.charAt(0).toLocaleUpperCase() + title.slice(1);
    find("empty").hidden = Boolean(first);
    previous.disabled = week === 0;
    next.disabled = week === weeks.length - 1;
    if (!byDay.has(day) || !shown.includes(day)) day = first ?? "";
    showTimes();
  }

  async function load(message = "") {
    let slots: string[] | null = null;
    try {
      const response = await fetch("/api/booking");
      if (response.ok) ({ slots } = await response.json());
    } catch {}
    const ready = Boolean(slots?.length);
    status.textContent = ready ? message : messages.unavailable;
    status.hidden = ready && !message;
    calendar.hidden = !ready;
    if (!slots?.length) return;

    byDay = new Map();
    for (const slot of slots) {
      const date = isoDay.format(new Date(slot));
      byDay.set(date, [...(byDay.get(date) ?? []), slot]);
    }
    const dates = [...byDay.keys()];
    const last = mondayOf(dates[dates.length - 1]);
    const shownWeek = weeks[week];
    weeks = [];
    for (let monday = mondayOf(dates[0]); monday <= last; monday = addDays(monday, 7)) weeks.push(monday);
    week = Math.max(0, weeks.indexOf(shownWeek));
    showWeek();
  }

  function choose(slot: string) {
    chosen = slot;
    find("chosen").textContent = say(slot);
    error.hidden = true;
    picker.hidden = true;
    details.hidden = false;
    find("chosen").focus();
    track("call_time_chosen");
  }

  function backToPicker() {
    details.hidden = true;
    picker.hidden = false;
    days.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  }

  function showError(result: BookingResult) {
    error.textContent = messages[result] ?? messages.failed;
    error.hidden = false;
    track("call_booking_error", { error_type: result });
  }

  previous.addEventListener("click", () => {
    week -= 1;
    showWeek();
  });
  next.addEventListener("click", () => {
    week += 1;
    showWeek();
  });
  find("change").addEventListener("click", backToPicker);

  details.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (book.disabled) return;
    error.hidden = true;
    const fields = [...details.querySelectorAll<HTMLInputElement>("[required]")];
    for (const field of fields) {
      if (field.value.trim() && field.checkValidity()) field.removeAttribute("aria-invalid");
      else field.setAttribute("aria-invalid", "true");
    }
    const wrong = fields.find((field) => field.hasAttribute("aria-invalid"));
    if (wrong) {
      showError("invalid");
      wrong.focus();
      return;
    }

    book.disabled = true;
    book.setAttribute("aria-busy", "true");
    progress.textContent = messages.booking;
    let result: BookingResult = "failed";
    try {
      const response = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(new FormData(details)), start: chosen, locale }),
      });
      ({ result } = await response.json());
    } catch {}
    book.disabled = false;
    book.removeAttribute("aria-busy");
    progress.textContent = "";

    if (result === "booked") {
      details.hidden = true;
      find("booked-when").textContent = say(chosen);
      find("booked").hidden = false;
      find("booked-title").focus();
      track("call_booked");
    } else if (result === "taken") {
      track("call_booking_error", { error_type: result });
      await load(messages.taken);
      backToPicker();
    } else showError(result);
  });

  load();
}
