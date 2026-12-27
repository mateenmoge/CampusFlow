# CampusFlow Demo Script (2–5 min)

Demo logins (all password `CampusFlow@2026`): `student@demo.test`, `student2@demo.test`,
`student3@demo.test`, `organizer@demo.test`, `admin@demo.test`. The seeded
"Robotics Innovation Challenge" has capacity 2 and is already full — perfect for the waitlist beat.


1. **Open CampusFlow** (landing). "WhatsApp buries announcements; Google Forms can't count seats or run a waitlist. CampusFlow connects the whole lifecycle."
2. **Login as student** → Dashboard shows featured events + registrations.
3. **Explore** → search/filter → open an event → **Register** → show **confirmed QR ticket** (My Tickets).
4. **Fill capacity** (use a 1-seat demo event, register as Student B) → Student C registers → **waitlisted** (position 1).
5. **Cancel** Student B's registration → show **automatic promotion**: Student C now confirmed + notification appears.
6. **Login as organizer** → Organizer Dashboard → **Attendance Scanner** → scan Student C's QR → "Attendance recorded."
7. **Scan again** → "Ticket already used" rejection (live edge case).
8. **Announcements**: organizer posts update → student sees it in Notifications.
9. **Admin**: show Audit Logs with registration/promotion/check-in entries.
10. Close: "Every step above hit Postgres with row locks and RLS — no fake buttons, no frontend-only checks."
