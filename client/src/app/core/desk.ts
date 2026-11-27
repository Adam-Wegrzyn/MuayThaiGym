const KEY = 'camp-desk-v1';

interface User {
  email: string;
  password: string;
  role: string;
  name: string;
  studentId: string | null;
  trainerId: string | null;
}

interface Student {
  id: string;
  displayName: string;
  phone: string;
  lineId: string;
  email: string;
  notes: string;
  priceTierId: string | null;
  passToken: string;
}

interface Pass {
  id: string;
  studentId: string;
  name: string;
  nameTh: string;
  kind: string;
  sessionsTotal: number | null;
  sessionsRemaining: number | null;
  startsOn: string;
  expiresOn: string | null;
  price: number;
  amountPaid: number;
  paymentStatus: string;
  includesAccommodation: boolean;
  source: string | null;
  paymentId: string | null;
}

interface Booking {
  id: string;
  studentId: string;
  kind: string;
  sessionId: string | null;
  slotId: string | null;
  passId: string | null;
  status: string;
  paymentStatus: string;
  amountDue: number;
  amountPaid: number;
  source: string | null;
  checkedIn: boolean;
  paymentId: string | null;
  description: string;
}

interface Payment {
  id: string;
  studentId: string;
  bookingId: string | null;
  passId: string | null;
  description: string;
  amount: number;
  status: string;
  method: string;
  promptPayPayload: string | null;
  hasSlip: boolean;
  tierName: string;
}

interface Stay {
  id: string;
  roomId: string;
  studentId: string;
  checkIn: string;
  checkOut: string;
  included: boolean;
  status: string;
}

interface Session {
  id: string;
  date: string;
  start: string;
  end: string;
  name: string;
  nameTh: string;
  capacity: number;
  trainerName: string;
  status: string;
}

interface Slot {
  id: string;
  date: string;
  start: string;
  end: string;
  trainerId: string;
  trainerName: string;
  status: string;
  studentId: string | null;
  bookingId: string | null;
}

interface Db {
  students: Student[];
  passes: Pass[];
  bookings: Booking[];
  payments: Payment[];
  stays: Stay[];
  sessions: Session[];
  slots: Slot[];
  closed: { id: string; date: string; reason: string }[];
  notes: { id: string; titleTh: string; titleEn: string; bodyTh: string; bodyEn: string; isRead: boolean }[];
  tiers: { id: string; name: string; nameTh: string }[];
  packages: {
    id: string;
    name: string;
    nameTh: string;
    description: string;
    descriptionTh: string;
    kind: string;
    sessionCount: number | null;
    durationDays: number | null;
    includesAccommodation: boolean;
    publicPrice: number;
    localPrice: number;
    isActive: boolean;
    sortOrder: number;
  }[];
  rooms: {
    id: string;
    name: string;
    nameTh: string;
    type: string;
    night: number;
    week: number;
    month: number;
  }[];
  settings: {
    name: string;
    phone: string;
    lineId: string;
    promptPayId: string;
    promptPayIdType: string;
    cancellationNoticeHours: number;
    noShowCountsAsUsed: boolean;
    lateCancelCountsAsUsed: boolean;
    privateSessionPrice: number;
    merchantName: string;
    city: string;
    taglineTh: string;
    taglineEn: string;
    address: string;
    email: string;
    defaultLanguage: string;
  };
}

const users: User[] = [
  { email: 'praew@muaythaigym.test', password: 'muay123', role: 'Owner', name: 'แพรว', studentId: null, trainerId: null },
  { email: 'somchai@muaythaigym.test', password: 'muay123', role: 'Trainer', name: 'ครูสมชาย', studentId: null, trainerId: 't-somchai' },
  { email: 'nok@muaythaigym.test', password: 'muay123', role: 'Trainer', name: 'ครูนอก', studentId: null, trainerId: 't-nok' },
  { email: 'anan@muaythaigym.test', password: 'muay123', role: 'Trainer', name: 'ครูอนันต์', studentId: null, trainerId: 't-anan' },
  { email: 'nicha@muaythaigym.test', password: 'muay123', role: 'Student', name: 'Nicha', studentId: 's-nicha', trainerId: null },
];

