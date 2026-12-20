using GymDesk.Infrastructure.Identity;
using Microsoft.Extensions.Configuration;
using GymDesk.Infrastructure.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

namespace GymDesk.Infrastructure.Persistence;

public static class DbSeeder
{
    public const string DemoPassword = "muay123";

    public static async Task SeedAsync(IServiceProvider services, bool demo, CancellationToken ct = default)
    {
        var roles = services.GetRequiredService<RoleManager<IdentityRole>>();
        foreach (var role in new[] { Roles.Owner, Roles.Trainer, Roles.Student, Roles.PlatformAdmin })
        {
            if (!await roles.RoleExistsAsync(role))
                await roles.CreateAsync(new IdentityRole(role));
        }

        var db = services.GetRequiredService<GymDeskDbContext>();
        await DtvChecklistSeed.EnsureAsync(db, ct);

        if (!demo)
            return;
        if (await db.Gyms.AnyAsync(g => g.Slug == "muay-thai-gym", ct))
            return;

        var gym = new Gym
        {
            Name = "Kontong Muay Thai",
            Slug = "muay-thai-gym",
            TimeZoneId = "Asia/Bangkok",
            Currency = "THB",
            TaglineTh = "ค่ายมวยกรทอง มวยไทยมากว่า 35 ปี",
            TaglineEn = "Kontong Muay Thai. Over 35 years.",
            Address = "29/3 Sisa Chorakhe Yai, Bang Sao Thong, Samut Prakan 10570",
            Phone = "0891234567",
            LineId = "@muaythaigym",
            Email = "hello@muaythaigym.test",
            PromptPayId = "0891234567",
            PromptPayIdType = PromptPayIdType.Mobile,
            MerchantName = "Kontong Muay Thai",
            City = "Samut Prakan",
            CancellationNoticeHours = 24,
            NoShowCountsAsUsed = true,
            LateCancelCountsAsUsed = true,
            PrivateSessionPrice = 800,
            DefaultLanguage = "th"
        };
        db.Gyms.Add(gym);

        var local = new PriceTier { GymId = gym.Id, Name = "Local", NameTh = "คนท้องถิ่น", IsHidden = true, SortOrder = 1 };
        db.PriceTiers.Add(local);
        db.DiscountCodes.Add(new DiscountCode { GymId = gym.Id, Code = "LOCAL", PriceTierId = local.Id });

        var dropIn = Pack(db, gym, local, "Drop-in", "รายครั้ง", PackageKind.DropIn, 1, 1, false, 500, 350, 1);
        var ten = Pack(db, gym, local, "10 Sessions", "10 ครั้ง", PackageKind.Sessions, 10, 60, false, 4500, 3200, 2);
        var week = Pack(db, gym, local, "1 Week", "1 สัปดาห์", PackageKind.Weekly, null, 7, false, 3500, 2500, 3);
        var month = Pack(db, gym, local, "1 Month", "1 เดือน", PackageKind.Monthly, null, 30, false, 9000, 6500, 4);
        var monthRoom = Pack(db, gym, local, "1 Month + Room", "1 เดือน + ห้อง", PackageKind.Monthly, null, 30, true, 18000, 14000, 5);
        Pack(db, gym, local, "3 Months", "3 เดือน", PackageKind.MultiMonth, null, 90, false, 24000, 18000, 6);
        var six = Pack(db, gym, local, "6 Months", "6 เดือน", PackageKind.MultiMonth, null, 180, false, 48000, 36000, 7);
        six.SessionsPerWeek = 5;
        six.DtvEligible = false;
        gym.LegalName = gym.Name;
        gym.SignatoryName = "Owner";
        gym.DtvTurnaroundEn = "The gym aims to prepare the letter within 3 working days after payment. This is the gym's own target.";
        gym.DtvTurnaroundTh = "ค่ายตั้งใจเตรียมจดหมายภายใน 3 วันทำการหลังชำระเงิน นี่คือเป้าหมายของค่ายเอง";
        gym.DtvRefundEn = "A refund of the training fee follows the gym's written policy. Visa fees paid to an embassy are not refundable by the gym. The visa decision is not the gym's.";
        gym.DtvRefundTh = "การคืนค่าฝึกเป็นไปตามนโยบายของค่าย ค่ายไม่คืนค่าธรรมเนียมที่จ่ายให้สถานทูต การตัดสินวีซ่าไม่ใช่หน้าที่ของค่าย";

        var bungalow1 = Room(db, gym, local, "Bungalow 1", "บังกะโล 1", RoomType.Private, 800, 4500, 12000, 600, 3500, 9000, 1);
        var bungalow2 = Room(db, gym, local, "Bungalow 2", "บังกะโล 2", RoomType.Private, 800, 4500, 12000, 600, 3500, 9000, 2);
        Room(db, gym, local, "Fan Room", "ห้องพัดลม", RoomType.Shared, 400, 2500, 7000, 300, 1800, 5000, 3);
        Room(db, gym, local, "Dorm Bed", "เตียงหอพัก", RoomType.Dorm, 250, 1500, 4000, 200, 1200, 3000, 4);

        var somchai = Trainer(db, gym, "Kru Somchai", "ครูสมชาย", "Stadium fighter, 15 years teaching.", "#D83A2E");
        var nok = Trainer(db, gym, "Kru Nok", "ครูนอก", "Clinch and knees.", "#C8922A");
        var anan = Trainer(db, gym, "Kru Anan", "ครูอนันต์", "Pads and footwork.", "#0F6E67");

        foreach (var day in new[] { DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday, DayOfWeek.Thursday, DayOfWeek.Friday, DayOfWeek.Saturday })
        {
            var morning = day is DayOfWeek.Tuesday or DayOfWeek.Thursday or DayOfWeek.Saturday ? nok : somchai;
            Template(db, gym, "Muay Thai Basics", "มวยไทยพื้นฐาน", day, new TimeOnly(7, 30), 60, 16, morning);
            Template(db, gym, "All Levels", "มวยไทยทั่วไป", day, new TimeOnly(16, 0), 90, 20, anan);
            if (day is DayOfWeek.Tuesday or DayOfWeek.Thursday or DayOfWeek.Saturday)
                Template(db, gym, "Clinch", "คลินช์", day, new TimeOnly(9, 0), 60, 12, nok);
        }

        var today = GymClock.Today(gym.TimeZoneId);
        var fathers = new DateOnly(today.Year, 12, 5);
        if (fathers < today)
            fathers = fathers.AddYears(1);
        db.ClosedDays.Add(new ClosedDay { GymId = gym.Id, Date = fathers, Reason = "วันพ่อ" });

        var nicha = Student(db, gym, "Nicha", "0811111111", "nicha.line", "nicha@muaythaigym.test", local.Id, "nicha0001");
        var arthit = Student(db, gym, "Arthit", "0822222222", "arthit", null, local.Id, "arthit0001");
        var mika = Student(db, gym, "Mika Sato", "0833333333", null, "mika@example.com", null, "mika000001");
        var luca = Student(db, gym, "Luca Rossi", "0844444444", "luca", "luca@example.com", null, "luca000001");
        var wichai = Student(db, gym, "Wichai", "0855555555", null, null, null, "wichai0001");
        var mai = Student(db, gym, "Mai", "0866666666", "mai", null, local.Id, "mai0000001");
        var ploy = Student(db, gym, "Ploy", "0877777777", null, null, null, "ploy000001");
        await db.SaveChangesAsync(ct);

        var userManager = services.GetRequiredService<UserManager<AppUser>>();
        await User(userManager, "praew@muaythaigym.test", "แพรว", gym.Id, Roles.Owner, null, null);
        somchai.UserId = (await User(userManager, "somchai@muaythaigym.test", "ครูสมชาย", gym.Id, Roles.Trainer, null, somchai.Id)).Id;
        nok.UserId = (await User(userManager, "nok@muaythaigym.test", "ครูนอก", gym.Id, Roles.Trainer, null, nok.Id)).Id;
        anan.UserId = (await User(userManager, "anan@muaythaigym.test", "ครูอนันต์", gym.Id, Roles.Trainer, null, anan.Id)).Id;
        nicha.UserId = (await User(userManager, "nicha@muaythaigym.test", "นิชา", gym.Id, Roles.Student, nicha.Id, null)).Id;
        await db.SaveChangesAsync(ct);

        await SessionGenerator.EnsureAsync(db, gym, today, today.AddDays(21), ct);
        var upcoming = await db.ClassSessions.Where(s => s.GymId == gym.Id && s.Status == ClassSessionStatus.Scheduled && s.StartsAtUtc >= GymClock.LocalDayStartUtc(today, gym.TimeZoneId))
            .OrderBy(s => s.StartsAtUtc).ToListAsync(ct);
        var morningClass = upcoming.FirstOrDefault(s => GymClock.ToLocal(s.StartsAtUtc, gym.TimeZoneId).Time == new TimeOnly(7, 30));
        var afternoon = upcoming.FirstOrDefault(s => GymClock.ToLocal(s.StartsAtUtc, gym.TimeZoneId).Time == new TimeOnly(16, 0));

        var nichaStart = today.AddDays(-25);
        var nichaPass = Pass(db, gym, nicha, month, 6500, "Local", local.Id, nichaStart, null, null, PaymentStatus.Paid);
        Paid(db, gym, nicha, 6500, month.NameTh, "Local", local.Id, PaymentMethod.Cash, DateTime.UtcNow.AddDays(-10), null, nichaPass.Id, null);
        db.RoomBookings.Add(new RoomBooking
        {
            GymId = gym.Id, RoomId = bungalow1.Id, StudentId = nicha.Id, StudentPackageId = nichaPass.Id,
            CheckInDate = nichaStart, CheckOutDate = nichaStart.AddDays(30), Period = RatePeriod.Month,
            Price = 0, IncludedInPackage = true, PaymentStatus = PaymentStatus.Paid, TierName = "Local", PriceTierId = local.Id
        });

        var arthitPass = Pass(db, gym, arthit, ten, 3200, "Local", local.Id, today.AddDays(-15), 3, null, PaymentStatus.Paid);
        Paid(db, gym, arthit, 3200, ten.NameTh, "Local", local.Id, PaymentMethod.PromptPay, DateTime.UtcNow.AddDays(-3), null, arthitPass.Id, null);

        var maiPass = Pass(db, gym, mai, week, 2500, "Local", local.Id, today.AddDays(-4), null, null, PaymentStatus.Paid);
        Paid(db, gym, mai, 2500, week.NameTh, "Local", local.Id, PaymentMethod.Cash, DateTime.UtcNow.AddDays(-4), null, maiPass.Id, null);

        var lucaStart = today.AddDays(-2);
        var lucaPass = Pass(db, gym, luca, monthRoom, 18000, "Public", null, lucaStart, null, "line", PaymentStatus.Unpaid);
        var lucaStay = new RoomBooking
        {
            GymId = gym.Id, RoomId = bungalow2.Id, StudentId = luca.Id, StudentPackageId = lucaPass.Id,
            CheckInDate = lucaStart, CheckOutDate = lucaStart.AddDays(30), Period = RatePeriod.Month,
            Price = 0, IncludedInPackage = true, PaymentStatus = PaymentStatus.Paid, TierName = "Public", Source = "line"
        };
        db.RoomBookings.Add(lucaStay);
        Charge(db, gym, luca, 18000, monthRoom.NameTh, "Public", null, null, lucaPass.Id, null);

        if (morningClass is not null)
        {
            Book(db, gym, nicha, morningClass, nichaPass.Id, 0, PaymentStatus.Paid, BookingKind.Class, null, BookingStatus.Confirmed);
            var mikaBooking = Book(db, gym, mika, morningClass, null, 500, PaymentStatus.Unpaid, BookingKind.Class, "instagram", BookingStatus.Confirmed);
            Charge(db, gym, mika, 500, "รายครั้ง", "Public", null, mikaBooking.Id, null, null);
            var wichaiBooking = Book(db, gym, wichai, morningClass, null, 500, PaymentStatus.Paid, BookingKind.WalkIn, "walk-in", BookingStatus.Completed);
            Paid(db, gym, wichai, 500, "รายครั้ง", "Public", null, PaymentMethod.Cash, DateTime.UtcNow.AddHours(-2), wichaiBooking.Id, null, null);
            db.Attendances.Add(new Attendance
            {
                GymId = gym.Id, BookingId = wichaiBooking.Id, StudentId = wichai.Id, CheckedInAtUtc = DateTime.UtcNow.AddHours(-2), SessionDeducted = false
            });
        }

        if (afternoon is not null)
            Book(db, gym, arthit, afternoon, arthitPass.Id, 0, PaymentStatus.Paid, BookingKind.Class, null, BookingStatus.Confirmed);

        var somchaiTen = Slot(db, gym, somchai, today, new TimeOnly(10, 0), PrivateSlotStatus.Requested, luca.Id);
        var lucaPrivate = new Booking
        {
            GymId = gym.Id, StudentId = luca.Id, Kind = BookingKind.Private, PrivateSlotId = somchaiTen.Id, StudentPackageId = lucaPass.Id,
            Status = BookingStatus.Pending, PaymentStatus = PaymentStatus.Paid, AmountDue = 0, GuestName = luca.DisplayName, Description = "ส่วนตัว · ครูสมชาย"
        };
        db.Bookings.Add(lucaPrivate);
        somchaiTen.BookingId = lucaPrivate.Id;

        var nokSlot = Slot(db, gym, nok, today, new TimeOnly(10, 30), PrivateSlotStatus.Accepted, ploy.Id);
        var ployPrivate = new Booking
        {
            GymId = gym.Id, StudentId = ploy.Id, Kind = BookingKind.Private, PrivateSlotId = nokSlot.Id,
            Status = BookingStatus.Confirmed, PaymentStatus = PaymentStatus.Unpaid, AmountDue = 800, GuestName = ploy.DisplayName, Description = "ส่วนตัว · ครูนอก"
        };
        db.Bookings.Add(ployPrivate);
        nokSlot.BookingId = ployPrivate.Id;
        Charge(db, gym, ploy, 800, "ส่วนตัว · ครูนอก", "Public", null, ployPrivate.Id, null, null);

        Slot(db, gym, somchai, today, new TimeOnly(11, 0), PrivateSlotStatus.Open, null);
        Slot(db, gym, anan, today.AddDays(1), new TimeOnly(17, 30), PrivateSlotStatus.Open, null);
        await db.SaveChangesAsync(ct);
    }

