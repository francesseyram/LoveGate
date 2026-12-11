import type { EventSession, Registration } from "@/lib/types";
import { isChristmasSeason } from "@/lib/season";
import { Bow } from "./ChristmasField";

/** Same stops as ChristmasField's `xmas-velvet`, as CSS for a plain div. */
const VELVET =
  "linear-gradient(90deg,#7E1830,#C8922A 12%,#A3203A 20%,#C9324C 50%,#A3203A 80%,#C8922A 88%,#7E1830)";
const BULBS = ["#E2AE45", "#C9324C", "#2B7352", "#F3E3B5"];

/** The tear line as a strand of fairy lights. Still, not twinkling: it's on the ticket. */
function LightsStrand() {
  return (
    <svg viewBox="0 0 300 16" preserveAspectRatio="none" className="block h-4 w-full" aria-hidden>
      <path d="M0 4 Q 12.5 10 25 4 T 50 4 T 75 4 T 100 4 T 125 4 T 150 4 T 175 4 T 200 4 T 225 4 T 250 4 T 275 4 T 300 4" fill="none" stroke="#1F5C42" strokeOpacity="0.45" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      {Array.from({ length: 12 }, (_, i) => (
        <ellipse key={i} cx={12.5 + i * 25} cy="10.5" rx="2.6" ry="3.6" fill={BULBS[i % BULBS.length]} />
      ))}
    </svg>
  );
}

function formatEventDate(iso?: string): string | undefined {
  if (!iso) return undefined;
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatEventTime(iso?: string): string | undefined {
  if (!iso) return undefined;
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="mt-0.5 shrink-0">
      <rect x="3" y="5" width="18" height="16" rx="2" stroke="#B0801F" strokeWidth="1.7" />
      <path d="M3 9H21M8 3V6M16 3V6" stroke="#B0801F" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="mt-0.5 shrink-0">
      <path
        d="M12 21C12 21 19 14.5 19 9.5C19 5.36 15.64 2 12 2C8.36 2 5 5.36 5 9.5C5 14.5 12 21 12 21Z"
        stroke="#B0801F"
        strokeWidth="1.7"
      />
      <circle cx="12" cy="9.5" r="2.4" stroke="#B0801F" strokeWidth="1.7" />
    </svg>
  );
}

/**
 * The ticket.
 *
 * This is the one thing the whole product exists to hand over, and it is almost
 * never looked at on a desktop — it is held up on a phone, in a dim hall, to a
 * volunteer with a scanner. So it is sized for that: the card takes the full
 * width it is given, and the code scales with it up to a comfortable maximum
 * rather than sitting at one fixed size everywhere.
 *
 * The brightness line at the bottom is the one piece of copy here that isn't
 * about the event. A code rendered on a screen dimmed for a dark room is how a
 * scan actually fails at this door, and the moment someone is looking straight
 * at the ticket is the moment to say so.
 *
 * The ticket "paper" is always cream, whatever the event's theme — real
 * tickets have their own stock regardless of what venue they're for. Only
 * the header band (and the notch color, so the punch-outs read correctly
 * against whichever card this sits inside) follow the theme.
 */
