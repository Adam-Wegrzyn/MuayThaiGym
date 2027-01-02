import {
  dtvByToken, dtvDetail, dtvIssue, dtvList, dtvMarkPaid, dtvPublic, dtvSaveSettings, dtvSettings,
  armOwnerDtvDemo, dtvStart, dtvStatus, dtvSubmit, dtvSummary, ensureDtv,
} from './dtv-desk';
import { addSection, ensurePage, focusImage, moveSection, putImage, readPage, saveSection, saveTrust } from './page-desk';
import { phoneKey, samePhone } from './phone';

const KEY = 'camp-desk-v2';

interface User {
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
  descriptionEn?: string;
  amount: number;
  status: string;
  method: string;
  promptPayPayload: string | null;
  hasSlip: boolean;
  tierName: string;
  createdOn?: string;
  paidOn?: string | null;
  bucket?: string;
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
  templates?: { id: string; name: string; nameTh: string; dayOfWeek: number; localStartTime: string; durationMinutes: number; capacity: number; trainerId: string | null; isActive: boolean }[];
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
    dtvEligible?: boolean;
    sessionsPerWeek?: number | null;
  }[];
  rooms: {
    id: string;
    name: string;
    nameTh: string;
    type: string;
    night: number;
    week: number;
    month: number;
    isActive?: boolean;
    photo?: string;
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
    mapsUrl?: string;
    email: string;
    defaultLanguage: string;
    satCertified?: boolean;
  };
  owners?: { id: string; displayName: string; email: string }[];
  trainers?: { id: string; displayName: string; displayNameTh: string | null; bio: string | null; phone: string | null; lineId: string | null; email: string | null; color: string; isActive: boolean }[];
  settingsMore?: {
    satCertificateNumber?: string;
    offerDtvPrograms?: boolean;
    legalName?: string;
    signatoryName?: string;
    dtvTurnaroundEn?: string;
    dtvTurnaroundTh?: string;
    dtvRefundEn?: string;
    dtvRefundTh?: string;
  };
  dtvApps?: unknown[];
  page?: unknown;
  dtvFunnel?: { source: string; step: string }[];
  demoRole: 'owner' | 'trainer' | 'student' | null;
}

function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
}

function dayOfMonth(day: number): string {
  const iso = today();
  const [year, month] = iso.split('-').map(Number);
  const last = new Date(year, month, 0).getDate();
  return `${iso.slice(0, 8)}${String(Math.min(day, last)).padStart(2, '0')}`;
}