    public static async Task SeedLiveAsync(IServiceProvider services, IConfiguration config, CancellationToken ct = default)
    {
        var db = services.GetRequiredService<GymDeskDbContext>();
        if (await db.Gyms.AnyAsync(ct))
        {
            await EnsureOwnerAsync(services, config, ct);
            await EnsureClassTimetableAsync(db, ct);
            return;
        }
        var email = config["SeedOwner:Email"];
        var password = config["SeedOwner:Password"];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
            return;

        var gym = new Gym
        {
            Name = "Kontong Muay Thai",
            Slug = "muay-thai-gym",
            TimeZoneId = "Asia/Bangkok",
            Currency = "THB",
            TaglineTh = "ค่ายมวยกรทอง มวยไทยมากว่า 35 ปี",
            TaglineEn = "Kontong Muay Thai. Over 35 years.",
            Address = "29/3 Sisa Chorakhe Yai, Bang Sao Thong, Samut Prakan 10570",
            MerchantName = "Kontong Muay Thai",
            City = "Samut Prakan",
            CancellationNoticeHours = 24,
            NoShowCountsAsUsed = true,
            LateCancelCountsAsUsed = true,
            PrivateSessionPrice = 800,
            DefaultLanguage = "th",
            LegalName = "Kontong Muay Thai",
            DtvTurnaroundEn = "The gym aims to prepare the letter within 3 working days after payment. This is the gym's own target.",
            DtvTurnaroundTh = "ค่ายตั้งใจเตรียมจดหมายภายใน 3 วันทำการหลังชำระเงิน นี่คือเป้าหมายของค่ายเอง",
            DtvRefundEn = "A refund of the training fee follows the gym's written policy. The visa decision is not the gym's.",
            DtvRefundTh = "การคืนค่าฝึกเป็นไปตามนโยบายของค่าย การตัดสินวีซ่าไม่ใช่หน้าที่ของค่าย"
        };
        db.Gyms.Add(gym);
        var local = new PriceTier { GymId = gym.Id, Name = "Local", NameTh = "คนท้องถิ่น", IsHidden = true, SortOrder = 1 };
        db.PriceTiers.Add(local);
        Pack(db, gym, local, "Drop-in", "รายครั้ง", PackageKind.DropIn, 1, 1, false, 500, 350, 1);
        Pack(db, gym, local, "10 Sessions", "10 ครั้ง", PackageKind.Sessions, 10, 60, false, 4500, 3200, 2);
        Pack(db, gym, local, "1 Week", "1 สัปดาห์", PackageKind.Weekly, null, 7, false, 3500, 2500, 3);
        Pack(db, gym, local, "1 Month", "1 เดือน", PackageKind.Monthly, null, 30, false, 9000, 6500, 4);
        Pack(db, gym, local, "1 Month + Room", "1 เดือน + ห้อง", PackageKind.Monthly, null, 30, true, 18000, 14000, 5);
        Pack(db, gym, local, "3 Months", "3 เดือน", PackageKind.MultiMonth, null, 90, false, 24000, 18000, 6);
        var one = Pack(db, gym, local, "6 months, 1 session a day", "6 เดือน วันละ 1 เซสชัน", PackageKind.MultiMonth, null, 180, false, 45000, 45000, 8);
        one.DtvEligible = true;
        one.SessionsPerWeek = 6;
        var two = Pack(db, gym, local, "6 months, morning and evening", "6 เดือน เช้าและเย็น", PackageKind.MultiMonth, null, 180, false, 54000, 54000, 9);
        two.DtvEligible = true;
        two.SessionsPerWeek = 12;
        Room(db, gym, local, "Bungalow 1", "บังกะโล 1", RoomType.Private, 800, 4500, 12000, 600, 3500, 9000, 1);
        Room(db, gym, local, "Bungalow 2", "บังกะโล 2", RoomType.Private, 800, 4500, 12000, 600, 3500, 9000, 2);
        Room(db, gym, local, "Fan Room", "ห้องพัดลม", RoomType.Shared, 400, 2500, 7000, 300, 1800, 5000, 3);
        Room(db, gym, local, "Dorm Bed", "เตียงหอพัก", RoomType.Dorm, 250, 1500, 4000, 200, 1200, 3000, 4);
        await db.SaveChangesAsync(ct);
        await EnsureOwnerAsync(services, config, ct);
        await EnsureClassTimetableAsync(db, ct);
    }