export function QRTicket({
  theme = "neutral",
  registration,
  qrImage,
  eventName,
  eventStartsAt,
  eventLocation,
  eventLocationUrl,
  sessions,
}: {
  theme?: "neutral" | "revive";
  registration: Registration;
  qrImage: string;
  eventName: string;
  eventStartsAt?: string;
  eventLocation?: string;
  eventLocationUrl?: string;
  /** When there's more than one, listed in place of the single date and venue. */
  sessions?: EventSession[];
}) {
  const ticketRef = `LG-${registration.id.slice(-6).toUpperCase()}`;
  const eventDate = formatEventDate(eventStartsAt);
  const eventTime = formatEventTime(eventStartsAt);
  const isRevive = theme === "revive";
  const notchBg = isRevive ? "bg-[#170807]" : "bg-white";
  // Rendered only after registering, so reading the clock here can't mismatch hydration.
  const festive = isChristmasSeason();

  return (
    <div className="w-full max-w-[420px] overflow-hidden rounded-2xl border border-charcoal/10 bg-cream text-charcoal shadow-[0_25px_50px_-20px_rgba(0,0,0,0.5)]">
      {festive ? (
        // Wrapped like a present: pine paper, a velvet ribbon and a bow, a dusting of snow.
        <div
          className="relative bg-[radial-gradient(circle,rgba(255,255,255,0.22)_1px,transparent_1.6px),radial-gradient(circle,rgba(255,255,255,0.14)_1px,transparent_1.6px),linear-gradient(160deg,#1F5C42,#123526)] bg-[length:26px_26px,19px_19px,auto] bg-[position:0_0,9px_11px,0_0] py-4 pr-20 pl-5 text-cream sm:pl-6"
        >
          <span aria-hidden className="absolute inset-y-0 right-8 w-4" style={{ background: VELVET }} />
          <svg aria-hidden viewBox="-52 -26 104 66" className="absolute top-1/2 right-10 w-16 translate-x-1/2 -translate-y-[40%]">
            <Bow />
          </svg>
          <div className="text-[11px] font-bold tracking-[0.16em] text-[#E2AE45] uppercase">E-Ticket</div>
          <div className="mt-0.5 truncate text-xl font-bold">{eventName}</div>
        </div>
      ) : (
      <div
        className={
          isRevive
            ? "bg-[linear-gradient(135deg,#D9A441,#B23A48)] px-5 py-4 text-[#1A0D0A] sm:px-6"
            : "bg-coral px-5 py-4 text-cream sm:px-6"
        }
      >
        <div className="text-[11px] font-bold tracking-[0.16em] uppercase opacity-80">E-Ticket</div>
        <div className="mt-0.5 truncate text-xl font-bold">{eventName}</div>
      </div>
      )}

      <div className="px-5 pt-5 pb-6 sm:px-6">
        <div className="text-[11px] font-semibold tracking-[0.12em] text-charcoal/45 uppercase">
          Admit one
        </div>
        <div className="mt-1 text-[26px] leading-tight font-bold text-charcoal">
          {registration.name}
        </div>

        {sessions && sessions.length > 1 ? (
          <ul className="mt-4 flex flex-col gap-3 text-[15px] text-charcoal/70">
            {sessions.map((session) => (
              <li key={`${session.name}-${session.startsAt}`} className="flex items-start gap-2.5">
                <CalendarIcon />
                <span>
                  <span className="font-semibold text-charcoal">{session.name}</span>
                  <br />
                  {formatEventDate(session.startsAt)} · {formatEventTime(session.startsAt)}
                  {session.location && (
                    <>
                      <br />
                      {session.locationUrl ? (
                        <a
                          href={session.locationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded underline decoration-charcoal/25 underline-offset-2 transition hover:text-charcoal hover:decoration-charcoal/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
                        >
                          {session.location}
                        </a>
                      ) : (
                        session.location
                      )}
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
        <div className="mt-4 flex flex-col gap-2.5 text-[15px] text-charcoal/70">
          {eventDate && (
            <div className="flex items-start gap-2.5">
              <CalendarIcon />
              <span>
                {eventDate}
                {eventTime ? ` · ${eventTime}` : ""}
              </span>
            </div>
          )}
          {eventLocation && (
            <div className="flex items-start gap-2.5">
              <PinIcon />
              {eventLocationUrl ? (
                <a
                  href={eventLocationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded underline decoration-charcoal/25 underline-offset-2 transition hover:text-charcoal hover:decoration-charcoal/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
                >
                  {eventLocation}
                  <span className="ml-1.5 font-semibold whitespace-nowrap text-[#B0801F]">
                    Map ↗
                  </span>
                </a>
              ) : (
                <span>{eventLocation}</span>
              )}
            </div>
          )}
        </div>
        )}
      </div>

      <div className="relative px-5 sm:px-6">
        {festive ? (
          <div className="-translate-y-1">
            <LightsStrand />
          </div>
        ) : (
          <div className="h-0 border-t-2 border-dashed border-charcoal/20" />
        )}
        <span
          className={`absolute top-0 -left-2.5 h-5 w-5 -translate-y-1/2 rounded-full ${notchBg}`}
        />
        <span
          className={`absolute top-0 -right-2.5 h-5 w-5 -translate-y-1/2 rounded-full ${notchBg}`}
        />
      </div>

      <div className="flex flex-col items-center px-5 pt-6 pb-6 sm:px-6">
        {/* Grows with the card instead of sitting at one size: on a phone this
            is the difference between a scanner catching it on the first pass
            and the person in the queue being asked to hold still. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={qrImage}
          alt={`QR ticket ${ticketRef}`}
          className={`aspect-square w-full max-w-[248px] rounded-xl border bg-white p-3 ${
            festive ? "border-[#E2AE45]/60 ring-4 ring-[#E2AE45]/15" : "border-charcoal/10"
          }`}
        />
        <div className="mt-4 text-[17px] font-bold tracking-[0.18em] text-charcoal tabular-nums">
          {ticketRef}
        </div>
        <div className="mt-1 text-[11px] tracking-[0.12em] text-charcoal/40 uppercase">
          Scan at entrance
        </div>

        <p className="mt-5 w-full border-t border-charcoal/10 pt-4 text-center text-[12.5px] leading-relaxed text-charcoal/45">
          Turn your screen brightness up before you reach the door.
        </p>
        {festive && (
          <p className="mt-2 text-center text-[12.5px] font-semibold text-[#1F5C42]">Merry Christmas from Love Inc.</p>
        )}
      </div>
    </div>
  );
}
