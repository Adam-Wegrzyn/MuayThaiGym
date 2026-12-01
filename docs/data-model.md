# Data model

Camp stores every business record against a `GymId`. The first gym is seeded as **Muay Thai Gym** in Bangkok. A second gym is another row, not another code path. Staff accounts carry one `GymId` (a future membership table can attach one person to several gyms). There is no per-gym branching in the application.

Times are stored in UTC. The gym's `TimeZoneId` (default `Asia/Bangkok`, UTC+7, no daylight saving) is used whenever a date or clock time is shown or entered. Money is `decimal(12,2)` Thai baht. Enums are stored as strings so the database stays readable.

## Identity

ASP.NET Core Identity tables (`AspNetUsers`, `AspNetRoles`, …) live in the same database. `AppUser` adds:

| Column | Purpose |
| --- | --- |
| `GymId` | The gym this login belongs to |
| `DisplayName` | Name shown in the app |
| `LineId` | LINE handle, for people, not the Messaging API |
| `PreferredLanguage` | `th` or `en` |
| `StudentId` / `TrainerId` | Link to the domain row when the role is Student or Trainer |

Roles are `Owner`, `Trainer`, `Student`, and `PlatformAdmin`. Platform admin only edits the shared embassy checklist. It is not a gym login.

## Gym settings

`Gym` holds the configuration that used to live in the owner's head: timezone, currency, address, phone, LINE, PromptPay id and id type (mobile, national/tax id, e-wallet), merchant name and city used on the QR, private-session public price, and the cancellation rule (`CancellationNoticeHours`, `NoShowCountsAsUsed`, `LateCancelCountsAsUsed`).

`Slug` is the public booking URL (`/g/muay-thai-gym`). It is unique.

## People

- **Trainer** — schedule color, optional login (`UserId`), active flag.
- **Student** — may exist with no login. Matched by phone inside the gym when someone books as a guest. `PassToken` is the unguessable key for the guest "my pass" link. `PriceTierId` is the hidden tier staff assigned; it is never inferred from the public site. `LineUserId` is reserved for the LINE Messaging API (empty until a bot is linked). `LineId` is the human handle.

## Prices

Each package and each room has **one public price**. Hidden prices live in separate rows:

- `PriceTier` — named tier (`Local`, later `Student`, `Long-term`). `IsHidden` is true for staff-only tiers.
- `PackageTierPrice` — `FixedPrice` (the amount is the price) or `PercentOff` (the amount is a percent off the public price) for one package and one tier.
- `RoomTierPrice` — the same idea, per night, week, or month.
- `DiscountCode` — maps a private code to a tier. The public page accepts a code and charges the tier price. It never lists tier prices.

`Pricing.Quote` applies a tier only when `allowHiddenTier` is true (staff sale, a code the guest typed, or a tier already on the student). Public catalog DTOs do not include tier rows at all.

## Schedule

- `ClassTemplate` — one weekday and local start time, duration, capacity, optional default trainer. Muay Thai Gym seeds Mon–Sat 07:30 and 16:00, plus clinch on Tue/Thu/Sat.
- `ClassSession` — one occurrence, start/end in UTC, its own capacity and trainer, `Scheduled` or `Cancelled`. Unique on `(ClassTemplateId, StartsAtUtc)`.
- `ClosedDay` — a local date the gym is shut. Generation skips that date and cancels a session if one was already created. The seed includes วันพ่อ (5 December).

A class booking counts toward capacity when its status is `Pending`, `Confirmed`, or `Completed`. Cancelled and no-show do not.

## Privates

`PrivateSlot` is a trainer's open window.

| Status | Meaning |
| --- | --- |
| `Open` | Bookable |
| `Requested` | A student asked; the trainer has not answered |
| `Accepted` | Confirmed |
| `Declined` | Trainer said no; the slot returns to `Open` |
| `Cancelled` | Someone cancelled |
| `Completed` | Checked in |

The slot points at a `Booking`. Either side can cancel with a reason. If the cancel is inside `CancellationNoticeHours` and `LateCancelCountsAsUsed` is on, a session-based pass loses one session. A no-show does the same when `NoShowCountsAsUsed` is on. Earlier than the notice window, the session is not used. Sessions are not taken at request time; they are taken at check-in, late cancel, or no-show.

## Packages

`Package.Kind`:

| Kind | Sessions | Validity |
| --- | --- | --- |
| `DropIn` | 1 | that day |
| `Sessions` | `SessionCount` | `DurationDays` inclusive |
| `Weekly` | unlimited | 7 days |
| `Monthly` | unlimited | 30 days |
| `MultiMonth` | unlimited | `DurationDays` (90 for 3 months) |

`IncludesAccommodation` means buying the package also reserves a room. The package price is the whole price; the room row is stored at 0 and marked `IncludedInPackage`.