    private static async Task EnsureClassTimetableAsync(GymDeskDbContext db, CancellationToken ct)
    {
        var gym = await db.Gyms.OrderBy(g => g.Name).FirstOrDefaultAsync(ct);
        if (gym is null || await db.ClassTemplates.AnyAsync(t => t.GymId == gym.Id, ct))
            return;

        foreach (var day in new[] { DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday, DayOfWeek.Thursday, DayOfWeek.Friday, DayOfWeek.Saturday })
        {
            db.ClassTemplates.Add(LiveClass(gym, "Muay Thai Basics", "มวยไทยพื้นฐาน", day, new TimeOnly(7, 30), 60, 16));
            db.ClassTemplates.Add(LiveClass(gym, "All Levels", "มวยไทยทั่วไป", day, new TimeOnly(16, 0), 90, 20));
            if (day is DayOfWeek.Tuesday or DayOfWeek.Thursday or DayOfWeek.Saturday)
                db.ClassTemplates.Add(LiveClass(gym, "Clinch", "คลินช์", day, new TimeOnly(9, 0), 60, 12));
        }
        await db.SaveChangesAsync(ct);
        var today = GymClock.Today(gym.TimeZoneId);
        await SessionGenerator.EnsureAsync(db, gym, today, today.AddDays(14), ct);
    }

