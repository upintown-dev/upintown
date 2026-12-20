import { bookingLimits, call, type BookingResult } from "../data/booking";
import type { Locale } from "../data/i18n";
import { emailPattern } from "./contact";

export type BookingRequest = { start: string; name: string; email: string; notes: string; locale: Locale };

const cacheMs = 30_000;
let cached: { at: number; slots: Promise<string[]> } | undefined;

async function fetchSlots(): Promise<string[]> {
  const now = new Date();
  const input = {
    json: {
      isTeamEvent: false,
      usernameList: [call.user],
      eventTypeSlug: call.slug,
      startTime: now.toISOString(),
      endTime: new Date(now.getTime() + call.weeks * 7 * 24 * 3600_000).toISOString(),
      timeZone: call.timeZone,
    },
  };
  const response = await fetch(
    `${call.origin}/api/trpc/slots/getSchedule?input=${encodeURIComponent(JSON.stringify(input))}`,
    { signal: AbortSignal.timeout(10_000) },
  );
  if (!response.ok) throw new Error(`Cal.diy slots ${response.status}`);
  const body = await response.json();
  const days: Record<string, { time: string }[]> | undefined = body?.result?.data?.json?.slots;
  if (!days) throw new Error("Cal.diy slots: unexpected answer");
  return Object.values(days)
    .flat()
    .map((slot) => new Date(slot.time).toISOString())
    .sort();
}

/** Free times for the coming weeks, shared by all visitors for a few seconds. */
export function freeSlots(): Promise<string[]> {
  if (!cached || Date.now() - cached.at > cacheMs) {
    const slots = fetchSlots();
    const entry = { at: Date.now(), slots };
    cached = entry;
    slots.catch(() => {
      if (cached === entry) cached = undefined;
    });
  }
  return cached.slots;
}

export function readBooking(data: unknown): BookingRequest | undefined {
  const values = (data ?? {}) as Record<string, unknown>;
  const get = (key: string) => (typeof values[key] === "string" ? values[key].trim() : "");
  const start = new Date(get("start"));
  const name = get("name").replace(/[\r\n]+/g, " ");
  const email = get("email");
  const notes = get("notes");
  const valid =
    !Number.isNaN(start.getTime()) &&
    name &&
    name.length <= bookingLimits.name &&
    emailPattern.test(email) &&
    email.length <= bookingLimits.email &&
    notes.length <= bookingLimits.notes;
  if (!valid) return undefined;
  return { start: start.toISOString(), name, email, notes, locale: get("locale") === "en" ? "en" : "fr" };
}

export async function bookCall({ start, name, email, notes, locale }: BookingRequest): Promise<BookingResult> {
  if (!(await freeSlots()).includes(start)) return "taken";
  const response = await fetch(`${call.origin}/api/book/event`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventTypeId: call.eventTypeId,
      eventTypeSlug: call.slug,
      user: call.user,
      start,
      end: new Date(new Date(start).getTime() + call.minutes * 60_000).toISOString(),
      timeZone: call.timeZone,
      language: locale,
      metadata: {},
      responses: {
        name,
        email,
        ...(notes && { notes }),
        location: { value: "integrations:jitsi", optionValue: "" },
      },
    }),
    // Cal.diy writes to the calendar and sends the emails before it answers.
    signal: AbortSignal.timeout(25_000),
  });
  cached = undefined;
  if (response.ok) return "booked";
  if (response.status === 409) return "taken";
  // The answer can repeat what the visitor typed, so only the status is logged.
  console.error(`Cal.diy booking ${response.status}`);
  return "failed";
}
