# Camp

A phone-first desk for a small Muay Thai gym. It replaces the whiteboard and the notebook: today’s classes, private sessions, passes, rooms, and who has paid.

The product is multi-gym from the first table — every row carries a `GymId` and behaviour comes from gym settings — but the app ships with one gym, **Kontong Muay Thai** in Bang Sao Thong, Samut Prakan. There is no per-gym code.

The public page is a list of sections the owner fills from fixed templates (hero, photo and text, gallery, trainers, packages, rooms, schedule, DTV, FAQ, banner, contact). The starter slots use demo photos from Wikimedia Commons (CC BY, CC BY-SA, and public domain), including Bangla Boxing Stadium, pad-work photos by Kru Tony Moore, public-domain training photos, and guest-room photos for the stay cards. Photos the owner uploads are resized to WebP. A new gym starts with that layout. Student pages open in English; the owner’s screens stay Thai until the language button is used. Rooms can be booked on their own, with PromptPay, not only inside a package.

Thai is the default language. English is one tap away. Money is Thai baht, dates are `dd/mm/yyyy`, and the gym clock is `Asia/Bangkok`. The database stores UTC.

The public demo in the browser is not the live gym. Azure deploy, matching Mova, is in [DEPLOY.md](DEPLOY.md).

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

## DTV programs

A gym can offer Destination Thailand Visa training programs. The switch is off until the gym marks itself SAT-certified and saves a certificate number. Nothing here is custom to one gym.

Students see the intake form, the refund text, the checklist, the status page, the emails, and the letter and receipt in English only. The owner’s DTV screens follow the rest of the app: Thai by default, English one tap away.

Every embassy checklist row ships unverified. The student page labels those rows “To be verified - not guaranteed”. The owner sees the same warning in Thai and English. The app does not claim an embassy rule is confirmed. Students still have to check their embassy and [thaievisa.go.th](https://www.thaievisa.go.th). The gym only prepares training documents.

Passport numbers and the passport photo are for the owner. A read is written to an audit row. The gym chooses how many days to keep the photo; after that the photo key is cleared. The owner can delete the passport data sooner.

In the browser demo, open the public gym page and choose DTV, or as the owner open DTV applications. A sample student page is linked from that list. The people and passport numbers there are fictional (`X0000001`). The real database seed leaves DTV switched off.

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

## Azure, when you are ready

Do not provision this from the repo. The cheap shape is:

1. **Azure SQL**, Basic (5 DTU). Put the connection string in the API as `Database__ConnectionString` and `Database__Provider=SqlServer`. Leave `Database__Seed` false.
2. **App Service**, Linux, Free F1 or Basic B1, runtime .NET 10. Deploy `src/GymDesk.Api`. The app applies migrations on startup.
3. Set `Jwt__Key` to a long random string, `Jwt__Issuer` and `Jwt__Audience` to `GymDesk`, and `Cors__Origins__0` to the Static Web App origin.
4. **Static Web Apps**, free tier. App location `client`, output `dist/client/browser`. Build command `npm ci && npx ng build`. No managed functions.
5. **Storage account**, blob container `gymdesk`, private. Set `Storage__Provider=Azure`, `Storage__AzureConnectionString`, and `Storage__AzureContainer`.
6. After the first login, open gym settings and enter the real PromptPay id. Change the demo passwords before anyone else can reach the site.

Email stays on the log sender until `Smtp__Host` is set. LINE stays off until `Line__ChannelAccessToken` is set.