`StudentPackage` is the pass someone actually holds. It snapshots the package name, kind, public price, charged price, tier name, sessions left, inclusive `ExpiresOn`, source (`?src=`), and payment status. A pass is usable when it is `Active`, today is on or before `ExpiresOn`, and (if session-based) `SessionsRemaining > 0`. Check-in of a session-based pass decrements the counter and sets `Exhausted` at zero. Time-based passes do not decrement.

Expiry is inclusive: a 7-day pass that starts on 27/11 is valid through 03/12.

## Rooms

`Room` has a type (`Private`, `Shared`, `Dorm`) and three public rates. `RoomBooking.CheckOutDate` is the morning they leave and is **exclusive**, so a stay that checks out on a date does not collide with a stay that checks in that morning. Cancelled bookings do not block the room. The overlap test is `start < otherEnd && otherStart < end`.

A room-only sale picks night, week, or month. The charge is the (possibly tiered) unit price times the number of nights, rounded-up weeks, or rounded-up 30-day months.

## Bookings and payments

`Booking` is a class spot, a private, or a walk-in. It stores amount due, amount paid, payment status, the pass that covers it (if any), guest name and phone, a short description, and `Source`.

`Payment` is the money row, separate from the booking so a gateway can be added without a new shape:

| Column | Now | Later |
| --- | --- | --- |
| `Method` | `Cash` or `PromptPay` | `Gateway` |
| `Status` | `Pending`, `Paid`, `Refunded` | `Failed` from a webhook |
| `PromptPayPayload` | EMVCo payload for the exact amount | unused when a gateway hosts the QR |
| `ExternalReference` | empty | charge id from Omise/Opn or 2C2P |
| `Gateway` | empty | provider name |
| `SlipPhotoKey` | optional slip, via `IFileStorage` | same |
| `PriceTierId` / `TierName` | snapshot for the monthly report | same |

One open `Payment` is created for the amount due. Marking a smaller amount paid splits the remainder into a new pending row (partial payment). The parent booking, pass, or room stores a rolled-up status: `Unpaid`, `PartiallyPaid`, `Paid`, `Refunded`. A covered class (amount due 0) does not create a payment and does not count as revenue.

The PromptPay payload follows EMVCo merchant-presented QR: format `01`, initiation `12` (dynamic), merchant account tag `29` with AID `A000000677010111`, category `0000`, currency `764`, amount, country `TH`, merchant name, city, and CRC-16/CCITT-FALSE over the payload including the `6304` prefix. A Thai mobile number is written as `0066` plus 9 digits.

## Check-in

`Attendance` is one row per booking: who tapped, when (UTC), whether a session was deducted, and which pass. The booking moves to `Completed`. Tapping a name that is already checked in does nothing harmful; the API returns the existing row.

## Notifications

`AppNotification` is the in-app feed (Thai and English text, a type, a read flag, optional JSON payload). The same event is written to the log as email, and to LINE only when `Line:ChannelAccessToken` is set **and** the student has a `LineUserId`. Types: booking confirmed, private accepted, private declined, cancelled, expiry reminder, payment received. Expiry reminders are created once per pass when the owner opens Today and the pass ends within 7 days.

## Tracking

`Booking.Source`, `StudentPackage.Source`, and `RoomBooking.Source` store the public link's `?src=` value after it is reduced to 64 letters, digits, hyphens, or underscores (`google`, `instagram`, `line`, a flyer code).

## DTV

Off until `Gym.SatCertified` is true and `SatCertificateNumber` is set. `OfferDtvPrograms` is the switch. Passport number and photo key live on `DtvApplication` and are owner-only. `DtvAudit` records a read. `PassportRetentionDays` clears the photo key. `DtvChecklistItem` is shared (no `GymId`) and every seeded row has `Verified = false`. `DtvFunnelEvent` counts form started, and applications count submitted and paid, by `Source`.

Student-facing text, emails, and letter/receipt files are English. Owner screens use the app language.

## What is deliberately not a table yet

These can be added as new tables with a `GymId`, without rewriting the rows above:

- **Payment gateway webhooks** — `Payment.Gateway` and `ExternalReference` already exist. A webhook updates `Payment.Status` and the parent rollup.
- **Fight cards** — `Fight`, `Bout`, promoter contacts.
- **Marketing** — campaigns that point at a `src` code.
- **Several branches under one owner** — either another `Gym`, or a later `GymMembership` so one login can switch gyms.

## Rules covered by tests

Capacity, room overlap (including a same-morning checkout/check-in), session deduction, inclusive expiry, usable vs expired vs exhausted passes, late-cancel and no-show consumption, hidden-tier quoting (including "public callers do not get the hidden price"), room rate quantities, and the PromptPay CRC.
