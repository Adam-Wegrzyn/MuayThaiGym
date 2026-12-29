# Kontong Muay Thai

A phone-first desk for a small Muay Thai gym. It replaces the whiteboard and the notebook: today’s classes, private sessions, passes, rooms, and who has paid.

There are two builds of the same app.

| | Demo | Live |
| --- | --- | --- |
| What it is | A sample gym in the browser, for showing the screens | The real Kontong book on Azure |
| Command | `npm run build:demo` in `client` | `npm run build:live` in `client` |
| Data | This phone only. Reset demo clears it. | Azure SQL. Two phones see the same book. |
| How staff get in | Try as Owner, Trainer, or Student | Staff link, then email and password |
| Where it runs | `ng serve`, and the preview at `muay-camp.apps.grok.bot` | `muaythaigym-app` after the steps in [DEPLOY.md](DEPLOY.md) |

`ng serve` is the demo. The Azure workflow runs `build:live`. Do not point students at the preview.

The product is multi-gym from the first table — every row carries a `GymId` and behaviour comes from gym settings — but the app ships with one gym, **Kontong Muay Thai** in Bang Sao Thong, Samut Prakan. There is no per-gym code.

The public page is a list of sections the owner fills from fixed templates (hero, photo and text, gallery, trainers, packages, rooms, schedule, DTV, FAQ, banner, contact). The starter slots use demo photos from Wikimedia Commons (CC BY, CC BY-SA, and public domain), including Bangla Boxing Stadium, pad-work photos by Kru Tony Moore, public-domain training photos, and guest-room photos for the stay cards. Photos the owner uploads are resized to WebP. A new gym starts with that layout. Student pages open in English; the owner’s screens stay Thai until the language button is used. Rooms can be booked on their own, with PromptPay, not only inside a package.

Thai is the default language. English is one tap away. Money is Thai baht, dates are `dd/mm/yyyy`, and the gym clock is `Asia/Bangkok`. The database stores UTC.

## Run the demo locally

You need the .NET 10 SDK, Node 22, and Docker.

```bash
docker compose up -d
dotnet tool restore
dotnet run --project src/GymDesk.Api
```

The API listens on [http://127.0.0.1:5288](http://127.0.0.1:5288). On first launch in Development it migrates the database and seeds demo data. Production does not.

```bash
cd client
npm install
npx ng serve
```

The app is at [http://127.0.0.1:4318](http://127.0.0.1:4318). `ng serve` proxies `/api` to the API.

SQL Server local login (dev only): `sa` / `GymDesk_Dev1!`, database `GymDesk`, port `1433`.

### Demo logins

Password for every account: `muay123`

| Who | Email | Role |
| --- | --- | --- |
| Praew, the owner | praew@muaythaigym.test | Owner |
| Kru Somchai | somchai@muaythaigym.test | Trainer |
| Kru Nok | nok@muaythaigym.test | Trainer |
| Kru Anan | anan@muaythaigym.test | Trainer |
| Nicha | nicha@muaythaigym.test | Student |

Guests do not need an account. The public page is `/g/muay-thai-gym`. A link such as `/g/muay-thai-gym?src=instagram` records the source on the booking. Nicha’s pass without logging in is `/g/muay-thai-gym/pass/nicha0001`.

The private discount code `LOCAL` applies the hidden Local tier. It is not listed on the public page.

### Tests

```bash
dotnet test
```

They cover capacity, room double-booking (including a same-morning checkout), session deduction, inclusive expiry, late-cancel and no-show rules, hidden-tier pricing, and the PromptPay CRC.

## What the desk does

- Weekly group classes with a capacity. The gym can close a date. Staff can add a walk-in.
- Trainers publish private slots. A student requests one; the trainer accepts or declines; either side can cancel. Inside the notice window (24 hours by default) a session-based pass loses a session. A no-show does the same when that setting is on.
- Packages: drop-in, a number of sessions, a week, a month, or several months, with or without a room. One public price. Hidden tiers (Local is seeded) are a fixed price or a percent off, applied from the student’s profile or a private code.
- Rooms have one public night, week, and month price, the same hidden tiers, and an occupancy calendar. Checkout morning does not block the same day’s check-in.
- A booking can exist before anyone pays. Statuses are unpaid, partially paid, paid, and refunded. v1 collects cash or a PromptPay QR (EMVCo payload for the exact amount, using the gym’s PromptPay id). Staff mark it paid and can attach a slip photo. The `Payments` table already has `Gateway` and `ExternalReference` for a later webhook.
- Check-in is a tap on the name. Session packs count down. Weekly and monthly passes do not.
- The owner’s Today screen shows the day, passes ending within 7 days, unpaid items, rooms, and the month’s takings split by price tier.
- Notifications are stored in the app and written to the log as email. LINE Messaging is called only when `Line:ChannelAccessToken` is set and the student has a `LineUserId`.

Card payments, fight cards, multiple branches, and marketing tools are not in this version. The shape for later tables is in [docs/data-model.md](docs/data-model.md).

## DTV

The public page lists the DTV training prices the owner saved on Packages. The request form asks for a name, an email, an arrival date, and an optional note. The student applies for the visa. The gym does not collect a passport on this form.

## Layout

```
src/GymDesk.Domain            entities and booking rules
src/GymDesk.Application       use-case contracts and public DTOs
src/GymDesk.Infrastructure    EF Core, Identity, files, notifications
src/GymDesk.Api               HTTP
tests/GymDesk.Tests
client                        Angular PWA
```

`Database:Provider` is `SqlServer` or `Postgres`. The checked-in migration targets SQL Server. To generate a Postgres migration, point `GYMDESK_PROVIDER=Postgres` and `GYMDESK_CS` at the design-time factory and run `dotnet ef migrations add`. Do not apply the SQL Server migration to Postgres.

Slip photos use `IFileStorage`. `Storage:Provider=Local` writes to `App_Data/files`. `Azure` uses a private blob container. Nothing is uploaded unless that connection string is set.

## Live

The owner guide is a PDF, in English and Thai: [docs/owner-guide-en.pdf](docs/owner-guide-en.pdf) and [docs/owner-guide-th.pdf](docs/owner-guide-th.pdf).

The live site is the API and the Angular app together on Azure App Service, the same shape as Mova. Steps, names, and the GitHub Action are in [DEPLOY.md](DEPLOY.md). The first start creates Kontong, the packages, the rooms, and the one owner from `SeedOwner__Email`. It does not copy the demo students. A signed-in owner can add another owner from Gym settings. Each owner has their own email and password, and both see the same book.
