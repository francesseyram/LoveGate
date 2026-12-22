import { Timestamp } from "firebase-admin/firestore";
import { buildTicketRef } from "./search";
import { chapterOf, eventEndsAt, eventSessions } from "./eventShape";
import type { Chapter, EventTheme, SessionDoc } from "./eventShape";
import type { GiftFields } from "./givingInput";

export type OfferingStatus = "pending" | "paid";

/**
 * `offerings/{id}`: one online gift. The id is also the Paystack reference.
 * Independent of events and registrations.
 */
export interface OfferingDoc extends GiftFields {
  currency: "GHS";
  status: OfferingStatus;
  createdAt: Timestamp;
  /** Set only by the server once Paystack confirms the charge. */
  paidAt: Timestamp | null;
  /** Paystack's payment method once paid, e.g. "card" or "mobile_money". */
  channel?: string;
}

export type EventStatus = "draft" | "published";
export type RegistrationStatus = "going" | "checked_in";

/**
 * Stands in for a staff uid on registrations that late-arrival mode checked in
 * by itself. A real uid would claim a volunteer scanned them, which nobody did.
 */
export const AUTO_CHECKIN_ACTOR = "auto:late-arrival";

export interface EventDoc {
  name: string;
  slug: string;
  description: string;
  coverPhotoUrl: string;
  startsAt: Timestamp;
  location?: string;
  /** Map link for the venue, shown wherever the location is. */
  locationUrl?: string;
  status: EventStatus;
  /**
   * The gatherings this one registration covers, when there is more than one.
   * Absent means a single session made of the fields above — see eventShape.ts.
   * When present, `startsAt`/`location` should match the first session: the
   * reminder schedule and anything that predates sessions still read them.
   */
  sessions?: SessionDoc[];
  /** Hosting chapter; absent means "global". */
  chapter?: Chapter;
  /** Visual preset for the shared event page; absent means the default. */
  theme?: EventTheme;
  /**
   * Highlight colour, "#rrggbb", tinting the event page and the staff tools
   * while this event is selected. Absent means the house gold.
   */
  accent?: string;
  /** One short line under the event name on its page, e.g. "The Fire of God". */
  tagline?: string;
  /**
   * Slug of a sister event people can register for from this one's form with
   * a single tick (Fire Night ↔ Sunday Service). Both registrations then share
   * one QR ticket — see registration.ts. Set on both events, pointing at each
   * other.
   */
  companionSlug?: string;
  /**
   * What to put on the event page's map: a Google Maps search, best as a plus
   * code ("MCFP+22R, Kumasi") since campus buildings rarely have addresses.
   * Absent means no map.
   */
  mapQuery?: string;
  /**
   * Pre-filled into the form's School field, still editable, for an event
   * held on one campus where nearly everyone comes from that school.
   */
  schoolDefault?: string;
  reminderSentAt?: Timestamp | null;
  /**
   * Late-arrival mode. While true, `registerForEvent` writes new registrations
   * straight in as `checked_in` — see registration.ts. Absent on every event
   * created before the flag existed, so reads must treat undefined as off.
   */
  autoCheckIn?: boolean;
  autoCheckInSince?: Timestamp | null;
  autoCheckInSetBy?: string | null;
}

export interface RegistrationDoc {
  eventId: string;
  name: string;
  nameLower: string;
  /** Every prefix of every name token (+ ticket ref) — see search.ts. */
  searchPrefixes: string[];
  /** As the attendee typed it, for display and for calling them. */
  phone: string;
  /** Canonical form used for duplicate detection — see phone.ts. */
  phoneKey: string;
  email: string;
  /** No longer collected at registration; empty on anything registered since. */
  dob: string;
  school: string;
  level: string;
  whatsapp: string;
  /**
   * Who invited them, as they typed it. Optional at the form, and absent
   * entirely on anything registered before the field existed, so every read
   * has to tolerate undefined rather than assume an empty string.
   */
  invitedBy?: string;
  qrValue: string;
  status: RegistrationStatus;
  registeredAt: Timestamp;
  checkedInAt: Timestamp | null;
  /**
   * Which staff account performed the check-in, or `AUTO_CHECKIN_ACTOR` when
   * nobody did and late-arrival mode checked them in at registration.
   */
  checkedInBy: string | null;
  /**
   * When a staff member last reverted this person's check-in.
   *
   * Exists so a queued offline scan cannot resurrect a revert. Devices flush
   * their queue whenever they reconnect, and a scan recorded before the revert
   * can reach the server after it — from another phone entirely, which no
   * amount of client-side coordination can prevent. `syncCheckIns` compares
   * against this and drops anything the revert already answered for.
   */
  revertedAt?: Timestamp | null;
  /** Set only after a confirmed reminder send — the per-person idempotency key. */
  remindedAt?: Timestamp | null;
  /** Same, for the after-the-event thank-you blast — see thanks.ts. */
  thankedAt?: Timestamp | null;
  /** "self_checkin" when the row was created at the door, absent when registered normally. */
  source?: string;
  /** Links back to member_db when this row was raised from a member record. */
  memberId?: string;
  /**
   * Set when this registration was made alongside one for a companion event
   * and reuses that one's QR ticket: the id of the registration the ticket
   * was issued for. The ticket ref people see (and search by) comes from it,
   * so a single printed ref finds them at both events.
   */
  ticketOf?: string;
}