function lastMonthDay(day: number): string {
  const [year, month] = today().split('-').map(Number);
  const previous = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
  const last = new Date(previous.year, previous.month, 0).getDate();
  return `${previous.year}-${String(previous.month).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`;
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

function seed(): Db {
  const day = today();
  const packages = [
    pack('p-drop', 'Drop-in', 'รายครั้ง', 'DropIn', 1, 1, false, 500, 350, 1),
    pack('p-10', '10 Sessions', '10 ครั้ง', 'Sessions', 10, 60, false, 4500, 3200, 2),
    pack('p-week', '1 Week', '1 สัปดาห์', 'Weekly', null, 7, false, 3500, 2500, 3),
    pack('p-month', '1 Month', '1 เดือน', 'Monthly', null, 30, false, 9000, 6500, 4),
    pack('p-month-room', '1 Month + Room', '1 เดือน + ห้อง', 'Monthly', null, 30, true, 18000, 14000, 5),
    pack('p-3', '3 Months', '3 เดือน', 'MultiMonth', null, 90, false, 24000, 18000, 6),
    pack('p-dtv-1', '6 months, 1 session a day', '6 เดือน วันละ 1 เซสชัน', 'MultiMonth', null, 180, false, 45000, 45000, 8),
    pack('p-dtv-2', '6 months, morning and evening', '6 เดือน เช้าและเย็น', 'MultiMonth', null, 180, false, 54000, 54000, 9),
  ];
  const one = packages.find((row) => row.id === 'p-dtv-1');
  const two = packages.find((row) => row.id === 'p-dtv-2');
  if (one) { one.dtvEligible = true; one.sessionsPerWeek = 6; one.description = 'Accommodation and meals are not included.'; one.descriptionTh = 'ที่พักและอาหารไม่รวม'; }
  if (two) { two.dtvEligible = true; two.sessionsPerWeek = 12; two.description = 'Accommodation and meals are not included.'; two.descriptionTh = 'ที่พักและอาหารไม่รวม'; }
  const rooms = [
    room('r1', 'Bungalow 1', 'บังกะโล 1', 'Private', 800, 4500, 12000),
    room('r2', 'Bungalow 2', 'บังกะโล 2', 'Private', 800, 4500, 12000),
    room('r3', 'Fan Room', 'ห้องพัดลม', 'Shared', 400, 2500, 7000),
    room('r4', 'Dorm Bed', 'เตียงหอพัก', 'Dorm', 250, 1500, 4000),
  ];
  const sessions: Session[] = [];
  for (let offset = 0; offset < 8; offset++) {
    const date = addDays(day, offset);
    const week = dow(date);
    if (week === 0) continue;
    const morning = week === 2 || week === 4 || week === 6 ? 'Trainer B' : 'Trainer A';
    sessions.push(session(date, '07:30', '08:30', 'Muay Thai Basics', 'มวยไทยพื้นฐาน', 16, morning));
    sessions.push(session(date, '16:00', '17:30', 'All Levels', 'มวยไทยทั่วไป', 20, 'Trainer C'));
    if (week === 2 || week === 4 || week === 6) sessions.push(session(date, '09:00', '10:00', 'Clinch', 'คลินช์', 12, 'Trainer B'));
  }
  const slots: Slot[] = [
    { id: 'slot-open', date: day, start: '11:00', end: '12:00', trainerId: 't-demo', trainerName: 'Trainer A', status: 'Open', studentId: null, bookingId: null },
  ];
  return {
    students: [],
    passes: [],
    bookings: [],
    payments: [],
    stays: [],
    sessions,
    slots,
    closed: [{ id: 'closed-father', date: `${day.slice(0, 4)}-12-05`, reason: 'วันพ่อ' }],
    notes: [],
    tiers: [{ id: 'tier-local', name: 'Local', nameTh: 'คนท้องถิ่น' }],
    packages,
    rooms,
    demoRole: null,
    settings: {
      name: 'Kontong Muay Thai', phone: '', lineId: '@kontongmuaythai', promptPayId: '', promptPayIdType: 'Mobile',
      cancellationNoticeHours: 24, noShowCountsAsUsed: true, lateCancelCountsAsUsed: true, privateSessionPrice: 800,
      merchantName: 'Kontong Muay Thai', city: 'Samut Prakan', taglineTh: 'ค่ายมวยกรทอง มวยไทยมากว่า 35 ปี', taglineEn: 'Kontong Muay Thai. Over 35 years.',
      address: '29/3 Sisa Chorakhe Yai, Bang Sao Thong, Samut Prakan 10570',
      mapsUrl: 'https://maps.app.goo.gl/Dn52g36x7DbmbXxL6',
      email: '', defaultLanguage: 'th',
    },
    owners: [{ id: 'owner-demo', displayName: 'Demo Owner', email: 'owner@kontong.demo' }],
    trainers: [
      { id: 't-demo', displayName: 'Trainer A', displayNameTh: 'ครูเอ', bio: null, phone: '080-000-1001', lineId: null, email: 'trainer@kontong.demo', color: '#D83A2E', isActive: true },
      { id: 't-b', displayName: 'Trainer B', displayNameTh: 'ครูบี', bio: null, phone: '080-000-1002', lineId: null, email: null, color: '#D83A2E', isActive: true },
      { id: 't-c', displayName: 'Trainer C', displayNameTh: 'ครูซี', bio: null, phone: '080-000-1003', lineId: null, email: null, color: '#D83A2E', isActive: true },
    ],
  };
}

function fillDemo(db: Db): void {
  const day = today();
  const local = 'tier-local';
  const mali = student('s-mali', 'Mali Demo', '080-000-0001', '', '', local, id('token'));
  const arun = student('s-arun', 'Arun Demo', '080-000-0002', '', '', local, id('token'));
  const guest = student('s-guest', 'Guest Demo', '080-000-0003', '', '', null, id('token'));
  const walker = student('s-walker', 'Walker Demo', '080-000-0004', '', '', null, id('token'));
  const kian = student('s-kian', 'Kian Demo', '080-000-0005', '', '', null, id('token'));
  db.students.push(mali, arun, guest, walker, kian);
  const month = db.packages.find((row) => row.id === 'p-month');
  const ten = db.packages.find((row) => row.id === 'p-10');
  if (month) {
    const pass = membership('s-mali', month, month.localPrice, addDays(day, -26), null, 'Paid', null);
    pass.expiresOn = addDays(day, 4);
    pass.sessionsTotal = 10;
    pass.sessionsRemaining = 0;
    const paid = charge('s-mali', null, pass.id, month.nameTh, month.localPrice, 'Local', 'package', month.name);
    settle(paid, pass.startsOn, 'Cash');
    pass.paymentId = paid.id;
    db.passes.push(pass);
    db.payments.push(paid);
  }
  if (ten) {
    const started = addDays(day, -10);
    const pass = membership('s-arun', ten, ten.localPrice, started, 3, 'Paid', null);
    const paid = charge('s-arun', null, pass.id, ten.nameTh, ten.localPrice, 'Local', 'package', ten.name);
    settle(paid, started, 'PromptPay');
    pass.paymentId = paid.id;
    db.passes.push(pass);
    db.payments.push(paid);
  }
  const morning = db.sessions.find((row) => row.date === day && row.start === '07:30');
  const afternoon = db.sessions.find((row) => row.date === day && row.start === '16:00');
  if (morning) {
    const unpaid = book('s-guest', morning, null, 500, 'Unpaid', 'Class', false, 'demo');
    const payment = charge('s-guest', unpaid.id, null, morning.nameTh, 500, 'Public', 'dropin', morning.name);
    unpaid.paymentId = payment.id;
    db.bookings.push(unpaid);
    db.payments.push(payment);
    const done = book('s-walker', morning, null, 500, 'Paid', 'WalkIn', true, 'demo');
    const paid = charge('s-walker', done.id, null, morning.nameTh, 500, 'Public', 'dropin', morning.name);
    settle(paid, day, 'Cash');
    done.paymentId = paid.id;
    db.bookings.push(done);
    db.payments.push(paid);
  }
  if (afternoon) {
    const arunPass = db.passes.find((row) => row.studentId === 's-arun');
    db.bookings.push(book('s-arun', afternoon, arunPass?.id ?? null, 0, 'Paid', 'Class', false, 'demo'));
  }
  db.stays.push({
    id: 'stay-mali', roomId: 'r1', studentId: 's-mali', checkIn: addDays(day, -5), checkOut: addDays(day, 25), included: true, status: 'Reserved',
  });
  const requested: Slot = { id: 'slot-ask', date: day, start: '10:00', end: '11:00', trainerId: 't-demo', trainerName: 'Trainer A', status: 'Requested', studentId: 's-kian', bookingId: 'b-kian' };
  const accepted: Slot = { id: 'slot-yes', date: day, start: '10:30', end: '11:30', trainerId: 't-demo', trainerName: 'Trainer A', status: 'Accepted', studentId: 's-arun', bookingId: 'b-arun-private' };
  db.slots.push(requested, accepted);
  db.bookings.push({
    id: 'b-kian', studentId: 's-kian', kind: 'Private', sessionId: null, slotId: 'slot-ask', passId: null,
    status: 'Pending', paymentStatus: 'Unpaid', amountDue: 800, amountPaid: 0, source: 'demo', checkedIn: false, paymentId: null, description: 'ส่วนตัว · Trainer A',
  });
  const kianPay = charge('s-kian', 'b-kian', null, 'ส่วนตัว · Trainer A', 800, 'Public', 'private', 'Private · Trainer A');
  db.payments.push(kianPay);
  const early = dayOfMonth(3);
  if (early < day) income(db, 's-walker', 'รายครั้ง', 'Drop-in', 500, 'Public', 'dropin', early, 'Cash');
  const mid = dayOfMonth(9);
  if (mid < day) income(db, 's-kian', 'ส่วนตัว', 'Private', 800, 'Public', 'private', mid, 'PromptPay');
  const roomDay = dayOfMonth(14);
  if (roomDay < day) income(db, 's-guest', 'เตียงหอพัก', 'Dorm Bed', 1500, 'Public', 'room', roomDay, 'Cash');
  const late = dayOfMonth(24);
  if (late < day) income(db, 's-mali', '1 สัปดาห์', '1 Week', 2500, 'Local', 'package', late, 'Cash');
  income(db, 's-arun', '1 เดือน', '1 Month', 9000, 'Public', 'package', lastMonthDay(12), 'PromptPay');
  income(db, 's-walker', 'รายครั้ง', 'Drop-in', 500, 'Public', 'dropin', lastMonthDay(20), 'Cash');
  const kianBooking = db.bookings.find((row) => row.id === 'b-kian');
  if (kianBooking) kianBooking.paymentId = kianPay.id;
  db.bookings.push({
    id: 'b-arun-private', studentId: 's-arun', kind: 'Private', sessionId: null, slotId: 'slot-yes', passId: null,
    status: 'Confirmed', paymentStatus: 'Paid', amountDue: 0, amountPaid: 0, source: 'demo', checkedIn: false, paymentId: null, description: 'ส่วนตัว · Trainer A',
  });
}

export function beginDemo(role: 'owner' | 'trainer' | 'student'): {
  token: string; role: string; displayName: string; gymId: string; gymSlug: string; preferredLanguage: string; studentId: string | null; trainerId: string | null;
} {
  const db = seed();
  db.demoRole = role;
  fillDemo(db);
  if (role === 'owner') armOwnerDtvDemo(db, () => save(db));
  save(db);
  const who = viewer(db);
  return {
    token: 'demo-view',
    role: who.role,
    displayName: who.name,
    gymId: 'gym',
    gymSlug: 'muay-thai-gym',
    preferredLanguage: 'th',
    studentId: who.studentId,
    trainerId: who.trainerId,
  };
}

export function resetDemo(): void {
  localStorage.removeItem(KEY);
}

function viewer(db: Db): User {
  if (db.demoRole === 'trainer') return { role: 'Trainer', name: 'Demo Trainer', studentId: null, trainerId: 't-demo' };
  if (db.demoRole === 'student') return { role: 'Student', name: 'Mali Demo', studentId: 's-mali', trainerId: null };
  return { role: 'Owner', name: 'Demo Owner', studentId: null, trainerId: null };
}

function pack(pid: string, name: string, nameTh: string, kind: string, sessionCount: number | null, durationDays: number | null, includesAccommodation: boolean, publicPrice: number, localPrice: number, sortOrder: number) {
  return { id: pid, name, nameTh, description: '', descriptionTh: '', kind, sessionCount, durationDays, includesAccommodation, publicPrice, localPrice, isActive: true, sortOrder, dtvEligible: false as boolean, sessionsPerWeek: null as number | null };
}

function room(rid: string, name: string, nameTh: string, type: string, night: number, week: number, month: number) {
  return { id: rid, name, nameTh, type, night, week, month, isActive: true, photo: '' };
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

function charge(studentId: string, bookingId: string | null, passId: string | null, description: string, amount: number, tierName: string, bucket = 'package', descriptionEn = ''): Payment {
  const paymentId = id('pay');
  return {
    id: paymentId, studentId, bookingId, passId, description, descriptionEn: descriptionEn || description, amount,
    status: 'Pending', method: 'Cash', promptPayPayload: `DEMO-REF-${paymentId}`, hasSlip: false, tierName,
    createdOn: today(), paidOn: null, bucket,
  };
}

function settle(payment: Payment, when: string, method: string): void {
  payment.status = 'Paid';
  payment.method = method;
  payment.createdOn = when;
  payment.paidOn = when;
  payment.promptPayPayload = null;
}

function income(db: Db, studentId: string, descriptionTh: string, descriptionEn: string, amount: number, tier: string, bucket: string, when: string, method: string): void {
  const payment = charge(studentId, null, null, descriptionTh, amount, tier, bucket, descriptionEn);
  settle(payment, when, method);
  db.payments.push(payment);
}

function brandKontong(db: Db): boolean {
  const oldName = db.settings.name === 'Muay Thai Gym';
  const oldAddress = (db.settings.address ?? '').includes('Sukhumvit');
  if (!oldName && !oldAddress && db.settings.mapsUrl) return false;
  if (oldName || oldAddress) {
    db.settings.name = 'Kontong Muay Thai';
    db.settings.merchantName = 'Kontong Muay Thai';
    db.settings.city = 'Samut Prakan';
    db.settings.taglineTh = 'ค่ายมวยกรทอง มวยไทยมากว่า 35 ปี';
    db.settings.taglineEn = 'Kontong Muay Thai. Over 35 years.';
    db.settings.address = '29/3 Sisa Chorakhe Yai, Bang Sao Thong, Samut Prakan 10570';
    db.settings.lineId = db.settings.lineId === '@muaythaigym' ? '@kontongmuaythai' : db.settings.lineId;
  }
  db.settings.mapsUrl = 'https://maps.app.goo.gl/Dn52g36x7DbmbXxL6';
  return true;
}

function ensureOffers(db: Db): boolean {
  let changed = false;
  const add = (id: string, name: string, nameTh: string, price: number, sessions: number, order: number) => {
    if (db.packages.some((row) => row.id === id)) return;
    const row = pack(id, name, nameTh, 'MultiMonth', null, 180, false, price, price, order);
    row.dtvEligible = true;
    row.sessionsPerWeek = sessions;
    row.description = 'Accommodation and meals are not included.';
    row.descriptionTh = 'ที่พักและอาหารไม่รวม';
    db.packages.push(row);
    changed = true;
  };
  add('p-dtv-1', '6 months, 1 session a day', '6 เดือน วันละ 1 เซสชัน', 45000, 6, 8);
  add('p-dtv-2', '6 months, morning and evening', '6 เดือน เช้าและเย็น', 54000, 12, 9);
  for (const room of db.rooms) {
    if (room.isActive === undefined) { room.isActive = true; changed = true; }
  }
  return changed;
}

function roomTakenToday(db: Db, roomId: string): boolean {
  const day = today();
  return db.stays.some((stay) => stay.roomId === roomId && stay.status !== 'Cancelled' && stay.checkIn <= day && stay.checkOut > day);
}

function load(): Db {
  const raw = localStorage.getItem(KEY);
  if (raw) {
    try {
      const db = JSON.parse(raw) as Db;
      if (brandKontong(db) || ensureOffers(db) || ensureTrainers(db)) localStorage.setItem(KEY, JSON.stringify(db));
      return db;
    } catch { /* reseed */ }
  }
  const db = seed();
  localStorage.setItem(KEY, JSON.stringify(db));
  return db;
}

function save(db: Db): void {
  localStorage.setItem(KEY, JSON.stringify(db));
}

function ensureTrainers(db: Db): boolean {
  if (db.trainers?.length) return false;
  db.trainers = [
    { id: 't-demo', displayName: 'Trainer A', displayNameTh: 'ครูเอ', bio: null, phone: '080-000-1001', lineId: null, email: 'trainer@kontong.demo', color: '#D83A2E', isActive: true },
    { id: 't-b', displayName: 'Trainer B', displayNameTh: 'ครูบี', bio: null, phone: '080-000-1002', lineId: null, email: null, color: '#D83A2E', isActive: true },
    { id: 't-c', displayName: 'Trainer C', displayNameTh: 'ครูซี', bio: null, phone: '080-000-1003', lineId: null, email: null, color: '#D83A2E', isActive: true },
  ];
  return true;
}

function fail(code: string): never {
  throw new Error(code);
}

function userFrom(token: string | null, db: Db): User | null {
  if (token !== 'demo-view' || !db.demoRole) return null;
  return viewer(db);
}

function nameOf(db: Db, studentId: string): string {
  return db.students.find((row) => row.id === studentId)?.displayName ?? '—';
}

function home(db: Db) {
  const taken = (sessionId: string) => db.bookings.filter((row) => row.sessionId === sessionId && row.status !== 'Cancelled').length;
  return {
    gym: {
      name: db.settings.name, slug: 'muay-thai-gym', taglineTh: db.settings.taglineTh, taglineEn: db.settings.taglineEn,
      address: db.settings.address, mapsUrl: db.settings.mapsUrl ?? '', phone: db.settings.phone, lineId: db.settings.lineId,
    },
    upcoming: db.sessions.filter((row) => row.date >= today() && row.status === 'Scheduled' && !db.closed.some((closed) => closed.date === row.date)).map((row) => ({
      id: row.id, name: row.name, nameTh: row.nameTh, date: row.date, startTime: row.start, endTime: row.end,
      spotsLeft: Math.max(0, row.capacity - taken(row.id)), trainerName: row.trainerName, status: row.status, capacity: row.capacity, booked: taken(row.id),
      started: classStarted(row),
    })),
    closedDays: db.closed.filter((row) => row.date >= today()).map((row) => row.date),
    packages: db.packages.filter((row) => row.isActive).map((row) => ({
      id: row.id, name: row.name, nameTh: row.nameTh, description: row.description, descriptionTh: row.descriptionTh,
      publicPrice: row.publicPrice, includesAccommodation: row.includesAccommodation, durationDays: row.durationDays, sessionCount: row.sessionCount, kind: row.kind,
      dtvEligible: Boolean(row.dtvEligible), sessionsPerWeek: row.sessionsPerWeek ?? null,
    })),
    rooms: db.rooms.filter((row) => row.isActive !== false).map((row) => ({
      id: row.id, name: row.name, nameTh: row.nameTh, type: row.type, pricePerNight: row.night, pricePerWeek: row.week, pricePerMonth: row.month,
      photo: row.photo || '',
      free: !db.stays.some((stay) => stay.roomId === row.id && stay.status !== 'Cancelled' && stay.checkIn <= today() && stay.checkOut > today()),
    })),
    slots: db.slots.filter((row) => row.status === 'Open' && row.date >= today()).map((row) => ({
      id: row.id, trainerId: row.trainerId, trainerName: row.trainerName, date: row.date, startTime: row.start, endTime: row.end,
    })),
  };
}

function ensureStudent(db: Db, name: string, phone: string, lineId?: string, email?: string): Student {
  const key = phoneKey(phone);
  const matches = db.students.filter((row) => samePhone(row.phone, key));
  const found = matches.find((row) => row.displayName.trim().toLowerCase() === name.trim().toLowerCase()) ?? matches[0];
  if (found) {
    found.phone = key || found.phone;
    return found;
  }
  const created = student(id('s'), name, key || phone, lineId ?? '', email ?? '', null, id('token'));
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
      title: session?.name ?? 'Private',
      titleTh: session?.nameTh ?? 'ส่วนตัว',
      date: session?.date ?? slot?.date ?? today(),
      startTime: session?.start ?? slot?.start ?? '',
      status: row.status,
      paymentStatus: row.paymentStatus,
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

function pastOrToday(day: number): string {
  const iso = dayOfMonth(day);
  return iso <= today() ? iso : today();
}

function inferBucket(db: Db, payment: Payment): string {
  const booking = db.bookings.find((row) => row.id === payment.bookingId);
  if (booking?.kind === 'Private') return 'private';
  const pass = db.passes.find((row) => row.id === payment.passId);
  if (pass?.kind === 'DropIn') return 'dropin';
  if (pass) return 'package';
  if (booking) return 'dropin';
  return 'package';
}

function ensureMoney(db: Db): void {
  const slots = [2, 5, 9, 14, 18, 23];
  let index = 0;
  let changed = false;
  for (const payment of db.payments) {
    if (!payment.createdOn) {
      payment.createdOn = pastOrToday(slots[index % slots.length]);
      index += 1;
      changed = true;
    }
    if (payment.status === 'Paid' && !payment.paidOn) {
      payment.paidOn = payment.createdOn;
      changed = true;
    }
    if (!payment.bucket) {
      payment.bucket = inferBucket(db, payment);
      changed = true;
    }
    if (!payment.descriptionEn) {
      payment.descriptionEn = payment.description;
      changed = true;
    }
  }
  if (changed) save(db);
}

function monthReport(db: Db, year: number, month: number) {
  ensureMoney(db);
  const [nowYear, nowMonth] = today().split('-').map(Number);
  if (!year || !month || month < 1 || month > 12 || year > nowYear || (year === nowYear && month > nowMonth)) {
    year = nowYear;
    month = nowMonth;
  }
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  const last = new Date(year, month, 0).getDate();
  const inMonth = (iso?: string | null) => !!iso && iso.startsWith(prefix);
  const receivedRows = db.payments.filter((row) => row.status === 'Paid' && inMonth(row.paidOn));
  const openRows = db.payments.filter((row) => row.status === 'Pending' && row.amount > 0 && inMonth(row.createdOn));
  const weeks = [];
  for (let start = 1; start <= last; start += 7) {
    const end = Math.min(start + 6, last);
    const amount = receivedRows.filter((row) => {
      const day = Number((row.paidOn ?? '').slice(8, 10));
      return day >= start && day <= end;
    }).reduce((sum, row) => sum + row.amount, 0);
    weeks.push({ from: start, to: end, amount });
  }
  const products = ['package', 'dropin', 'private', 'room'].map((key) => ({
    key,
    amount: receivedRows.filter((row) => (row.bucket || 'package') === key).reduce((sum, row) => sum + row.amount, 0),
  }));
  const tierNames = [...new Set(receivedRows.map((row) => row.tierName || 'Public'))];
  const tiers = tierNames.map((tierName) => ({
    tierName,
    amount: receivedRows.filter((row) => (row.tierName || 'Public') === tierName).reduce((sum, row) => sum + row.amount, 0),
  })).sort((a, b) => b.amount - a.amount);
  const methods = ['Cash', 'PromptPay'].map((key) => ({
    key,
    amount: receivedRows.filter((row) => row.method === key).reduce((sum, row) => sum + row.amount, 0),
  }));
  const payments = [...receivedRows, ...openRows].map((row) => ({
    paymentId: row.id,
    studentId: row.studentId,
    studentName: nameOf(db, row.studentId),
    description: row.descriptionEn || row.description,
    descriptionTh: row.description,
    amount: row.amount,
    status: row.status,
    method: row.method,
    bucket: row.bucket || 'package',
    tierName: row.tierName || 'Public',
    date: row.status === 'Paid' ? row.paidOn ?? '' : row.createdOn ?? '',
  })).sort((a, b) => b.date.localeCompare(a.date));
  return {
    year,
    month,
    received: receivedRows.reduce((sum, row) => sum + row.amount, 0),
    open: openRows.reduce((sum, row) => sum + row.amount, 0),
    weeks,
    products,
    tiers,
    methods,
    payments,
  };
}

function todayView(db: Db, who: User | null, day = today()) {
  ensureMoney(db);
  ensureSessions(db, day, day);
  const classes = db.sessions.filter((row) => row.date === day && row.status === 'Scheduled');
  const privates = db.slots.filter((row) => row.date === day && (!who?.trainerId || row.trainerId === who.trainerId));
  const paid = db.payments.filter((row) => row.status === 'Paid' && (row.paidOn ?? '').startsWith(day.slice(0, 7)));
  return {
    date: day,
    dateLabel: day.split('-').reverse().join('/'),
    weekdayTh: new Intl.DateTimeFormat('th-TH', { weekday: 'long', timeZone: 'Asia/Bangkok' }).format(new Date(`${day}T12:00:00+07:00`)),
    weekdayEn: new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'Asia/Bangkok' }).format(new Date(`${day}T12:00:00+07:00`)),
    gymClosed: db.closed.some((row) => row.date === day),
    monthRevenue: paid.reduce((sum, row) => sum + row.amount, 0),
    revenueByTier: [...new Set(paid.map((row) => row.tierName || 'Public'))].map((tierName) => ({
      tierName,
      amount: paid.filter((row) => (row.tierName || 'Public') === tierName).reduce((sum, row) => sum + row.amount, 0),
    })),
    classes: classes.map((row) => ({
      sessionId: row.id, name: row.name, nameTh: row.nameTh, date: row.date, startTime: row.start, endTime: row.end,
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
      studentPackageId: row.id, studentId: row.studentId, studentName: nameOf(db, row.studentId), packageName: row.name, packageNameTh: row.nameTh, expiresOn: row.expiresOn, sessionsRemaining: row.sessionsRemaining, kind: row.kind,
    })),
    unpaid: db.payments.filter((row) => row.status === 'Pending').map((row) => ({
      paymentId: row.id, studentId: row.studentId, studentName: nameOf(db, row.studentId), description: unpaidStay(db, row), amount: row.amount,
    })),
    rooms: db.rooms.filter((row) => row.isActive !== false).map((row) => {
      const stay = db.stays.find((item) => item.roomId === row.id && item.status !== 'Cancelled' && item.checkIn <= day && item.checkOut > day);
      return { roomId: row.id, name: row.name, nameTh: row.nameTh, type: row.type, state: stay ? 'occupied' : 'free', guestName: stay ? nameOf(db, stay.studentId) : null, until: stay?.checkOut ?? null, stayId: stay?.id ?? null, checkIn: stay?.checkIn ?? null };
    }),
    classBookings: db.bookings.filter((item) => item.sessionId && item.status !== 'Cancelled').flatMap((item) => {
      const session = db.sessions.find((row) => row.id === item.sessionId);
      if (!session || session.date < day || session.date > addDays(day, 14)) return [];
      return [{
        bookingId: item.id, studentName: nameOf(db, item.studentId), className: session.name, classNameTh: session.nameTh,
        date: session.date, startTime: session.start, paymentStatus: item.paymentStatus, amountDue: item.amountDue,
      }];
    }).sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`)),
  };
}

function bookRoom(db: Db, raw: Record<string, string>) {
  const room = db.rooms.find((row) => row.id === raw['roomId']);
  if (!room) fail('not_found');
  const checkIn = raw['checkIn'];
  const checkOut = raw['checkOut'];
  if (!checkIn || !checkOut || checkOut <= checkIn) fail('invalid_dates');
  const clash = db.stays.some((stay) => stay.roomId === room.id && stay.status !== 'Cancelled' && stay.checkIn < checkOut && checkIn < stay.checkOut);
  if (clash) fail('room_taken');
  const person = raw['studentId']
    ? db.students.find((row) => row.id === raw['studentId']) ?? fail('not_found')
    : ensureStudent(db, raw['displayName'], raw['phone'], raw['lineId'], raw['email']);
  const nights = Math.max(1, Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86400000));
  const amount = room.month > 0 && nights >= 30 ? room.month * Math.floor(nights / 30) + room.night * (nights % 30) : room.night * nights;
  db.stays.push({ id: id('stay'), roomId: room.id, studentId: person.id, checkIn, checkOut, included: false, status: 'Reserved' });
  const stayDates = `${checkIn.split('-').reverse().join('/')} – ${checkOut.split('-').reverse().join('/')}`;
  const payment = charge(person.id, null, null, `${room.name} · ${stayDates}`, amount, 'Public', 'room', `${room.name} · ${stayDates}`);
  db.payments.push(payment);
  save(db);
  return { bookingId: null, passToken: person.passToken, amountDue: amount, paymentId: payment.id, promptPayPayload: payment.promptPayPayload, status: 'pending' };
}

export function deskHandle(path: string, method: string, rawBody: BodyInit | null | undefined, token: string | null): unknown {
  const db = load();
  ensureDtv(db, () => save(db));
  ensurePage(db, () => save(db));
  const url = new URL(path, 'http://local');
  const body = typeof rawBody === 'string' && rawBody ? JSON.parse(rawBody) as Record<string, string> : {};
  const who = userFrom(token, db);
  const parts = url.pathname.split('/').filter(Boolean);

  if (method === 'POST' && url.pathname === '/api/auth/login') fail('invalid_credentials');

  const publicMatch = url.pathname.match(/^\/api\/public\/([^/]+)(?:\/(.*))?$/);
  if (publicMatch) {
    const rest = publicMatch[2] ?? '';
    if (method === 'GET' && rest === '') return home(db);
    if (method === 'GET' && rest.startsWith('passes/')) {
      const person = db.students.find((row) => row.passToken === rest.slice(7));
      if (!person) fail('not_found');
      return passView(db, person);
    }
    if (method === 'POST' && rest === 'passes/lookup') {
      const key = phoneKey(body['phone']);
      const matches = db.students.filter((row) => samePhone(row.phone, key));
      if (!key || matches.length === 0) fail('pass_not_found');
      if (matches.length > 1) fail('phone_shared');
      return { passToken: matches[0].passToken };
    }
    if (method === 'POST' && rest === 'class-bookings') return bookClass(db, body);
    if (method === 'POST' && rest === 'private-requests') return requestPrivate(db, body);
    if (method === 'POST' && rest === 'package-purchases') return buyPackage(db, body);
    if (method === 'GET' && rest === 'page') return readPage(db, false);
    if (method === 'POST' && rest === 'room-bookings') return bookRoom(db, JSON.parse(String(rawBody ?? '{}')));
    if (method === 'GET' && rest === 'dtv') return dtvPublic(db);
    if (method === 'POST' && rest === 'dtv/start') { dtvStart(db, url.searchParams.get('src') ?? '', () => save(db)); return {}; }
    if (method === 'POST' && rest === 'dtv/applications') return dtvSubmit(db, JSON.parse(String(rawBody ?? '{}')), () => save(db), (amount, description) => {
      const payment = charge('dtv', null, null, description, amount, 'Public', 'package', description);
      db.payments.push(payment);
      return payment;
    });
    const statusMatch = rest.match(/^dtv\/status\/([^/]+)$/);
    if (method === 'GET' && statusMatch) return dtvByToken(db, statusMatch[1]);
    const reportMatch = rest.match(/^dtv\/status\/([^/]+)\/report$/);
    if (method === 'POST' && reportMatch) {
      const found = (db.dtvApps as { token: string; id: string }[] | undefined)?.find((row) => row.token === reportMatch[1]);
      if (!found) fail('not_found');
      return dtvStatus(db, found.id, String((JSON.parse(String(rawBody ?? '{}')) as { status?: string }).status ?? ''), 'Student report', true, () => save(db));
    }
    const docMatch = rest.match(/^dtv\/status\/([^/]+)\/documents\/([^/]+)$/);
    if (method === 'GET' && docMatch) {
      const found = (db.dtvApps as { token: string; documents: { id: string; fileName: string; body: string }[] }[] | undefined)?.find((row) => row.token === docMatch[1]);
      const document = found?.documents.find((item) => item.id === docMatch[2]);
      if (!document) fail('not_found');
      return { fileName: document.fileName, body: document.body };
    }
  }

  if (!who) fail('forbidden');
  if (method === 'GET' && url.pathname === '/api/today') return todayView(db, who, url.searchParams.get('date') || today());
  if (method === 'GET' && url.pathname === '/api/page') {
    if (who.role !== 'Owner') fail('forbidden');
    return readPage(db, true);
  }
  if (method === 'PUT' && /\/api\/page\/sections\/[^/]+$/.test(url.pathname)) {
    if (who.role !== 'Owner') fail('forbidden');
    return saveSection(db, parts[3], JSON.parse(String(rawBody ?? '{}')), () => save(db));
  }
  if (method === 'POST' && url.pathname === '/api/page/sections') {
    if (who.role !== 'Owner') fail('forbidden');
    return addSection(db, url.searchParams.get('template') ?? '', () => save(db));
  }
  if (method === 'POST' && /\/api\/page\/sections\/[^/]+\/move$/.test(url.pathname)) {
    if (who.role !== 'Owner') fail('forbidden');
    return moveSection(db, parts[3], Number(url.searchParams.get('direction') ?? 1), () => save(db));
  }
  if (method === 'POST' && /\/api\/page\/sections\/[^/]+\/images$/.test(url.pathname)) {
    if (who.role !== 'Owner') fail('forbidden');
    const raw = JSON.parse(String(rawBody ?? '{}')) as { dataUrl?: string; alt?: string; imageId?: string };
    return putImage(db, parts[3], raw.imageId || null, raw.dataUrl ?? '', raw.alt ?? '', () => save(db));
  }
  if (method === 'PUT' && /\/api\/page\/images\/[^/]+$/.test(url.pathname)) {
    if (who.role !== 'Owner') fail('forbidden');
    const raw = JSON.parse(String(rawBody ?? '{}')) as { focusX?: number; focusY?: number; altText?: string };
    focusImage(db, parts[3], Number(raw.focusX ?? 50), Number(raw.focusY ?? 50), raw.altText ?? null, () => save(db));
    return {};
  }
  if (method === 'PUT' && url.pathname === '/api/page/trust') {
    if (who.role !== 'Owner') fail('forbidden');
    saveTrust(db, JSON.parse(String(rawBody ?? '{}')), () => save(db));
    return readPage(db, true);
  }
  if (method === 'GET' && url.pathname === '/api/dtv/summary') {
    if (who.role !== 'Owner') fail('forbidden');
    return dtvSummary(db);
  }
  if (method === 'GET' && url.pathname === '/api/dtv/settings') {
    if (who.role !== 'Owner') fail('forbidden');
    return dtvSettings(db);
  }
  if (method === 'PUT' && url.pathname === '/api/dtv/settings') {
    if (who.role !== 'Owner') fail('forbidden');
    return dtvSaveSettings(db, JSON.parse(String(rawBody ?? '{}')), () => save(db));
  }
  if (method === 'GET' && url.pathname === '/api/dtv/applications') {
    if (who.role !== 'Owner') fail('forbidden');
    return dtvList(db, url.searchParams.get('status'));
  }
  if (method === 'GET' && /\/api\/dtv\/applications\/[^/]+$/.test(url.pathname)) {
    if (who.role !== 'Owner') fail('forbidden');
    return dtvDetail(db, parts[3]);
  }
  if (method === 'POST' && /\/api\/dtv\/applications\/[^/]+\/status$/.test(url.pathname)) {
    if (who.role !== 'Owner') fail('forbidden');
    const note = String((JSON.parse(String(rawBody ?? '{}')) as { note?: string; status?: string }).note ?? '');
    const status = String((JSON.parse(String(rawBody ?? '{}')) as { status?: string }).status ?? '');
    return dtvStatus(db, parts[3], status, note, false, () => save(db));
  }
  if (method === 'POST' && /\/api\/dtv\/applications\/[^/]+\/issue$/.test(url.pathname)) {
    if (who.role !== 'Owner') fail('forbidden');
    return dtvIssue(db, parts[3], () => save(db));
  }
  if (method === 'GET' && url.pathname === '/api/reports/month') {
    if (who.role !== 'Owner') fail('forbidden');
    return monthReport(db, Number(url.searchParams.get('year')), Number(url.searchParams.get('month')));
  }
  if (method === 'POST' && url.pathname === '/api/payments/clear') {
    if (who.role !== 'Owner') fail('forbidden');
    db.payments = [];
    for (const booking of db.bookings) {
      booking.amountDue = 0;
      booking.amountPaid = 0;
      booking.paymentStatus = 'Paid';
      booking.paymentId = null;
    }
    for (const pass of db.passes) {
      pass.amountPaid = 0;
      pass.paymentStatus = 'Paid';
      pass.paymentId = null;
    }
    const apps = db.dtvApps as { amountPaid: number; paymentId: string | null }[] | undefined;
    for (const row of apps ?? []) {
      row.amountPaid = 0;
      row.paymentId = null;
    }
    save(db);
    return {};
  }
  if (method === 'GET' && url.pathname === '/api/me/pass') {
    const person = db.students.find((row) => row.id === who.studentId);
    if (!person) fail('forbidden');
    return passView(db, person);
  }
  if (method === 'GET' && url.pathname === '/api/schedule') return schedule(db, url);
  if (method === 'GET' && url.pathname === '/api/schedule/closed-days') return db.closed;
  if (method === 'GET' && url.pathname === '/api/schedule/templates') return classTemplates(db);
  if (method === 'POST' && url.pathname === '/api/schedule/templates') return saveTemplate(db, null, JSON.parse(String(rawBody ?? '{}')));
  if (method === 'PUT' && url.pathname.startsWith('/api/schedule/templates/')) return saveTemplate(db, decodeURIComponent(url.pathname.slice('/api/schedule/templates/'.length)), JSON.parse(String(rawBody ?? '{}')));
  if (method === 'POST' && /\/api\/schedule\/sessions\/[^/]+\/cancel$/.test(url.pathname)) return cancelSession(db, parts[3]);
  if (method === 'POST' && url.pathname === '/api/schedule/closed-days') {
    db.closed.push({ id: id('closed'), date: body['date'], reason: body['reason'] ?? '' });
    save(db);
    return {};
  }
  if (method === 'POST' && url.pathname.startsWith('/api/checkin/')) return checkIn(db, parts[2]);
  if (method === 'POST' && url.pathname === '/api/bookings/walk-ins') return walkIn(db, body);
  if (method === 'POST' && url.pathname === '/api/bookings/classes') {
    const staff = who.role === 'Owner' || who.role === 'Trainer';
    return bookClass(db, staff ? body : { ...body, studentId: who.studentId ?? '' }, staff);
  }
  if (method === 'POST' && url.pathname === '/api/bookings/privates') return requestPrivate(db, { ...body, studentId: who.studentId ?? '' });
  if (method === 'POST' && /\/api\/privates\/[^/]+\/accept$/.test(url.pathname)) return setSlot(db, parts[2], 'Accepted');
  if (method === 'POST' && /\/api\/privates\/[^/]+\/decline$/.test(url.pathname)) return setSlot(db, parts[2], 'Open');
  if (method === 'POST' && /\/api\/privates\/[^/]+\/cancel$/.test(url.pathname)) return setSlot(db, parts[2], 'Cancelled');
  if (method === 'POST' && /\/api\/rooms\/bookings\/[^/]+\/cancel$/.test(url.pathname)) {
    if (!who || (who.role !== 'Owner' && who.role !== 'Trainer')) fail('forbidden');
    const stay = db.stays.find((row) => row.id === parts[3]);
    if (!stay) fail('not_found');
    stay.status = 'Cancelled';
    db.payments = db.payments.filter((row) => !(row.status === 'Pending' && row.description === (db.rooms.find((room) => room.id === stay.roomId)?.name ?? '')));
    save(db);
    return null;
  }
  if (method === 'POST' && /\/api\/payments\/[^/]+\/remove$/.test(url.pathname)) {
    if (!who || who.role !== 'Owner') fail('forbidden');
    const pay = db.payments.find((row) => row.id === parts[2]);
    if (!pay) fail('not_found');
    db.payments = db.payments.filter((row) => row.id !== pay.id);
    const room = db.rooms.find((row) => row.name === pay.description);
    if (room) {
      const stay = db.stays.find((row) => row.roomId === room.id && row.studentId === pay.studentId && row.status !== 'Cancelled');
      if (stay) stay.status = 'Cancelled';
    }
    save(db);
    return null;
  }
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
      packageName: db.passes.find((pass) => pass.studentId === row.id)?.name ?? null,
      packageNameTh: db.passes.find((pass) => pass.studentId === row.id)?.nameTh ?? null,
      passSummary: db.passes.find((pass) => pass.studentId === row.id)?.name ?? null,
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
  if (method === 'PUT' && url.pathname.startsWith('/api/students/')) {
    const person = db.students.find((row) => row.id === parts[2]);
    if (!person) fail('not_found');
    const raw = JSON.parse(String(rawBody ?? '{}')) as Record<string, unknown>;
    const name = String(raw['displayName'] ?? '').trim();
    if (!name) fail('name_phone');
    person.displayName = name;
    person.phone = String(raw['phone'] ?? '').trim();
    person.lineId = String(raw['lineId'] ?? '').trim();
    person.email = String(raw['email'] ?? '').trim();
    person.notes = String(raw['notes'] ?? '').trim();
    person.priceTierId = raw['priceTierId'] ? String(raw['priceTierId']) : null;
    save(db);
    return { ...person, priceTierName: db.tiers.find((tier) => tier.id === person.priceTierId)?.name ?? null, pass: passView(db, person) };
  }
  if (method === 'GET' && url.pathname === '/api/trainers') {
    if (ensureTrainers(db)) save(db);
    return db.trainers;
  }
  if ((method === 'POST' && url.pathname === '/api/trainers') || (method === 'PUT' && url.pathname.startsWith('/api/trainers/'))) {
    if (who.role !== 'Owner') fail('forbidden');
    ensureTrainers(db);
    const raw = JSON.parse(String(rawBody ?? '{}')) as Record<string, unknown>;
    const name = String(raw['displayName'] ?? '').trim();
    if (!name) fail('name_email');
    const trainerId = method === 'PUT' ? parts[2] : id('trainer');
    let row = db.trainers!.find((item) => item.id === trainerId);
    if (method === 'PUT' && !row) fail('not_found');
    if (!row) {
      row = { id: trainerId, displayName: name, displayNameTh: null, bio: null, phone: null, lineId: null, email: null, color: '#D83A2E', isActive: true };
      db.trainers!.push(row);
    }
    row.displayName = name;
    row.displayNameTh = String(raw['displayNameTh'] ?? '').trim() || null;
    row.bio = String(raw['bio'] ?? '').trim() || null;
    row.phone = String(raw['phone'] ?? '').trim() || null;
    row.lineId = String(raw['lineId'] ?? '').trim() || null;
    row.email = String(raw['email'] ?? '').trim() || row.email;
    row.color = String(raw['color'] ?? row.color);
    row.isActive = raw['isActive'] !== false;
    save(db);
    return row;
  }
  if (method === 'GET' && url.pathname === '/api/packages/tiers') return db.tiers.map((row) => ({ ...row, isHidden: true, isActive: true }));
  if (method === 'GET' && url.pathname === '/api/packages') {
    return db.packages.map((row) => ({
      ...row,
      tierPrices: who.role === 'Owner'
        ? [{ priceTierId: 'tier-local', tierName: 'Local', mode: 'FixedPrice', amount: row.localPrice, resolvedPrice: row.localPrice }]
        : [],
    }));
  }
  if (method === 'POST' && url.pathname === '/api/packages') {
    if (!who || who.role !== 'Owner') fail('forbidden');
    const raw = JSON.parse(String(rawBody ?? '{}')) as Record<string, unknown>;
    const created = pack(`p-${Math.random().toString(36).slice(2, 8)}`, String(raw['name'] || 'Package'), String(raw['nameTh'] || raw['name'] || 'แพ็กเกจ'), String(raw['kind'] || 'MultiMonth'), raw['sessionCount'] == null ? null : Number(raw['sessionCount']), raw['durationDays'] == null ? null : Number(raw['durationDays']), Boolean(raw['includesAccommodation']), Number(raw['publicPrice'] || 0), Number(raw['publicPrice'] || 0), db.packages.length + 1);
    created.dtvEligible = Boolean(raw['dtvEligible']);
    created.sessionsPerWeek = raw['sessionsPerWeek'] == null ? null : Number(raw['sessionsPerWeek']);
    created.isActive = raw['isActive'] === undefined ? true : Boolean(raw['isActive']);
    db.packages.push(created);
    save(db);
    return { ...created, tierPrices: [{ priceTierId: 'tier-local', tierName: 'Local', mode: 'FixedPrice', amount: created.localPrice, resolvedPrice: created.localPrice }] };
  }
  if (method === 'PUT' && url.pathname.startsWith('/api/packages/')) {
    if (!who || who.role !== 'Owner') fail('forbidden');
    const item = db.packages.find((row) => row.id === parts[2]);
    if (!item) fail('not_found');
    const raw = JSON.parse(String(rawBody ?? '{}')) as Record<string, unknown>;
    if (raw['name']) item.name = String(raw['name']);
    if (raw['nameTh']) item.nameTh = String(raw['nameTh']);
    if (raw['description'] !== undefined) item.description = String(raw['description'] ?? '');
    if (raw['descriptionTh'] !== undefined) item.descriptionTh = String(raw['descriptionTh'] ?? '');
    if (raw['durationDays'] !== undefined) item.durationDays = raw['durationDays'] === null || raw['durationDays'] === '' ? null : Number(raw['durationDays']);
    if (raw['sessionCount'] !== undefined) item.sessionCount = raw['sessionCount'] === null || raw['sessionCount'] === '' ? null : Number(raw['sessionCount']);
    if (raw['includesAccommodation'] !== undefined) item.includesAccommodation = Boolean(raw['includesAccommodation']);
    if (raw['isActive'] !== undefined) item.isActive = Boolean(raw['isActive']);
    item.publicPrice = Number(raw['publicPrice']);
    if (raw['dtvEligible'] !== undefined) item.dtvEligible = Boolean(raw['dtvEligible']);
    if (raw['sessionsPerWeek'] !== undefined) item.sessionsPerWeek = raw['sessionsPerWeek'] === null || raw['sessionsPerWeek'] === '' ? null : Number(raw['sessionsPerWeek']);
    const tiers = raw['tierPrices'];
    if (Array.isArray(tiers) && tiers[0] && typeof tiers[0] === 'object') item.localPrice = Number((tiers[0] as { amount?: number }).amount ?? item.localPrice);
    save(db);
    return item;
  }
  if (method === 'POST' && url.pathname === '/api/rooms') {
    if (!who || who.role !== 'Owner') fail('forbidden');
    const raw = JSON.parse(String(rawBody ?? '{}')) as Record<string, unknown>;
    const created = room(`r-${Math.random().toString(36).slice(2, 8)}`, String(raw['name'] || 'Room'), String(raw['nameTh'] || ''), String(raw['type'] || 'Private'), Number(raw['publicPricePerNight'] || 0), Number(raw['publicPricePerWeek'] || 0), Number(raw['publicPricePerMonth'] || 0));
    created.isActive = true;
    if (typeof raw['photo'] === 'string') created.photo = raw['photo'];
    db.rooms.push(created);
    save(db);
    return { id: created.id, name: created.name, nameTh: created.nameTh, publicPricePerNight: created.night, publicPricePerWeek: created.week, publicPricePerMonth: created.month, isActive: true, occupied: false, photo: created.photo || '' };
  }
  if (method === 'DELETE' && /\/api\/rooms\/[^/]+$/.test(url.pathname)) {
    if (!who || who.role !== 'Owner') fail('forbidden');
    const item = db.rooms.find((row) => row.id === parts[2]);
    if (!item) fail('not_found');
    if (roomTakenToday(db, item.id) || db.stays.some((stay) => stay.roomId === item.id && stay.status !== 'Cancelled' && stay.checkOut > new Date().toISOString().slice(0, 10))) fail('room_busy');
    if (db.stays.some((stay) => stay.roomId === item.id)) item.isActive = false;
    else db.rooms = db.rooms.filter((row) => row.id !== item.id);
    save(db);
    return null;
  }
  if (method === 'PUT' && /\/api\/rooms\/[^/]+$/.test(url.pathname)) {
    if (!who || who.role !== 'Owner') fail('forbidden');
    const item = db.rooms.find((row) => row.id === parts[2]);
    if (!item) fail('not_found');
    const raw = JSON.parse(String(rawBody ?? '{}')) as Record<string, unknown>;
    if (raw['isActive'] === false && roomTakenToday(db, item.id)) fail('room_busy');
    if (raw['name']) item.name = String(raw['name']);
    if (raw['nameTh'] !== undefined) item.nameTh = String(raw['nameTh'] ?? '');
    item.night = Number(raw['publicPricePerNight']);
    item.week = Number(raw['publicPricePerWeek']);
    item.month = Number(raw['publicPricePerMonth']);
    if (raw['isActive'] !== undefined) item.isActive = Boolean(raw['isActive']);
    if (typeof raw['photo'] === 'string') item.photo = raw['photo'];
    save(db);
    return { id: item.id, name: item.name, nameTh: item.nameTh, publicPricePerNight: item.night, publicPricePerWeek: item.week, publicPricePerMonth: item.month, isActive: item.isActive !== false, occupied: roomTakenToday(db, item.id), photo: item.photo || '' };
  }
  if (method === 'GET' && url.pathname === '/api/rooms') {
    return db.rooms.map((row) => ({ id: row.id, name: row.name, nameTh: row.nameTh, publicPricePerNight: row.night, publicPricePerWeek: row.week, publicPricePerMonth: row.month, isActive: row.isActive !== false, occupied: roomTakenToday(db, row.id), photo: row.photo || '' }));
  }
  if (method === 'POST' && url.pathname === '/api/rooms/bookings') {
    const created = bookRoom(db, body);
    if (body['markPaid'] && created.paymentId) markPaid(db, created.paymentId, { method: 'Cash', amount: String(created.amountDue) });
    return created;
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
  if (method === 'GET' && url.pathname === '/api/settings/owners') {
    if (who.role !== 'Owner') fail('forbidden');
    db.owners ??= [{ id: 'owner-demo', displayName: 'Demo Owner', email: 'owner@kontong.demo' }];
    return db.owners;
  }
  if (method === 'POST' && url.pathname === '/api/settings/owners') {
    if (who.role !== 'Owner') fail('forbidden');
    const name = String(body['displayName'] ?? '').trim();
    const email = String(body['email'] ?? '').trim();
    const password = String(body['password'] ?? '');
    if (!name || !email.includes('@')) fail('name_email');
    if (password.length < 6 || !/\d/.test(password)) fail('invalid_password');
    db.owners ??= [{ id: 'owner-demo', displayName: 'Demo Owner', email: 'owner@kontong.demo' }];
    if (db.owners.some((row) => row.email.toLowerCase() === email.toLowerCase())) fail('email_taken');
    const created = { id: id('owner'), displayName: name, email };
    db.owners.push(created);
    save(db);
    return created;
  }
  if (method === 'PUT' && url.pathname === '/api/auth/password') {
    const next = String(body['newPassword'] ?? '');
    if (next.length < 6 || !/\d/.test(next)) fail('invalid_password');
    return {};
  }
  if (method === 'GET' && url.pathname === '/api/notifications') return db.notes;
  if (method === 'POST' && url.pathname.endsWith('/read')) return {};
  fail('not_found');
}

function classTemplates(db: Db) {
  if (db.templates?.length) return db.templates;
  const seen = new Set<string>();
  const rows: NonNullable<Db['templates']> = [];
  for (const row of db.sessions) {
    const day = new Date(`${row.date}T12:00:00+07:00`).getDay();
    const key = `${day}|${row.start}|${row.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const [startH, startM] = row.start.split(':').map(Number);
    const [endH, endM] = row.end.split(':').map(Number);
    rows.push({
      id: key, name: row.name, nameTh: row.nameTh, dayOfWeek: day, localStartTime: row.start,
      durationMinutes: (endH * 60 + endM) - (startH * 60 + startM), capacity: row.capacity, trainerId: null, isActive: row.status === 'Scheduled',
    });
  }
  db.templates = rows;
  save(db);
  return rows;
}

function saveTemplate(db: Db, templateId: string | null, raw: Record<string, unknown>) {
  const templates = classTemplates(db);
  const name = String(raw['name'] ?? '').trim();
  if (!name) fail('invalid_value');
  const dayOfWeek = Number(raw['dayOfWeek'] ?? 1);
  const localStartTime = String(raw['localStartTime'] ?? '07:30').slice(0, 5);
  const durationMinutes = Number(raw['durationMinutes'] ?? 60);
  const capacity = Math.max(1, Number(raw['capacity'] ?? 16));
  const isActive = raw['isActive'] !== false;
  let row = templateId ? templates.find((item) => item.id === templateId) : undefined;
  if (templateId && !row) fail('not_found');
  if (!row) {
    row = { id: id('tpl'), name, nameTh: String(raw['nameTh'] ?? name), dayOfWeek, localStartTime, durationMinutes, capacity, trainerId: null, isActive: true };
    templates.push(row);
  } else {
    row.name = name;
    row.nameTh = String(raw['nameTh'] ?? name);
    row.dayOfWeek = dayOfWeek;
    row.localStartTime = localStartTime;
    row.durationMinutes = durationMinutes;
    row.capacity = capacity;
    row.isActive = isActive;
  }
  const end = addMinutes(localStartTime, durationMinutes);
  if (!row.isActive) {
    const booked = db.sessions.some((item) => item.name === row!.name && item.start === localStartTime && item.status !== 'Cancelled'
      && db.bookings.some((booking) => booking.sessionId === item.id && booking.status !== 'Cancelled'));
    if (booked) fail('class_busy');
  }
  for (let offset = 0; offset <= 14; offset++) {
    const date = addDays(today(), offset);
    if (new Date(`${date}T12:00:00+07:00`).getDay() !== row.dayOfWeek) continue;
    const existing = db.sessions.find((item) => item.date === date && item.name === row!.name && item.start === localStartTime);
    if (!row.isActive) {
      if (existing) existing.status = 'Cancelled';
      continue;
    }
    if (existing) {
      existing.status = 'Scheduled';
      existing.capacity = capacity;
      existing.end = end;
      existing.nameTh = row.nameTh;
    } else {
      db.sessions.push(session(date, localStartTime, end, row.name, row.nameTh, capacity, ''));
    }
  }
  db.templates = templates;
  save(db);
  return row;
}

function addMinutes(start: string, minutes: number): string {
  const [hour, minute] = start.split(':').map(Number);
  const total = hour * 60 + minute + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function ensureSessions(db: Db, from: string, to: string): void {
  for (let date = from; date <= to; date = addDays(date, 1)) {
    if (db.sessions.some((row) => row.date === date)) continue;
    const week = new Date(`${date}T12:00:00+07:00`).getDay();
    if (week === 0) continue;
    const morning = week === 2 || week === 4 || week === 6 ? 'Trainer B' : 'Trainer A';
    db.sessions.push(session(date, '07:30', '08:30', 'Muay Thai Basics', 'มวยไทยพื้นฐาน', 16, morning));
    db.sessions.push(session(date, '16:00', '17:30', 'All Levels', 'มวยไทยทั่วไป', 20, 'Trainer C'));
    if (week === 2 || week === 4 || week === 6) db.sessions.push(session(date, '09:00', '10:00', 'Clinch', 'คลินช์', 12, 'Trainer B'));
  }
  save(db);
}

function cancelSession(db: Db, sessionId: string) {
  const row = db.sessions.find((item) => item.id === sessionId);
  if (!row) fail('not_found');
  if (db.bookings.some((item) => item.sessionId === row.id && item.status !== 'Cancelled')) fail('class_busy');
  row.status = 'Cancelled';
  save(db);
  return {};
}

function schedule(db: Db, url: URL) {
  const from = url.searchParams.get('from') ?? today();
  const to = url.searchParams.get('to') ?? addDays(from, 6);
  ensureSessions(db, from, to);
  const taken = (sessionId: string) => db.bookings.filter((row) => row.sessionId === sessionId && row.status !== 'Cancelled').length;
  return {
    from, to,
    classes: db.sessions.filter((row) => row.date >= from && row.date <= to && row.status !== 'Cancelled').map((row) => ({
      id: row.id, date: row.date, startTime: row.start, endTime: row.end, name: row.name, nameTh: row.nameTh, status: row.status,
      booked: taken(row.id), capacity: row.capacity, spotsLeft: Math.max(0, row.capacity - taken(row.id)), started: classStarted(row), trainerName: row.trainerName,
      guests: db.bookings.filter((item) => item.sessionId === row.id && item.status !== 'Cancelled').map((item) => nameOf(db, item.studentId)),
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

function classStarted(row: { date: string; start: string }): boolean {
  return Date.now() >= Date.parse(`${row.date}T${row.start}:00+07:00`);
}

function bookClass(db: Db, body: Record<string, string>, staff = false) {
  const row = db.sessions.find((item) => item.id === body['classSessionId']);
  if (!row) fail('not_found');
  if (db.closed.some((item) => item.date === row.date)) fail('gym_closed');
  if (!staff && classStarted(row)) fail('class_started');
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
    const day = row.date.split('-').reverse().join('/');
    payment = charge(person.id, booking.id, null, `${row.nameTh} · ${day} ${row.start}`, amount, person.priceTierId ? 'Local' : 'Public', 'dropin', `${row.name} · ${day} ${row.start}`);
    booking.paymentId = payment.id;
    db.payments.push(payment);
  }
  db.bookings.push(booking);
  if (staff && body['markPaid'] && payment) {
    payment.status = 'Paid';
    payment.method = body['method'] || 'Cash';
    payment.paidOn = today();
    booking.paymentStatus = 'Paid';
    booking.amountPaid = amount;
    booking.amountDue = 0;
  }
  if (staff && body['checkInNow']) {
    booking.checkedIn = true;
    booking.status = 'Completed';
  }
  save(db);
  return { bookingId: booking.id, passToken: person.passToken, amountDue: booking.amountDue, paymentId: payment?.id ?? null, promptPayPayload: payment?.promptPayPayload ?? null, status: booking.amountDue ? 'pending' : 'paid' };
}

function requestPrivate(db: Db, body: Record<string, string>) {
  const slot = db.slots.find((row) => row.id === body['slotId']);
  if (!slot || slot.status !== 'Open') fail('slot_unavailable');
  const person = body['studentId']
    ? db.students.find((item) => item.id === body['studentId']) ?? fail('not_found')
    : ensureStudent(db, body['displayName'], body['phone'], body['lineId']);
  const payment = charge(person.id, null, null, `ส่วนตัว · ${slot.trainerName}`, 800, 'Public', 'private', `Private · ${slot.trainerName}`);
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
  if ((body['discountCode'] ?? '').trim()) fail('invalid_code');
  const price = item.publicPrice;
  if (item.includesAccommodation) {
    const clash = db.stays.some((stay) => stay.roomId === body['roomId'] && stay.status !== 'Cancelled' && stay.checkIn < body['checkOut'] && body['checkIn'] < stay.checkOut);
    if (clash) fail('room_taken');
    db.stays.push({ id: id('stay'), roomId: body['roomId'], studentId: person.id, checkIn: body['checkIn'], checkOut: body['checkOut'], included: true, status: 'Reserved' });
  }
  const membershipRow = membership(person.id, item, price, body['checkIn'] || today(), null, 'Unpaid', body['source'] ?? null);
  const payment = charge(person.id, null, membershipRow.id, item.nameTh, price, 'Public', item.kind === 'DropIn' ? 'dropin' : 'package', item.name);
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
  const created = bookClass(db, { ...body, displayName: person.displayName, phone: person.phone, studentId: person.id }, true);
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
  } else if (status === 'Cancelled') {
    slot.status = 'Cancelled';
    if (booking) booking.status = 'Cancelled';
  } else {
    slot.status = 'Open';
    slot.studentId = null;
    slot.bookingId = null;
    if (booking) booking.status = 'Cancelled';
  }
  save(db);
  return {};
}

function unpaidStay(db: Db, payment: Payment): string {
  if (payment.bucket !== 'room' || payment.description.includes('–')) return payment.description;
  const stay = db.stays.find((row) => row.studentId === payment.studentId && row.status !== 'Cancelled' && payment.description.startsWith(db.rooms.find((room) => room.id === row.roomId)?.name ?? ''));
  if (!stay) return payment.description;
  return `${payment.description} · ${stay.checkIn.split('-').reverse().join('/')} – ${stay.checkOut.split('-').reverse().join('/')}`;
}

function paymentView(db: Db, paymentId: string) {
  const payment = db.payments.find((row) => row.id === paymentId);
  if (!payment) fail('not_found');
  const booking = db.bookings.find((row) => row.id === payment.bookingId);
  const pass = db.passes.find((row) => row.id === payment.passId);
  return {
    ...payment,
    description: unpaidStay(db, payment),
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
  payment.paidOn = today();
  if (!payment.createdOn) payment.createdOn = today();
  dtvMarkPaid(db, payment.id, payment.amount, () => save(db));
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