function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
}

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00+07:00`);
  date.setDate(date.getDate() + days);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(date);
}

function dow(iso: string): number {
  return new Date(`${iso}T12:00:00+07:00`).getUTCDay();
}

function id(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function promptPay(amount: number): string {
  const formatted = amount.toFixed(2);
  const account = '0016A00000067701011101130066891234567';
  const body = `00020101021229${String(account.length).padStart(2, '0')}${account}52040000530376454${String(formatted.length).padStart(2, '0')}${formatted}5802TH5913MUAY THAI GYM6007BANGKOK6304`;
  let crc = 0xffff;
  for (const code of new TextEncoder().encode(body)) {
    crc ^= code << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
    crc &= 0xffff;
  }
  return body + crc.toString(16).toUpperCase().padStart(4, '0');
}

function seed(): Db {
  const day = today();
  const local = 'tier-local';
  const packages = [
    pack('p-drop', 'Drop-in', 'รายครั้ง', 'DropIn', 1, 1, false, 500, 350, 1),
    pack('p-10', '10 Sessions', '10 ครั้ง', 'Sessions', 10, 60, false, 4500, 3200, 2),
    pack('p-week', '1 Week', '1 สัปดาห์', 'Weekly', null, 7, false, 3500, 2500, 3),
    pack('p-month', '1 Month', '1 เดือน', 'Monthly', null, 30, false, 9000, 6500, 4),
    pack('p-month-room', '1 Month + Room', '1 เดือน + ห้อง', 'Monthly', null, 30, true, 18000, 14000, 5),
    pack('p-3', '3 Months', '3 เดือน', 'MultiMonth', null, 90, false, 24000, 18000, 6),
  ];
  const rooms = [
    room('r1', 'Bungalow 1', 'บังกะโล 1', 'Private', 800, 4500, 12000),
    room('r2', 'Bungalow 2', 'บังกะโล 2', 'Private', 800, 4500, 12000),
    room('r3', 'Fan Room', 'ห้องพัดลม', 'Shared', 400, 2500, 7000),
    room('r4', 'Dorm Bed', 'เตียงหอพัก', 'Dorm', 250, 1500, 4000),
  ];
  const students: Student[] = [
    student('s-nicha', 'Nicha', '0811111111', 'nicha.line', 'nicha@muaythaigym.test', local, 'nicha0001'),
    student('s-arthit', 'Arthit', '0822222222', 'arthit', '', local, 'arthit0001'),
    student('s-mika', 'Mika Sato', '0833333333', '', 'mika@example.com', null, 'mika000001'),
    student('s-luca', 'Luca Rossi', '0844444444', 'luca', 'luca@example.com', null, 'luca000001'),
    student('s-wichai', 'Wichai', '0855555555', '', '', null, 'wichai0001'),
    student('s-mai', 'Mai', '0866666666', 'mai', '', local, 'mai0000001'),
    student('s-ploy', 'Ploy', '0877777777', '', '', null, 'ploy000001'),
  ];
  const sessions: Session[] = [];
  for (let offset = 0; offset < 8; offset++) {
    const date = addDays(day, offset);
    const week = dow(date);
    if (week === 0) continue;
    const morning = week === 2 || week === 4 || week === 6 ? 'ครูนอก' : 'ครูสมชาย';
    sessions.push(session(date, '07:30', '08:30', 'Muay Thai Basics', 'มวยไทยพื้นฐาน', 16, morning));
    sessions.push(session(date, '16:00', '17:30', 'All Levels', 'มวยไทยทั่วไป', 20, 'ครูอนันต์'));
    if (week === 2 || week === 4 || week === 6) sessions.push(session(date, '09:00', '10:00', 'Clinch', 'คลินช์', 12, 'ครูนอก'));
  }
  const nichaStart = addDays(day, -25);
  const nichaPass = membership('s-nicha', packages[3], 6500, nichaStart, null, 'Paid', null);
  const arthitPass = membership('s-arthit', packages[1], 3200, addDays(day, -15), 3, 'Paid', null);
  const maiPass = membership('s-mai', packages[2], 2500, addDays(day, -4), null, 'Paid', null);
  const lucaPass = membership('s-luca', packages[4], 18000, addDays(day, -2), null, 'Unpaid', 'line');
  const lucaPay = charge('s-luca', null, lucaPass.id, packages[4].nameTh, 18000, 'Public');
  lucaPass.paymentId = lucaPay.id;
  const morning = sessions.find((row) => row.date === day && row.start === '07:30');
  const afternoon = sessions.find((row) => row.date === day && row.start === '16:00');
  const bookings: Booking[] = [];
  const payments: Payment[] = [lucaPay];
  if (morning) {
    bookings.push(book('s-nicha', morning, nichaPass.id, 0, 'Paid', 'Class', false, ''));
    const mika = book('s-mika', morning, null, 500, 'Unpaid', 'Class', false, 'instagram');
    const mikaPay = charge('s-mika', mika.id, null, 'รายครั้ง', 500, 'Public');
    mika.paymentId = mikaPay.id;
    bookings.push(mika);
    payments.push(mikaPay);
    const wichai = book('s-wichai', morning, null, 500, 'Paid', 'WalkIn', true, 'walk-in');
    bookings.push(wichai);
  }
  if (afternoon) bookings.push(book('s-arthit', afternoon, arthitPass.id, 0, 'Paid', 'Class', false, ''));
  const slots: Slot[] = [
    { id: 'slot-luca', date: day, start: '10:00', end: '11:00', trainerId: 't-somchai', trainerName: 'ครูสมชาย', status: 'Requested', studentId: 's-luca', bookingId: 'b-luca-private' },
    { id: 'slot-ploy', date: day, start: '10:30', end: '11:30', trainerId: 't-nok', trainerName: 'ครูนอก', status: 'Accepted', studentId: 's-ploy', bookingId: 'b-ploy' },
    { id: 'slot-open', date: day, start: '11:00', end: '12:00', trainerId: 't-somchai', trainerName: 'ครูสมชาย', status: 'Open', studentId: null, bookingId: null },
  ];
  bookings.push({
    id: 'b-luca-private', studentId: 's-luca', kind: 'Private', sessionId: null, slotId: 'slot-luca', passId: lucaPass.id,
    status: 'Pending', paymentStatus: 'Paid', amountDue: 0, amountPaid: 0, source: 'line', checkedIn: false, paymentId: null, description: 'ส่วนตัว · ครูสมชาย',
  });
  const ployPay = charge('s-ploy', 'b-ploy', null, 'ส่วนตัว · ครูนอก', 800, 'Public');
  payments.push(ployPay);
  bookings.push({
    id: 'b-ploy', studentId: 's-ploy', kind: 'Private', sessionId: null, slotId: 'slot-ploy', passId: null,
    status: 'Confirmed', paymentStatus: 'Unpaid', amountDue: 800, amountPaid: 0, source: null, checkedIn: false, paymentId: ployPay.id, description: 'ส่วนตัว · ครูนอก',
  });
  return {
    students,
    passes: [nichaPass, arthitPass, maiPass, lucaPass],
    bookings,
    payments,
    stays: [
      { id: 'stay-nicha', roomId: 'r1', studentId: 's-nicha', checkIn: nichaStart, checkOut: addDays(nichaStart, 30), included: true, status: 'Reserved' },
      { id: 'stay-luca', roomId: 'r2', studentId: 's-luca', checkIn: addDays(day, -2), checkOut: addDays(day, 28), included: true, status: 'Reserved' },
    ],
    sessions,
    slots,
    closed: [{ id: 'closed-father', date: `${day.slice(0, 4)}-12-05`, reason: 'วันพ่อ' }],
    notes: [],
    tiers: [{ id: local, name: 'Local', nameTh: 'คนท้องถิ่น' }],
    packages,
    rooms,
    settings: {
      name: 'Muay Thai Gym', phone: '0891234567', lineId: '@muaythaigym', promptPayId: '0891234567', promptPayIdType: 'Mobile',
      cancellationNoticeHours: 24, noShowCountsAsUsed: true, lateCancelCountsAsUsed: true, privateSessionPrice: 800,
      merchantName: 'Muay Thai Gym', city: 'Bangkok', taglineTh: 'ค่ายมวยไทยในกรุงเทพฯ', taglineEn: 'A Muay Thai gym in Bangkok',
      address: '123 Sukhumvit 24, Khlong Tan, Bangkok', email: 'hello@muaythaigym.test', defaultLanguage: 'th',
    },
  };
}

function pack(pid: string, name: string, nameTh: string, kind: string, sessionCount: number | null, durationDays: number | null, includesAccommodation: boolean, publicPrice: number, localPrice: number, sortOrder: number) {
  return { id: pid, name, nameTh, description: '', descriptionTh: '', kind, sessionCount, durationDays, includesAccommodation, publicPrice, localPrice, isActive: true, sortOrder };
}

function room(rid: string, name: string, nameTh: string, type: string, night: number, week: number, month: number) {
  return { id: rid, name, nameTh, type, night, week, month };
}

function student(sid: string, displayName: string, phone: string, lineId: string, email: string, priceTierId: string | null, passToken: string): Student {
  return { id: sid, displayName, phone, lineId, email, notes: '', priceTierId, passToken };
}

function session(date: string, start: string, end: string, name: string, nameTh: string, capacity: number, trainerName: string): Session {
  return { id: id('class'), date, start, end, name, nameTh, capacity, trainerName, status: 'Scheduled' };
}

function membership(studentId: string, item: Db['packages'][number], price: number, startsOn: string, remaining: number | null, paymentStatus: string, source: string | null): Pass {
  const expires = item.durationDays ? addDays(startsOn, item.durationDays - 1) : null;
  return {
    id: id('pass'), studentId, name: item.name, nameTh: item.nameTh, kind: item.kind,
    sessionsTotal: item.sessionCount, sessionsRemaining: remaining ?? item.sessionCount, startsOn, expiresOn: expires,
    price, amountPaid: paymentStatus === 'Paid' ? price : 0, paymentStatus, includesAccommodation: item.includesAccommodation, source, paymentId: null,
  };
}

function book(studentId: string, row: Session, passId: string | null, amount: number, paymentStatus: string, kind: string, checkedIn: boolean, source: string): Booking {
  return {
    id: id('b'), studentId, kind, sessionId: row.id, slotId: null, passId, status: checkedIn ? 'Completed' : 'Confirmed',
    paymentStatus, amountDue: amount, amountPaid: paymentStatus === 'Paid' ? amount : 0, source: source || null,
    checkedIn, paymentId: null, description: `${row.nameTh} · ${row.date} ${row.start}`,
  };
}

function charge(studentId: string, bookingId: string | null, passId: string | null, description: string, amount: number, tierName: string): Payment {
  return { id: id('pay'), studentId, bookingId, passId, description, amount, status: 'Pending', method: 'PromptPay', promptPayPayload: promptPay(amount), hasSlip: false, tierName };
}

function load(): Db {
  const raw = localStorage.getItem(KEY);
  if (raw) {
    try { return JSON.parse(raw) as Db; } catch { /* reseed */ }
  }
  const db = seed();
  localStorage.setItem(KEY, JSON.stringify(db));
  return db;
}

function save(db: Db): void {
  localStorage.setItem(KEY, JSON.stringify(db));
}

function fail(code: string): never {
  throw new Error(code);
}

function userFrom(token: string | null): User | null {
  if (!token?.startsWith('desk:')) return null;
  return users.find((row) => row.email === token.slice(5)) ?? null;
}

function nameOf(db: Db, studentId: string): string {
  return db.students.find((row) => row.id === studentId)?.displayName ?? '—';
}

function home(db: Db) {
  const taken = (sessionId: string) => db.bookings.filter((row) => row.sessionId === sessionId && row.status !== 'Cancelled').length;
  return {
    gym: {
      name: 'Muay Thai Gym', slug: 'muay-thai-gym', taglineTh: db.settings.taglineTh, taglineEn: db.settings.taglineEn,
      address: db.settings.address, phone: db.settings.phone, lineId: db.settings.lineId,
    },
    upcoming: db.sessions.filter((row) => row.date >= today() && row.status === 'Scheduled').map((row) => ({
      id: row.id, name: row.name, nameTh: row.nameTh, date: row.date, startTime: row.start, endTime: row.end,
      spotsLeft: Math.max(0, row.capacity - taken(row.id)), trainerName: row.trainerName, status: row.status, capacity: row.capacity, booked: taken(row.id),
    })),
    packages: db.packages.map((row) => ({
      id: row.id, name: row.name, nameTh: row.nameTh, description: row.description, descriptionTh: row.descriptionTh,
      publicPrice: row.publicPrice, includesAccommodation: row.includesAccommodation, durationDays: row.durationDays, sessionCount: row.sessionCount, kind: row.kind,
    })),
    rooms: db.rooms.map((row) => ({
      id: row.id, name: row.name, nameTh: row.nameTh, type: row.type, pricePerNight: row.night, pricePerWeek: row.week, pricePerMonth: row.month,
      free: !db.stays.some((stay) => stay.roomId === row.id && stay.status !== 'Cancelled' && stay.checkIn <= today() && stay.checkOut > today()),
    })),
    slots: db.slots.filter((row) => row.status === 'Open' && row.date >= today()).map((row) => ({
      id: row.id, trainerId: row.trainerId, trainerName: row.trainerName, date: row.date, startTime: row.start, endTime: row.end,
    })),
  };
}

function ensureStudent(db: Db, name: string, phone: string, lineId?: string, email?: string): Student {
  const found = db.students.find((row) => row.phone === phone);
  if (found) return found;
  const created = student(id('s'), name, phone, lineId ?? '', email ?? '', null, id('token'));
  db.students.push(created);
  return created;
}

function passView(db: Db, person: Student) {
  const pays = db.payments.filter((row) => row.studentId === person.id);
  const upcoming = db.bookings.filter((row) => row.studentId === person.id && row.status !== 'Cancelled').map((row) => {
    const session = db.sessions.find((item) => item.id === row.sessionId);
    const slot = db.slots.find((item) => item.id === row.slotId);
    return {
      bookingId: row.id,
      title: session?.nameTh ?? 'ส่วนตัว',
      date: session?.date ?? slot?.date ?? today(),
      startTime: session?.start ?? slot?.start ?? '',
      status: row.status,
      amountDue: row.amountDue,
      paymentId: row.paymentId,
      checkedIn: row.checkedIn,
      kind: row.kind,
    };
  });
  return {
    studentId: person.id,
    studentName: person.displayName,
    phone: person.phone,
    lineId: person.lineId,
    email: person.email,
    priceTierName: null,
    passToken: person.passToken,
    packages: db.passes.filter((row) => row.studentId === person.id).map((row) => ({
      id: row.id, name: row.name, nameTh: row.nameTh, kind: row.kind, sessionsTotal: row.sessionsTotal, sessionsRemaining: row.sessionsRemaining,
      startsOn: row.startsOn, expiresOn: row.expiresOn, status: 'Active', paymentStatus: row.paymentStatus, price: row.price, amountPaid: row.amountPaid,
      includesAccommodation: row.includesAccommodation, paymentId: row.paymentId, source: row.source,
    })),
    upcoming,
    rooms: db.stays.filter((row) => row.studentId === person.id).map((row) => ({
      id: row.id,
      roomName: db.rooms.find((room) => room.id === row.roomId)?.name ?? 'Room',
      roomNameTh: db.rooms.find((room) => room.id === row.roomId)?.nameTh ?? null,
      checkIn: row.checkIn, checkOut: row.checkOut, status: row.status, price: 0, includedInPackage: row.included,
    })),
    payments: pays.map((row) => ({ ...row, parentDue: row.amount, parentPaid: row.status === 'Paid' ? row.amount : 0 })),
    notifications: db.notes,
  };
}

function todayView(db: Db, who: User | null) {
  const day = today();
  const classes = db.sessions.filter((row) => row.date === day && row.status === 'Scheduled');
  const privates = db.slots.filter((row) => row.date === day && (!who?.trainerId || row.trainerId === who.trainerId));
  const paid = db.payments.filter((row) => row.status === 'Paid');
  return {
    date: day,
    dateLabel: day.split('-').reverse().join('/'),
    weekdayTh: new Intl.DateTimeFormat('th-TH', { weekday: 'long', timeZone: 'Asia/Bangkok' }).format(new Date()),
    weekdayEn: new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'Asia/Bangkok' }).format(new Date()),
    gymClosed: db.closed.some((row) => row.date === day),
    monthRevenue: paid.reduce((sum, row) => sum + row.amount, 0) + 12700,
    revenueByTier: [
      { tierName: 'Local', amount: 12200 },
      { tierName: 'Public', amount: 500 + paid.filter((row) => row.tierName === 'Public').reduce((sum, row) => sum + row.amount, 0) },
    ],
    classes: classes.map((row) => ({
      sessionId: row.id, name: row.name, nameTh: row.nameTh, startTime: row.start, endTime: row.end,
      booked: db.bookings.filter((item) => item.sessionId === row.id && item.status !== 'Cancelled').length,
      capacity: row.capacity, trainerName: row.trainerName,
      roster: db.bookings.filter((item) => item.sessionId === row.id && item.status !== 'Cancelled').map((item) => ({
        bookingId: item.id, studentId: item.studentId, name: nameOf(db, item.studentId), checkedIn: item.checkedIn,
        paymentStatus: item.paymentStatus, amountDue: item.amountDue, sessionsRemaining: db.passes.find((pass) => pass.id === item.passId)?.sessionsRemaining ?? null,
        packageNameTh: db.passes.find((pass) => pass.id === item.passId)?.nameTh ?? null, paymentId: item.paymentId,
      })),
    })),
    privates: privates.map((row) => {
      const booking = db.bookings.find((item) => item.id === row.bookingId);
      return {
        slotId: row.id, bookingId: row.bookingId, trainerName: row.trainerName, trainerId: row.trainerId, startTime: row.start, endTime: row.end,
        status: row.status, studentName: row.studentId ? nameOf(db, row.studentId) : null, amountDue: booking?.amountDue ?? 0, paymentId: booking?.paymentId ?? null,
      };
    }),
    expiring: db.passes.filter((row) => row.expiresOn && row.expiresOn >= day && row.expiresOn <= addDays(day, 7)).map((row) => ({
      studentPackageId: row.id, studentId: row.studentId, studentName: nameOf(db, row.studentId), packageNameTh: row.nameTh, expiresOn: row.expiresOn, sessionsRemaining: row.sessionsRemaining, kind: row.kind,
    })),
    unpaid: db.payments.filter((row) => row.status === 'Pending').map((row) => ({
      paymentId: row.id, studentId: row.studentId, studentName: nameOf(db, row.studentId), description: row.description, amount: row.amount,
    })),
    rooms: db.rooms.map((row) => {
      const stay = db.stays.find((item) => item.roomId === row.id && item.status !== 'Cancelled' && item.checkIn <= day && item.checkOut > day);
      return { roomId: row.id, name: row.name, nameTh: row.nameTh, type: row.type, state: stay ? 'occupied' : 'free', guestName: stay ? nameOf(db, stay.studentId) : null, until: stay?.checkOut ?? null };
    }),
  };
}

export function deskHandle(path: string, method: string, rawBody: BodyInit | null | undefined, token: string | null): unknown {
  const db = load();
  const url = new URL(path, 'http://local');
  const body = typeof rawBody === 'string' && rawBody ? JSON.parse(rawBody) as Record<string, string> : {};
  const who = userFrom(token);
  const parts = url.pathname.split('/').filter(Boolean);

  if (method === 'POST' && url.pathname === '/api/auth/login') {
    const found = users.find((row) => row.email === body['email'] && row.password === body['password']);
    if (!found) fail('invalid_credentials');
    return { token: `desk:${found.email}`, role: found.role, displayName: found.name, gymId: 'gym', gymSlug: 'muay-thai-gym', preferredLanguage: 'th', studentId: found.studentId, trainerId: found.trainerId };
  }

  const publicMatch = url.pathname.match(/^\/api\/public\/([^/]+)(?:\/(.*))?$/);
  if (publicMatch) {
    const rest = publicMatch[2] ?? '';
    if (method === 'GET' && rest === '') return home(db);
    if (method === 'GET' && rest.startsWith('passes/')) {
      const person = db.students.find((row) => row.passToken === rest.slice(7));
      if (!person) fail('not_found');
      return passView(db, person);
    }
    if (method === 'POST' && rest === 'class-bookings') return bookClass(db, body);
    if (method === 'POST' && rest === 'private-requests') return requestPrivate(db, body);
    if (method === 'POST' && rest === 'package-purchases') return buyPackage(db, body);
  }

  if (!who) fail('forbidden');
  if (method === 'GET' && url.pathname === '/api/today') return todayView(db, who);
  if (method === 'GET' && url.pathname === '/api/me/pass') {
    const person = db.students.find((row) => row.id === who.studentId);
    if (!person) fail('forbidden');
    return passView(db, person);
  }
  if (method === 'GET' && url.pathname === '/api/schedule') return schedule(db, url);
  if (method === 'POST' && url.pathname === '/api/schedule/closed-days') {
    db.closed.push({ id: id('closed'), date: body['date'], reason: body['reason'] ?? '' });
    save(db);
    return {};
  }
  if (method === 'POST' && url.pathname.startsWith('/api/checkin/')) return checkIn(db, parts[2]);
  if (method === 'POST' && url.pathname === '/api/bookings/walk-ins') return walkIn(db, body);
  if (method === 'POST' && url.pathname === '/api/bookings/classes') return bookClass(db, { ...body, studentId: who.studentId ?? '' });
  if (method === 'POST' && url.pathname === '/api/bookings/privates') return requestPrivate(db, { ...body, studentId: who.studentId ?? '' });
  if (method === 'POST' && /\/api\/privates\/[^/]+\/accept$/.test(url.pathname)) return setSlot(db, parts[2], 'Accepted');
  if (method === 'POST' && /\/api\/privates\/[^/]+\/decline$/.test(url.pathname)) return setSlot(db, parts[2], 'Open');
  if (method === 'GET' && url.pathname.startsWith('/api/payments/')) return paymentView(db, parts[2]);
  if (method === 'POST' && url.pathname.endsWith('/mark-paid')) return markPaid(db, parts[2], body);
  if (method === 'POST' && url.pathname.endsWith('/slip')) {
    const payment = db.payments.find((row) => row.id === parts[2]);
    if (!payment) fail('not_found');
    payment.hasSlip = true;
    save(db);
    return paymentView(db, payment.id);
  }
  if (method === 'GET' && url.pathname === '/api/students') {
    const q = (url.searchParams.get('q') ?? '').toLowerCase();
    return db.students.filter((row) => !q || row.displayName.toLowerCase().includes(q) || row.phone.includes(q)).map((row) => ({
      id: row.id, displayName: row.displayName, phone: row.phone, lineId: row.lineId,
      priceTierName: db.tiers.find((tier) => tier.id === row.priceTierId)?.name ?? null,
      passSummary: db.passes.find((pass) => pass.studentId === row.id)?.nameTh ?? null,
    }));
  }
  if (method === 'POST' && url.pathname === '/api/students') {
    ensureStudent(db, body['displayName'], body['phone']);
    save(db);
    return {};
  }
  if (method === 'GET' && url.pathname.startsWith('/api/students/')) {
    const person = db.students.find((row) => row.id === parts[2]);
    if (!person) fail('not_found');
    return { ...person, priceTierName: db.tiers.find((tier) => tier.id === person.priceTierId)?.name ?? null, pass: passView(db, person) };
  }
  if (method === 'PUT' && url.pathname.endsWith('/tier')) {
    const person = db.students.find((row) => row.id === parts[2]);
    if (!person) fail('not_found');
    person.priceTierId = body['priceTierId'] || null;
    save(db);
    return {};
  }
  if (method === 'GET' && url.pathname === '/api/packages/tiers') return db.tiers.map((row) => ({ ...row, isHidden: true, isActive: true }));
  if (method === 'GET' && url.pathname === '/api/packages') {
    return db.packages.map((row) => ({
      ...row,
      tierPrices: [{ priceTierId: 'tier-local', tierName: 'Local', mode: 'FixedPrice', amount: row.localPrice, resolvedPrice: row.localPrice }],
    }));
  }
  if (method === 'PUT' && url.pathname.startsWith('/api/packages/')) {
    const item = db.packages.find((row) => row.id === parts[2]);
    if (!item) fail('not_found');
    item.publicPrice = Number(body['publicPrice']);
    const tiers = body['tierPrices'] as unknown as { amount: number }[] | undefined;
    if (tiers?.[0]) item.localPrice = Number(tiers[0].amount);
    save(db);
    return item;
  }
  if (method === 'GET' && url.pathname === '/api/rooms') {
    return db.rooms.map((row) => ({ id: row.id, name: row.name, nameTh: row.nameTh, publicPricePerNight: row.night, publicPricePerWeek: row.week, publicPricePerMonth: row.month }));
  }
  if (method === 'GET' && url.pathname === '/api/rooms/occupancy') {
    return db.stays.filter((row) => row.status !== 'Cancelled').map((row) => ({
      id: row.id, roomName: db.rooms.find((room) => room.id === row.roomId)?.name ?? '', roomNameTh: db.rooms.find((room) => room.id === row.roomId)?.nameTh ?? null,
      guestName: nameOf(db, row.studentId), checkIn: row.checkIn, checkOut: row.checkOut,
    }));
  }
  if (method === 'GET' && url.pathname === '/api/settings') return db.settings;
  if (method === 'PUT' && url.pathname === '/api/settings') {
    Object.assign(db.settings, body);
    save(db);
    return db.settings;
  }
  if (method === 'GET' && url.pathname === '/api/notifications') return db.notes;
  if (method === 'POST' && url.pathname.endsWith('/read')) return {};
  fail('not_found');
}

function schedule(db: Db, url: URL) {
  const from = url.searchParams.get('from') ?? today();
  const to = url.searchParams.get('to') ?? addDays(from, 6);
  const taken = (sessionId: string) => db.bookings.filter((row) => row.sessionId === sessionId && row.status !== 'Cancelled').length;
  return {
    from, to,
    classes: db.sessions.filter((row) => row.date >= from && row.date <= to).map((row) => ({
      id: row.id, date: row.date, startTime: row.start, endTime: row.end, name: row.name, nameTh: row.nameTh, status: row.status,
      booked: taken(row.id), capacity: row.capacity, trainerName: row.trainerName,
    })),
    privates: db.slots.filter((row) => row.date >= from && row.date <= to).map((row) => ({
      id: row.id, date: row.date, startTime: row.start, endTime: row.end, status: row.status, trainerName: row.trainerName,
      studentName: row.studentId ? nameOf(db, row.studentId) : null, trainerId: row.trainerId,
    })),
    rooms: db.stays.filter((row) => row.status !== 'Cancelled').map((row) => ({
      id: row.id, roomName: db.rooms.find((room) => room.id === row.roomId)?.name ?? '', roomNameTh: db.rooms.find((room) => room.id === row.roomId)?.nameTh ?? null,
      checkIn: row.checkIn, checkOut: row.checkOut, guestName: nameOf(db, row.studentId),
    })),
  };
}

function bookClass(db: Db, body: Record<string, string>) {
  const row = db.sessions.find((item) => item.id === body['classSessionId']);
  if (!row) fail('not_found');
  const person = body['studentId']
    ? db.students.find((item) => item.id === body['studentId']) ?? fail('not_found')
    : ensureStudent(db, body['displayName'], body['phone'], body['lineId']);
  if (db.bookings.some((item) => item.sessionId === row.id && item.studentId === person.id && item.status !== 'Cancelled')) fail('already_booked');
  const count = db.bookings.filter((item) => item.sessionId === row.id && item.status !== 'Cancelled').length;
  if (count >= row.capacity) fail('class_full');
  const covered = db.passes.find((item) => item.studentId === person.id && item.paymentStatus !== 'Cancelled' && (item.sessionsRemaining === null || item.sessionsRemaining > 0));
  const amount = covered ? 0 : 500;
  const booking = book(person.id, row, covered?.id ?? null, amount, amount === 0 ? 'Paid' : 'Unpaid', 'Class', false, body['source'] ?? '');
  let payment: Payment | null = null;
  if (amount > 0) {
    payment = charge(person.id, booking.id, null, row.nameTh, amount, person.priceTierId ? 'Local' : 'Public');
    if (person.priceTierId) {
      payment.amount = 350;
      payment.promptPayPayload = promptPay(350);
      booking.amountDue = 350;
    }
    booking.paymentId = payment.id;
    db.payments.push(payment);
  }
  db.bookings.push(booking);
  save(db);
  return { bookingId: booking.id, passToken: person.passToken, amountDue: booking.amountDue, paymentId: payment?.id ?? null, promptPayPayload: payment?.promptPayPayload ?? null, status: amount ? 'pending' : 'paid' };
}

function requestPrivate(db: Db, body: Record<string, string>) {
  const slot = db.slots.find((row) => row.id === body['slotId']);
  if (!slot || slot.status !== 'Open') fail('slot_unavailable');
  const person = body['studentId']
    ? db.students.find((item) => item.id === body['studentId']) ?? fail('not_found')
    : ensureStudent(db, body['displayName'], body['phone'], body['lineId']);
  const payment = charge(person.id, null, null, `ส่วนตัว · ${slot.trainerName}`, 800, 'Public');
  const booking: Booking = {
    id: id('b'), studentId: person.id, kind: 'Private', sessionId: null, slotId: slot.id, passId: null, status: 'Pending',
    paymentStatus: 'Unpaid', amountDue: 800, amountPaid: 0, source: body['source'] ?? null, checkedIn: false, paymentId: payment.id, description: payment.description,
  };
  payment.bookingId = booking.id;
  slot.status = 'Requested';
  slot.studentId = person.id;
  slot.bookingId = booking.id;
  db.bookings.push(booking);
  db.payments.push(payment);
  save(db);
  return { bookingId: booking.id, passToken: person.passToken, amountDue: 800, paymentId: payment.id, promptPayPayload: payment.promptPayPayload, status: 'pending' };
}

function buyPackage(db: Db, body: Record<string, string>) {
  const item = db.packages.find((row) => row.id === body['packageId']);
  if (!item) fail('not_found');
  const person = ensureStudent(db, body['displayName'], body['phone'], body['lineId'], body['email']);
  const local = (body['discountCode'] ?? '').toUpperCase() === 'LOCAL' || !!person.priceTierId;
  const price = local ? item.localPrice : item.publicPrice;
  if (item.includesAccommodation) {
    const clash = db.stays.some((stay) => stay.roomId === body['roomId'] && stay.status !== 'Cancelled' && stay.checkIn < body['checkOut'] && body['checkIn'] < stay.checkOut);
    if (clash) fail('room_taken');
    db.stays.push({ id: id('stay'), roomId: body['roomId'], studentId: person.id, checkIn: body['checkIn'], checkOut: body['checkOut'], included: true, status: 'Reserved' });
  }
  const membershipRow = membership(person.id, item, price, body['checkIn'] || today(), null, 'Unpaid', body['source'] ?? null);
  const payment = charge(person.id, null, membershipRow.id, item.nameTh, price, local ? 'Local' : 'Public');
  membershipRow.paymentId = payment.id;
  db.passes.push(membershipRow);
  db.payments.push(payment);
  save(db);
  return { studentPackageId: membershipRow.id, passToken: person.passToken, amountDue: price, paymentId: payment.id, promptPayPayload: payment.promptPayPayload, status: 'pending' };
}

function checkIn(db: Db, bookingId: string) {
  const booking = db.bookings.find((row) => row.id === bookingId);
  if (!booking) fail('not_found');
  booking.checkedIn = true;
  booking.status = 'Completed';
  const pass = db.passes.find((row) => row.id === booking.passId);
  if (pass?.sessionsRemaining) pass.sessionsRemaining -= 1;
  save(db);
  return { bookingId, name: nameOf(db, booking.studentId), checkedIn: true, sessionsRemaining: pass?.sessionsRemaining ?? null };
}

function walkIn(db: Db, body: Record<string, string>) {
  const person = ensureStudent(db, body['displayName'], body['phone']);
  const created = bookClass(db, { ...body, displayName: person.displayName, phone: person.phone, studentId: person.id });
  const booking = db.bookings.find((row) => row.id === created.bookingId);
  if (booking) {
    booking.checkedIn = true;
    booking.kind = 'WalkIn';
  }
  save(db);
  return created;
}

function setSlot(db: Db, slotId: string, status: string) {
  const slot = db.slots.find((row) => row.id === slotId);
  if (!slot) fail('not_found');
  const booking = db.bookings.find((row) => row.id === slot.bookingId);
  if (status === 'Accepted') {
    slot.status = 'Accepted';
    if (booking) booking.status = 'Confirmed';
  } else {
    slot.status = 'Open';
    slot.studentId = null;
    slot.bookingId = null;
    if (booking) booking.status = 'Cancelled';
  }
  save(db);
  return {};
}

function paymentView(db: Db, paymentId: string) {
  const payment = db.payments.find((row) => row.id === paymentId);
  if (!payment) fail('not_found');
  const booking = db.bookings.find((row) => row.id === payment.bookingId);
  const pass = db.passes.find((row) => row.id === payment.passId);
  return {
    ...payment,
    studentName: nameOf(db, payment.studentId),
    parentDue: booking?.amountDue ?? pass?.price ?? payment.amount,
    parentPaid: booking?.amountPaid ?? pass?.amountPaid ?? (payment.status === 'Paid' ? payment.amount : 0),
    promptPayPayload: payment.status === 'Pending' ? payment.promptPayPayload : null,
  };
}

function markPaid(db: Db, paymentId: string, body: Record<string, string>) {
  const payment = db.payments.find((row) => row.id === paymentId);
  if (!payment) fail('not_found');
  const amount = Number(body['amount'] || payment.amount);
  payment.status = 'Paid';
  payment.method = body['method'] || 'Cash';
  payment.amount = amount;
  const booking = db.bookings.find((row) => row.id === payment.bookingId);
  if (booking) {
    booking.amountPaid += amount;
    booking.paymentStatus = booking.amountPaid >= booking.amountDue ? 'Paid' : 'PartiallyPaid';
  }
  const pass = db.passes.find((row) => row.id === payment.passId);
  if (pass) {
    pass.amountPaid += amount;
    pass.paymentStatus = pass.amountPaid >= pass.price ? 'Paid' : 'PartiallyPaid';
  }
  save(db);
  return paymentView(db, payment.id);
}