/** Wire-format sent to the client: Firestore Timestamps become ISO strings. */
export interface EventDTO {
  id: string;
  name: string;
  slug: string;
  description: string;
  coverPhotoUrl: string;
  startsAt: string;
  location?: string;
  locationUrl?: string;
  status: EventStatus;
  /** Always at least one; a single-session event gets one built from the fields above. */
  sessions: SessionDTO[];
  /** When the last session starts — what decides whether the event is still open. */
  endsAt: string;
  chapter: Chapter;
  theme?: EventTheme;
  accent?: string;
  tagline?: string;
  companionSlug?: string;
  mapQuery?: string;
  schoolDefault?: string;
}

export interface SessionDTO {
  name: string;
  startsAt: string;
  location?: string;
  locationUrl?: string;
}

export interface RegistrationDTO {
  id: string;
  eventId: string;
  name: string;
  phone: string;
  email: string;
  dob: string;
  school: string;
  level: string;
  whatsapp: string;
  invitedBy: string;
  qrValue: string;
  status: RegistrationStatus;
  registeredAt: string;
  checkedInAt: string | null;
}

/**
 * What staff tooling is allowed to see. The check-in desk needs to identify a
 * person and act on them — it does not need their date of birth, phone number,
 * school, or ticket QR payload, so none of that crosses the wire. Keeps a
 * compromised volunteer login from being a dump of the attendee database.
 */
export interface RegistrationSummaryDTO {
  id: string;
  eventId: string;
  name: string;
  email: string;
  ticketRef: string;
  status: RegistrationStatus;
  checkedInAt: string | null;
}

/** The ref printed on this person's ticket, which a shared ticket takes from its first registration. */
export function ticketRefOf(id: string, doc: Pick<RegistrationDoc, "ticketOf">): string {
  return buildTicketRef(doc.ticketOf ?? id);
}

export function registrationToSummary(id: string, doc: RegistrationDoc): RegistrationSummaryDTO {
  return {
    id,
    eventId: doc.eventId,
    name: doc.name,
    email: doc.email,
    ticketRef: ticketRefOf(id, doc),
    status: doc.status,
    checkedInAt: doc.checkedInAt ? doc.checkedInAt.toDate().toISOString() : null,
  };
}

export function eventToDTO(id: string, doc: EventDoc): EventDTO {
  return {
    id,
    name: doc.name,
    slug: doc.slug,
    description: doc.description,
    coverPhotoUrl: doc.coverPhotoUrl,
    startsAt: doc.startsAt.toDate().toISOString(),
    location: doc.location,
    locationUrl: doc.locationUrl,
    status: doc.status,
    sessions: eventSessions(doc).map((session) => ({
      name: session.name,
      startsAt: session.startsAt.toDate().toISOString(),
      location: session.location,
      locationUrl: session.locationUrl,
    })),
    endsAt: eventEndsAt(doc).toDate().toISOString(),
    chapter: chapterOf(doc.chapter),
    theme: doc.theme,
    accent: doc.accent,
    tagline: doc.tagline,
    companionSlug: doc.companionSlug,
    mapQuery: doc.mapQuery,
    schoolDefault: doc.schoolDefault,
  };
}

export function registrationToDTO(id: string, doc: RegistrationDoc): RegistrationDTO {
  return {
    id,
    eventId: doc.eventId,
    name: doc.name,
    phone: doc.phone,
    email: doc.email,
    dob: doc.dob,
    school: doc.school,
    level: doc.level,
    whatsapp: doc.whatsapp,
    invitedBy: doc.invitedBy ?? "",
    qrValue: doc.qrValue,
    status: doc.status,
    registeredAt: doc.registeredAt.toDate().toISOString(),
    checkedInAt: doc.checkedInAt ? doc.checkedInAt.toDate().toISOString() : null,
  };
}