    private static ClassTemplate LiveClass(Gym gym, string name, string nameTh, DayOfWeek day, TimeOnly time, int minutes, int capacity) =>
        new()
        {
            GymId = gym.Id, Name = name, NameTh = nameTh, DayOfWeek = day, LocalStartTime = time,
            DurationMinutes = minutes, Capacity = capacity
        };

    private static async Task EnsureOwnerAsync(IServiceProvider services, IConfiguration config, CancellationToken ct)
    {
        var users = services.GetRequiredService<UserManager<AppUser>>();
        if ((await users.GetUsersInRoleAsync(Roles.Owner)).Count > 0)
            return;
        var email = config["SeedOwner:Email"]?.Trim();
        var password = config["SeedOwner:Password"];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
            return;
        if (await users.FindByEmailAsync(email) is not null)
            return;
        var db = services.GetRequiredService<GymDeskDbContext>();
        var gym = await db.Gyms.OrderBy(g => g.Name).FirstOrDefaultAsync(ct);
        if (gym is null)
            return;
        try
        {
            await User(users, email, "Owner", gym.Id, Roles.Owner, null, null, password);
        }
        catch (InvalidOperationException)
        {
            // The password did not meet the sign-in rules. Leave the site up so the setting can be corrected.
        }
    }

    private static Package Pack(GymDeskDbContext db, Gym gym, PriceTier local, string name, string nameTh, PackageKind kind, int? sessions, int? days, bool room, decimal price, decimal localPrice, int sort)
    {
        var package = new Package
        {
            GymId = gym.Id, Name = name, NameTh = nameTh, Kind = kind, SessionCount = sessions, DurationDays = days,
            IncludesAccommodation = room, PublicPrice = price, SortOrder = sort
        };
        package.TierPrices.Add(new PackageTierPrice { GymId = gym.Id, PackageId = package.Id, PriceTierId = local.Id, Mode = PricingMode.FixedPrice, Amount = localPrice });
        db.Packages.Add(package);
        return package;
    }

