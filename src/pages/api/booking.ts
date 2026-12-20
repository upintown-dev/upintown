import type { APIRoute } from "astro";
import type { BookingResult } from "../../data/booking";
import { bookCall, freeSlots, readBooking } from "../../lib/booking";
import { clientIp, isOverSendLimit, isRateLimited } from "../../lib/contact";

export const prerender = false;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
const statuses: Record<BookingResult, number> = { booked: 200, taken: 409, invalid: 400, limited: 429, failed: 502 };
const answer = (result: BookingResult) => json({ result }, statuses[result]);

export const GET: APIRoute = async () => {
  try {
    return json({ slots: await freeSlots() });
  } catch (error) {
    console.error(error);
    return json({ slots: null }, 502);
  }
};

export const POST: APIRoute = async ({ request, clientAddress }) => {
  // Another site cannot send JSON here without a CORS preflight, which is never answered.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return answer("invalid");
  const data = await request.json().catch(() => null);
  // Filled in by robots only, like the contact form: they get the same answer as a person.
  if (data?.fax) return answer("booked");
  const booking = readBooking(data);
  if (!booking) return answer("invalid");
  if (isRateLimited(clientIp(request, clientAddress)) || isOverSendLimit()) return answer("limited");
  try {
    return answer(await bookCall(booking));
  } catch (error) {
    console.error(error);
    return answer("failed");
  }
};
