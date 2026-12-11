/**
 * Puts Homecoming 2026 into the *emulator*, so a local setup opens on the
 * featured event rather than the empty state. The real event is made in
 * /admin/events; this only mirrors it for local work.
 *
 * Usage, with `npm run serve` already running in backend/functions:
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node scripts/seedHomecoming.js
 *
 * Also sets any local Revive (from seedDemo.js) to draft: Revive is retired,
 * and the homepage features whichever published event comes next.
 */
const admin = require("firebase-admin");

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  console.error(
    "Refusing to run: FIRESTORE_EMULATOR_HOST is not set, so this would write to the real project.\n" +
      "Run it as: FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node scripts/seedHomecoming.js"
  );
  process.exit(1);
}

admin.initializeApp({ projectId: "loveinc-ticketting" });
const db = admin.firestore();
const { Timestamp } = admin.firestore;

async function main() {
  await db.doc("events/homecoming-2026").set({
    name: "Homecoming 2026",
    slug: "homecoming-2026",
    tagline: "Thanksgiving Service",
    description: "A Thanksgiving service with guest artists, to close the year together.",
    coverPhotoUrl: "",
    startsAt: Timestamp.fromDate(new Date("2026-12-23T10:00:00Z")),
    location: "[Venue TBC]",
    status: "published",
    chapter: "global",
    theme: "christmas",
    accent: "#E2AE45",
    createdAt: Timestamp.now(),
  });
  console.log("Seeded Homecoming 2026 → http://localhost:3000/events/homecoming-2026");

  const revive = await db.collection("events").where("slug", "==", "revive").get();
  for (const doc of revive.docs) await doc.ref.update({ status: "draft" });
  if (!revive.empty) console.log(`Set ${revive.size} Revive event(s) to draft.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