    private static Room Room(GymDeskDbContext db, Gym gym, PriceTier local, string name, string nameTh, RoomType type, decimal night, decimal week, decimal month, decimal localNight, decimal localWeek, decimal localMonth, int sort)
    {
        var room = new Room
        {
            GymId = gym.Id, Name = name, NameTh = nameTh, Type = type, SortOrder = sort,
            PublicPricePerNight = night, PublicPricePerWeek = week, PublicPricePerMonth = month,
            Capacity = type == RoomType.Dorm ? 5 : 1
        };
        room.TierPrices.Add(new RoomTierPrice { GymId = gym.Id, RoomId = room.Id, PriceTierId = local.Id, Period = RatePeriod.Night, Mode = PricingMode.FixedPrice, Amount = localNight });
        room.TierPrices.Add(new RoomTierPrice { GymId = gym.Id, RoomId = room.Id, PriceTierId = local.Id, Period = RatePeriod.Week, Mode = PricingMode.FixedPrice, Amount = localWeek });
        room.TierPrices.Add(new RoomTierPrice { GymId = gym.Id, RoomId = room.Id, PriceTierId = local.Id, Period = RatePeriod.Month, Mode = PricingMode.FixedPrice, Amount = localMonth });
        db.Rooms.Add(room);
        return room;
    }

