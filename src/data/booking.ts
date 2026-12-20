import type { Localized } from "./i18n";

/** The discovery call in Cal.diy, UpInTown's own booking tool. The site shows its free times and books through it. */
export const call = {
  origin: "https://cal.upintown.dev",
  user: "rvph",
  slug: "appel-decouverte",
  eventTypeId: 2,
  minutes: 30,
  timeZone: "Europe/Brussels",
  weeks: 4,
} as const;

export const bookingLimits = { name: 100, email: 254, notes: 1000 } as const;

export type BookingResult = "booked" | "taken" | "invalid" | "limited" | "failed";

export const bookingText = {
  title: { fr: "Choisissez un moment.", en: "Pick a time." },
  intro: {
    fr: `Un appel vidéo gratuit de ${call.minutes} minutes, sans engagement.`,
    en: `A free ${call.minutes}-minute video call, without commitment.`,
  },
  loading: { fr: "Recherche des moments libres…", en: "Looking for free times…" },
  previous: { fr: "Semaine précédente", en: "Previous week" },
  next: { fr: "Semaine suivante", en: "Next week" },
  days: { fr: "Jour", en: "Day" },
  times: { fr: "Heure", en: "Time" },
  morning: { fr: "Matin", en: "Morning" },
  afternoon: { fr: "Après-midi", en: "Afternoon" },
  emptyWeek: { fr: "Aucun moment libre cette semaine-là.", en: "No free time that week." },
  zone: { fr: "Heures de Bruxelles.", en: "Brussels time." },
  notes: { fr: "Votre activité ou votre projet", en: "Your business or project" },
  notesPlaceholder: {
    fr: "Quelques mots pour préparer l'appel.",
    en: "A few words to prepare the call.",
  },
  submit: { fr: "Réserver l'appel", en: "Book the call" },
  booking: {
    fr: "Réservation en cours, cela prend quelques secondes…",
    en: "Booking your call, this takes a few seconds…",
  },
  change: { fr: "Changer", en: "Change" },
  chosen: { fr: "Votre appel", en: "Your call" },
  bookedTitle: { fr: "Appel réservé.", en: "Call booked." },
  booked: {
    fr: "L'invitation et le lien vidéo arrivent par e-mail. Vous pourrez y déplacer ou annuler l'appel.",
    en: "The invitation and the video link are on their way by email. You can move or cancel the call from there.",
  },
  unavailable: {
    fr: "Les moments libres ne s'affichent pas pour l'instant. Écrivez un message, nous fixerons l'appel ensemble.",
    en: "Free times cannot be shown right now. Send a message and we will set the call together.",
  },
  noScript: {
    fr: "L'agenda a besoin de JavaScript. Vous pouvez aussi écrire un message.",
    en: "The calendar needs JavaScript. You can also send a message.",
  },
  taken: {
    fr: "Ce moment vient d'être pris. Choisissez-en un autre.",
    en: "This time has just been taken. Please pick another one.",
  },
  invalid: {
    fr: "Vérifiez votre nom et votre adresse e-mail.",
    en: "Please check your name and email address.",
  },
  limited: {
    fr: "Trop d'essais depuis cette connexion. Écrivez un message ou réessayez plus tard.",
    en: "Too many attempts from this connection. Send a message or try again later.",
  },
  failed: {
    fr: "L'appel n'a pas pu être confirmé. Si vous n'avez pas reçu d'e-mail, écrivez un message.",
    en: "The call could not be confirmed. If you received no email, please send a message.",
  },
} as const satisfies Record<string, Localized>;
