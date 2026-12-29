# CampusFlow Demo Script (2–5 min)

Provision demo accounts privately; do not store or share a common password in the repository.
Scripts that sign in require `DEMO_PASSWORD` in the local environment. Disable these public
demo accounts or securely rotate their credentials before production.

Demo accounts: `student@demo.test`, `student2@demo.test`, `student3@demo.test`,
`organizer@demo.test`, `admin@demo.test`. The seeded
"Robotics Innovation Challenge" has capacity 2 and is already full — perfect for the waitlist beat.


1. **Open CampusFlow** (landing). "WhatsApp buries announcements; Google Forms can't count seats or run a waitlist. CampusFlow connects the whole lifecycle." Point at the featured-event cards: those seat counts are live rows, not mock-ups.
2. **Login as student** (`Sign in`) → the sidebar shell opens on **Overview** with confirmed/waitlist/ticket counters, upcoming events and recent notifications.
3. **Discover Events** → search box / category chips / date filter → open an event → **Register now** → the confirmation banner links straight to the ticket. **My Tickets** shows the QR + `CF-…` code with a copy button.
4. **Fill capacity** (use a 1-seat demo event, register as Student B) → Student C registers → **waitlisted** (position 1).
5. **Cancel** Student B's registration → show **automatic promotion**: Student C now confirmed + notification appears.
6. **Login as organizer** → **QR Scanner** (sidebar) → pick the event → scan Student C's QR, or type the code under *Manual code entry* → "Attendance recorded. Welcome!"
7. **Scan again** → "Check-in failed — ticket already used" (live edge case).
8. **Announcements**: organizer posts an update → student sees it in **Notifications** with a New badge, without reloading.
9. **Admin**: **Users** shows the role-change confirmation dialog and the "cannot edit your own role" rule; **Audit Logs** lists registration/promotion/check-in/role-change entries with expandable details.
10. Close: "Every step above hit Postgres with row locks and RLS — no fake buttons, no frontend-only checks."