    private static Trainer Trainer(GymDeskDbContext db, Gym gym, string name, string nameTh, string bio, string color)
    {
        var trainer = new Trainer { GymId = gym.Id, DisplayName = name, DisplayNameTh = nameTh, Bio = bio, Color = color };
        db.Trainers.Add(trainer);
        return trainer;
    }

    private static void Template(GymDeskDbContext db, Gym gym, string name, string nameTh, DayOfWeek day, TimeOnly time, int minutes, int capacity, Trainer trainer) =>
        db.ClassTemplates.Add(new ClassTemplate
        {
            GymId = gym.Id, Name = name, NameTh = nameTh, DayOfWeek = day, LocalStartTime = time,
            DurationMinutes = minutes, Capacity = capacity, TrainerId = trainer.Id
        });

    private static Student Student(GymDeskDbContext db, Gym gym, string name, string phone, string? line, string? email, Guid? tier, string token)
    {
        var student = new Student { GymId = gym.Id, DisplayName = name, Phone = phone, LineId = line, Email = email, PriceTierId = tier, PassToken = token };
        db.Students.Add(student);
        return student;
    }

    private static async Task<AppUser> User(UserManager<AppUser> users, string email, string name, Guid gymId, string role, Guid? studentId, Guid? trainerId, string? password = null)
    {
        var user = new AppUser
        {
            UserName = email, Email = email, DisplayName = name, GymId = gymId, StudentId = studentId, TrainerId = trainerId, PreferredLanguage = "th"
        };
        var result = await users.CreateAsync(user, password ?? DemoPassword);
        if (!result.Succeeded)
            throw new InvalidOperationException(string.Join(" ", result.Errors.Select(error => error.Description)));
        await users.AddToRoleAsync(user, role);
        return user;
    }

    private static StudentPackage Pass(GymDeskDbContext db, Gym gym, Student student, Package package, decimal price, string tierName, Guid? tierId, DateOnly start, int? remaining, string? source, PaymentStatus payment)
    {
        var total = BookingRules.IsSessionBased(package.Kind) ? package.SessionCount : null;
        var pass = new StudentPackage
        {
            GymId = gym.Id, StudentId = student.Id, PackageId = package.Id, PackageName = package.Name, PackageNameTh = package.NameTh,
            PackageKind = package.Kind, PriceTierId = tierId, TierName = tierName, PublicPrice = package.PublicPrice, Price = price,
            SessionsTotal = total, SessionsRemaining = remaining ?? total, StartsOn = start,
            ExpiresOn = BookingRules.InclusiveExpiry(start, package.DurationDays), IncludesAccommodation = package.IncludesAccommodation,
            Source = source, PaymentStatus = payment, AmountPaid = payment == PaymentStatus.Paid ? price : 0
        };
        db.StudentPackages.Add(pass);
        return pass;
    }

    private static Booking Book(GymDeskDbContext db, Gym gym, Student student, ClassSession session, Guid? passId, decimal due, PaymentStatus payment, BookingKind kind, string? source, BookingStatus status)
    {
        var local = GymClock.ToLocal(session.StartsAtUtc, gym.TimeZoneId);
        var booking = new Booking
        {
            GymId = gym.Id, StudentId = student.Id, Kind = kind, ClassSessionId = session.Id, StudentPackageId = passId,
            Status = status, PaymentStatus = payment, AmountDue = due, AmountPaid = payment == PaymentStatus.Paid ? due : 0,
            Source = source, GuestName = student.DisplayName, GuestPhone = student.Phone,
            Description = $"คลาส · {When.Label(local.Date)} {GymClock.TimeText(local.Time)}"
        };
        db.Bookings.Add(booking);
        return booking;
    }

    private static PrivateSlot Slot(GymDeskDbContext db, Gym gym, Trainer trainer, DateOnly date, TimeOnly time, PrivateSlotStatus status, Guid? studentId)
    {
        var start = GymClock.ToUtc(date, time, gym.TimeZoneId);
        var slot = new PrivateSlot { GymId = gym.Id, TrainerId = trainer.Id, StartsAtUtc = start, EndsAtUtc = start.AddMinutes(60), Status = status, StudentId = studentId };
        db.PrivateSlots.Add(slot);
        return slot;
    }

    private static void Paid(GymDeskDbContext db, Gym gym, Student student, decimal amount, string description, string tier, Guid? tierId, PaymentMethod method, DateTime paidAt, Guid? bookingId, Guid? packageId, Guid? roomId) =>
        db.Payments.Add(new Payment
        {
            GymId = gym.Id, StudentId = student.Id, Amount = amount, Description = description, TierName = tier, PriceTierId = tierId,
            Status = PaymentRecordStatus.Paid, Method = method, PaidAtUtc = paidAt, BookingId = bookingId, StudentPackageId = packageId, RoomBookingId = roomId
        });

    private static void Charge(GymDeskDbContext db, Gym gym, Student student, decimal amount, string description, string tier, Guid? tierId, Guid? bookingId, Guid? packageId, Guid? roomId) =>
        db.Payments.Add(new Payment
        {
            GymId = gym.Id, StudentId = student.Id, Amount = amount, Description = description, TierName = tier, PriceTierId = tierId,
            Status = PaymentRecordStatus.Pending, Method = PaymentMethod.PromptPay,
            PromptPayPayload = PromptPay.Build(gym.PromptPayId!, gym.PromptPayIdType, amount, gym.MerchantName, gym.City),
            BookingId = bookingId, StudentPackageId = packageId, RoomBookingId = roomId
        });
}

public static class DtvChecklistSeed
{
    public static async Task EnsureAsync(GymDeskDbContext db, CancellationToken ct)
    {
        if (await db.DtvChecklist.AnyAsync(ct))
            return;
        var items = new (string En, string Th)[]
        {
            ("Valid passport, with at least 6 months remaining", "หนังสือเดินทางที่ใช้ได้ เหลืออายุอย่างน้อย 6 เดือน"),
            ("Passport photo", "รูปถ่ายหนังสือเดินทาง"),
            ("Enrollment letter from an SAT-certified gym", "หนังสือรับรองจากค่ายที่ได้รับการรับรอง SAT"),
            ("Proof of payment", "หลักฐานการชำระเงิน"),
            ("Proof of funds", "หลักฐานเงินในบัญชี"),
            ("Police clearance certificate (reportedly required since 31 Aug 2026)", "หนังสือรับรองความประพฤติ (มีรายงานว่าเริ่มใช้ตั้งแต่ 31 ส.ค. 2026)"),
            ("Apply via thaievisa.go.th", "ยื่นผ่าน thaievisa.go.th")
        };
        foreach (var embassy in DtvRules.Embassies)
        {
            for (var i = 0; i < items.Length; i++)
            {
                db.DtvChecklist.Add(new DtvChecklistItem
                {
                    EmbassyCode = embassy,
                    SortOrder = i + 1,
                    TitleEn = items[i].En,
                    TitleTh = items[i].Th,
                    Verified = false,
                    SourceUrl = embassy == "generic" && i == items.Length - 1 ? "https://www.thaievisa.go.th" : null
                });
            }
        }
        await db.SaveChangesAsync(ct);
    }
}

public static class DatabaseStartup
{
    public static async Task MigrateAndSeedAsync(this IServiceProvider services, IConfiguration config)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GymDeskDbContext>();
        await db.Database.MigrateAsync();
        var demo = config.GetValue("Database:Seed", false);
        await DbSeeder.SeedAsync(scope.ServiceProvider, demo);
        if (!demo)
            await DbSeeder.SeedLiveAsync(scope.ServiceProvider, config);
    }
}
