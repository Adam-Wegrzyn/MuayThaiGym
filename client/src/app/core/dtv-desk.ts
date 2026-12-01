export const DTV_DISCLAIMER = 'This information may be incomplete or out of date. It is not 100% guaranteed. Students must check with their embassy and thaievisa.go.th. The visa decision is made by Thai authorities only. The gym only provides training documents.';
export const DTV_UNVERIFIED = 'To be verified - not guaranteed';
export const DTV_DISCLAIMER_TH = 'ข้อมูลวีซ่าอาจไม่ครบหรือไม่เป็นปัจจุบัน และไม่รับประกัน 100% นักเรียนต้องตรวจกับสถานทูตและ thaievisa.go.th การตัดสินเป็นของหน่วยงานไทยเท่านั้น ค่ายให้เฉพาะเอกสารการฝึก';
export const DTV_UNVERIFIED_TH = 'ยังไม่ได้ตรวจสอบ - ไม่รับประกัน';

const CHECKLIST = [
  ['Valid passport, with at least 6 months remaining', 'หนังสือเดินทางที่ใช้ได้ เหลืออายุอย่างน้อย 6 เดือน'],
  ['Passport photo', 'รูปถ่ายหนังสือเดินทาง'],
  ['Enrollment letter from an SAT-certified gym', 'หนังสือรับรองจากค่ายที่ได้รับการรับรอง SAT'],
  ['Proof of payment', 'หลักฐานการชำระเงิน'],
  ['Proof of funds', 'หลักฐานเงินในบัญชี'],
  ['Police clearance certificate (reportedly required since 31 Aug 2026)', 'หนังสือรับรองความประพฤติ (มีรายงานว่าเริ่มใช้ตั้งแต่ 31 ส.ค. 2026)'],
  ['Apply via thaievisa.go.th', 'ยื่นผ่าน thaievisa.go.th'],
];

export const EMBASSIES = ['generic', 'london', 'los-angeles', 'singapore', 'paris'];

type AppRow = {
  id: string; status: string; firstName: string; lastName: string; email: string; phone: string;
  countryOfOrigin: string; nationality: string; dateOfBirth: string; passportNumber: string; passportExpiry: string;
  hasPassportPhoto: boolean; homeAddress: string; plannedArrival: string; embassyCode: string;
  currentlyInThailand: boolean; currentVisaType: string | null; currentVisaExpiry: string | null; comments: string | null;
  programName: string; programNameTh: string; sessionsPerWeek: number | null; durationDays: number | null;
  price: number; amountPaid: number; paymentId: string | null; source: string | null;
  programStart: string; programEnd: string; token: string; referenceNumber: string; packageId: string;
  timeline: { fromStatus: string | null; toStatus: string; note: string | null; actor: string; atUtc: string }[];
  documents: { id: string; kind: string; version: number; fileName: string; atUtc: string; body: string }[];
};

type Desk = {
  packages: { id: string; name: string; nameTh: string; durationDays: number | null; publicPrice: number; isActive: boolean; sortOrder: number; dtvEligible?: boolean; sessionsPerWeek?: number | null }[];
  payments: { id: string; status: string; amount: number; description: string; descriptionEn?: string; promptPayPayload: string | null; tierName: string; method: string; studentId: string; createdOn?: string; paidOn?: string | null; bucket?: string }[];
  settings: any;
  dtvApps?: any;
  dtvFunnel?: { source: string; step: string }[];
};

function rows(db: Desk): AppRow[] {
  return (db.dtvApps ?? []) as AppRow[];
}

const moves: Record<string, string[]> = {
  Submitted: ['PaymentPending', 'Cancelled'],
  PaymentPending: ['Paid', 'Cancelled'],
  Paid: ['DocumentsInProgress', 'Cancelled'],
  DocumentsInProgress: ['LetterIssued', 'ExtraDocumentsRequested', 'Cancelled'],
  ExtraDocumentsRequested: ['DocumentsInProgress'],
  LetterIssued: ['ExtraDocumentsRequested', 'Cancelled'],
  AppliedAtEmbassy: ['Cancelled'],
  Approved: ['Cancelled'],
  Refused: ['Cancelled'],
};
const studentMoves: Record<string, string[]> = {
  LetterIssued: ['AppliedAtEmbassy'],
  AppliedAtEmbassy: ['Approved', 'Refused'],
  Approved: ['Arrived'],
};

export function ensureDtv(db: Desk, save: () => void): void {
  const settings = db.settings;
  let changed = false;
  if (settings['offerDtvPrograms'] === undefined) {
    Object.assign(settings, {
      satCertified: true,
      satCertificateNumber: 'SAT-DEMO-0000',
      offerDtvPrograms: true,
      legalName: 'Muay Thai Gym',
      signatoryName: 'Demo Owner',
      dtvTurnaroundEn: 'The gym aims to prepare the letter within 3 working days after payment. This is the gym\'s own target, not an embassy rule.',
      dtvTurnaroundTh: 'ค่ายตั้งใจเตรียมจดหมายภายใน 3 วันทำการหลังชำระเงิน นี่คือเป้าหมายของค่ายเอง ไม่ใช่กฎสถานทูต',
      dtvRefundEn: 'Training fees follow the gym\'s written refund policy. Embassy fees are not refunded by the gym. The visa decision is not the gym\'s.',
      dtvRefundTh: 'การคืนค่าฝึกเป็นไปตามนโยบายของค่าย ค่ายไม่คืนค่าธรรมเนียมสถานทูต การตัดสินวีซ่าไม่ใช่หน้าที่ของค่าย',
      passportRetentionDays: 90,
    });
    changed = true;
  }
  if (!db.packages.some((row) => row.id === 'p-6')) {
    db.packages.push({
      id: 'p-6', name: '6 Months', nameTh: '6 เดือน', durationDays: 180, publicPrice: 48000,
      isActive: true, sortOrder: 7, dtvEligible: true, sessionsPerWeek: 5,
    });
    changed = true;
  }
  const six = db.packages.find((row) => row.id === 'p-6');
  if (six && six.dtvEligible === undefined) {
    six.dtvEligible = true;
    six.sessionsPerWeek = 5;
    changed = true;
  }
  if (!db.dtvApps) {
    db.dtvApps = samples();
    db.dtvFunnel = [
      { source: 'instagram', step: 'started' },
      { source: 'instagram', step: 'started' },
      { source: 'direct', step: 'started' },
      { source: 'instagram', step: 'submitted' },
      { source: 'direct', step: 'submitted' },
    ];
    changed = true;
  }
  if (changed) save();
}

export function dtvPublic(db: Desk) {
  const offered = Boolean(db.settings['offerDtvPrograms']);
  return {
    offered,
    disclaimerEn: DTV_DISCLAIMER,
    unverifiedEn: DTV_UNVERIFIED,
    turnaroundEn: db.settings['dtvTurnaroundEn'] ?? '',
    refundEn: db.settings['dtvRefundEn'] ?? '',
    programs: offered ? db.packages.filter((row) => row.dtvEligible && row.isActive).map((row) => ({
      id: row.id, name: row.name, durationDays: row.durationDays, sessionsPerWeek: row.sessionsPerWeek ?? null, publicPrice: row.publicPrice,
    })) : [],
    embassies: EMBASSIES,
  };
}

export function dtvStart(db: Desk, source: string, save: () => void): void {
  if (!db.settings['offerDtvPrograms']) fail('not_found');
  db.dtvFunnel = db.dtvFunnel ?? [];
  db.dtvFunnel.push({ source: source || 'direct', step: 'started' });
  save();
}

export function dtvSubmit(db: Desk, raw: Record<string, unknown>, save: () => void, charge: (amount: number, description: string) => { id: string; promptPayPayload: string | null }) {
  if (!db.settings['offerDtvPrograms']) fail('not_found');
  const required = ['firstName', 'lastName', 'email', 'phone', 'countryOfOrigin', 'nationality', 'dateOfBirth', 'passportNumber', 'passportExpiry', 'homeAddress', 'plannedArrival', 'embassyCode', 'packageId'];
  for (const key of required) if (!String(raw[key] ?? '').trim()) fail(key === 'dateOfBirth' ? 'date_of_birth' : key === 'passportNumber' ? 'passport_number' : key === 'passportExpiry' ? 'passport_expiry' : key === 'countryOfOrigin' ? 'country' : key === 'homeAddress' ? 'address' : key === 'plannedArrival' ? 'arrival' : key === 'embassyCode' ? 'embassy' : 'first_name');
  if (!String(raw['email']).includes('@')) fail('email');
  if (!EMBASSIES.includes(String(raw['embassyCode']))) fail('embassy');
  if (!raw['termsAccepted']) fail('terms');
  if (raw['currentlyInThailand'] && (!raw['currentVisaType'] || !raw['currentVisaExpiry'])) fail('current_visa');
  const arrival = String(raw['plannedArrival']);
  const expiry = String(raw['passportExpiry']);
  if (expiry < addMonths(arrival, 6)) fail('passport_window');
  const program = db.packages.find((row) => row.id === raw['packageId'] && row.dtvEligible);
  if (!program) fail('not_found');
  const payment = charge(program.publicPrice, program.name);
  const token = `demo-${Math.random().toString(36).slice(2, 8)}`;
  const row: AppRow = {
    id: `dtv-${token}`, status: 'PaymentPending', firstName: String(raw['firstName']).trim(), lastName: String(raw['lastName']).trim(),
    email: String(raw['email']).trim(), phone: String(raw['phone']).trim(), countryOfOrigin: String(raw['countryOfOrigin']).trim(),
    nationality: String(raw['nationality']).trim(), dateOfBirth: String(raw['dateOfBirth']), passportNumber: String(raw['passportNumber']).trim(),
    passportExpiry: expiry, hasPassportPhoto: false, homeAddress: String(raw['homeAddress']).trim(), plannedArrival: arrival,
    embassyCode: String(raw['embassyCode']), currentlyInThailand: Boolean(raw['currentlyInThailand']),
    currentVisaType: raw['currentVisaType'] ? String(raw['currentVisaType']) : null,
    currentVisaExpiry: raw['currentVisaExpiry'] ? String(raw['currentVisaExpiry']) : null,
    comments: raw['comments'] ? String(raw['comments']) : null,
    programName: program.name, programNameTh: program.nameTh, sessionsPerWeek: program.sessionsPerWeek ?? null, durationDays: program.durationDays,
    price: program.publicPrice, amountPaid: 0, paymentId: payment.id, source: raw['source'] ? String(raw['source']) : 'direct',
    programStart: arrival, programEnd: program.durationDays ? addDays(arrival, program.durationDays - 1) : arrival,
    token, referenceNumber: `DTV-DEMO-${token.slice(-4).toUpperCase()}`, packageId: program.id,
    timeline: [{ fromStatus: null, toStatus: 'PaymentPending', note: 'Submitted', actor: 'student', atUtc: new Date().toISOString() }],
    documents: [],
  };
  db.dtvApps = db.dtvApps ?? [];
  db.dtvApps.unshift(row);
  db.dtvFunnel = db.dtvFunnel ?? [];
  db.dtvFunnel.push({ source: row.source || 'direct', step: 'submitted' });
  save();
  return { id: row.id, token: row.token, status: row.status, amountDue: row.price, paymentId: payment.id, promptPayPayload: payment.promptPayPayload };
}

export function dtvMarkPaid(db: Desk, paymentId: string, amount: number, save: () => void): void {
  const row = rows(db).find((item) => item.paymentId === paymentId && item.status === 'PaymentPending');
  if (!row) return;
  row.amountPaid = amount;
  move(row, 'Paid', 'Payment received', 'owner');
  db.dtvFunnel = db.dtvFunnel ?? [];
  db.dtvFunnel.push({ source: row.source || 'direct', step: 'paid' });
  save();
}

export function dtvList(db: Desk, status: string | null) {
  return rows(db).filter((row) => !status || row.status === status).map(summary);
}

export function dtvDetail(db: Desk, id: string) {
  const row = rows(db).find((item) => item.id === id);
  if (!row) fail('not_found');
  return detail(row);
}

export function dtvByToken(db: Desk, token: string) {
  const row = rows(db).find((item) => item.token === token);
  if (!row) fail('not_found');
  return detail(row);
}

export function dtvStatus(db: Desk, id: string, status: string, note: string, byStudent: boolean, save: () => void) {
  const row = rows(db).find((item) => item.id === id);
  if (!row) fail('not_found');
  const allowed = (byStudent ? studentMoves : moves)[row.status] ?? [];
  if (!allowed.includes(status)) fail('invalid_status');
  move(row, status, note, byStudent ? 'student' : 'owner');
  save();
  return detail(row);
}

export function dtvIssue(db: Desk, id: string, save: () => void) {
  const row = rows(db).find((item) => item.id === id);
  if (!row) fail('not_found');
  if (!['Paid', 'DocumentsInProgress', 'ExtraDocumentsRequested'].includes(row.status)) fail('invalid_status');
  const version = row.documents.filter((doc) => doc.kind === 'letter').length + 1;
  const body = letter(db, row);
  row.documents.push({ id: `doc-${row.id}-l${version}`, kind: 'letter', version, fileName: `${row.referenceNumber}-v${version}.pdf`, atUtc: new Date().toISOString(), body });
  row.documents.push({ id: `doc-${row.id}-r${version}`, kind: 'receipt', version, fileName: `${row.referenceNumber}-receipt-v${version}.pdf`, atUtc: new Date().toISOString(), body: receipt(db, row) });
  if (row.status !== 'LetterIssued') move(row, 'LetterIssued', 'Letter issued', 'owner');
  save();
  return detail(row);
}

export function dtvDeletePassport(db: Desk, id: string, save: () => void): void {
  const row = rows(db).find((item) => item.id === id);
  if (!row) fail('not_found');
  row.passportNumber = 'deleted';
  row.hasPassportPhoto = false;
  save();
}

export function dtvSummary(db: Desk) {
  const apps = rows(db);
  const funnel = db.dtvFunnel ?? [];
  const sources = [...new Set([...apps.map((row) => row.source || 'direct'), ...funnel.map((row) => row.source)])];
  const counts = new Map<string, number>();
  for (const row of apps) counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
  return {
    byStatus: [...counts.entries()].map(([status, count]) => ({ status, count })),
    revenue: apps.reduce((sum, row) => sum + row.amountPaid, 0),
    sources: sources.map((source) => ({
      source,
      started: funnel.filter((row) => row.source === source && row.step === 'started').length,
      submitted: apps.filter((row) => (row.source || 'direct') === source).length,
      paid: apps.filter((row) => (row.source || 'direct') === source && row.amountPaid > 0).length,
    })),
  };
}

export function dtvSettings(db: Desk) {
  const s = db.settings;
  return {
    satCertified: Boolean(s['satCertified']),
    satCertificateNumber: s['satCertificateNumber'] ?? '',
    offerDtvPrograms: Boolean(s['offerDtvPrograms']),
    canOffer: Boolean(s['satCertified']) && String(s['satCertificateNumber'] ?? '').trim().length > 0,
    legalName: s['legalName'] ?? '',
    signatoryName: s['signatoryName'] ?? '',
    dtvTurnaroundEn: s['dtvTurnaroundEn'] ?? '',
    dtvTurnaroundTh: s['dtvTurnaroundTh'] ?? '',
    dtvRefundEn: s['dtvRefundEn'] ?? '',
    dtvRefundTh: s['dtvRefundTh'] ?? '',
    passportRetentionDays: Number(s['passportRetentionDays'] ?? 90),
    disclaimerEn: DTV_DISCLAIMER,
    disclaimerTh: DTV_DISCLAIMER_TH,
    unverifiedEn: DTV_UNVERIFIED,
    unverifiedTh: DTV_UNVERIFIED_TH,
  };
}

export function dtvSaveSettings(db: Desk, raw: Record<string, unknown>, save: () => void) {
  const certified = Boolean(raw['satCertified']);
  const number = String(raw['satCertificateNumber'] ?? '').trim();
  const can = certified && number.length > 0;
  if (raw['offerDtvPrograms'] && !can) fail('sat_required');
  Object.assign(db.settings, {
    satCertified: certified,
    satCertificateNumber: number,
    offerDtvPrograms: Boolean(raw['offerDtvPrograms']) && can,
    legalName: raw['legalName'] ?? '',
    signatoryName: raw['signatoryName'] ?? '',
    dtvTurnaroundEn: raw['dtvTurnaroundEn'] ?? '',
    dtvTurnaroundTh: raw['dtvTurnaroundTh'] ?? '',
    dtvRefundEn: raw['dtvRefundEn'] ?? '',
    dtvRefundTh: raw['dtvRefundTh'] ?? '',
    passportRetentionDays: Number(raw['passportRetentionDays'] ?? 90),
  });
  save();
  return dtvSettings(db);
}

export function checklist(embassy: string) {
  const rows = (code: string) => CHECKLIST.map((item, index) => ({
    id: `${code}-${index + 1}`, embassyCode: code, titleEn: item[0], titleTh: item[1], verified: false,
    lastReviewed: null as string | null, sourceUrl: index === CHECKLIST.length - 1 ? 'https://www.thaievisa.go.th' : null,
    unverifiedEn: DTV_UNVERIFIED, unverifiedTh: DTV_UNVERIFIED_TH,
  }));
  return rows(embassy);
}

function summary(row: AppRow) {
  return { id: row.id, name: `${row.firstName} ${row.lastName}`, status: row.status, programName: row.programName, embassyCode: row.embassyCode, price: row.price, amountPaid: row.amountPaid, referenceNumber: row.referenceNumber, source: row.source };
}

function detail(row: AppRow) {
  return { ...row, name: `${row.firstName} ${row.lastName}`, disclaimerEn: DTV_DISCLAIMER, disclaimerTh: DTV_DISCLAIMER_TH, timeline: row.timeline, documents: row.documents.map(({ body: _body, ...doc }) => doc), checklist: checklist(row.embassyCode) };
}

function move(row: AppRow, status: string, note: string, actor: string): void {
  row.timeline.push({ fromStatus: row.status, toStatus: status, note, actor, atUtc: new Date().toISOString() });
  row.status = status;
}

function letter(db: Desk, row: AppRow): string {
  return [
    String(db.settings['legalName'] || 'Muay Thai Gym'),
    String(db.settings['address'] || ''),
    `Ref ${row.referenceNumber}`,
    'Enrollment letter',
    `${row.firstName} ${row.lastName}`,
    `Nationality: ${row.nationality}`,
    `Passport: ${row.passportNumber}`,
    `Program: ${row.programName}`,
    `Dates: ${row.programStart} - ${row.programEnd}`,
    `Sessions per week: ${row.sessionsPerWeek ?? '-'}`,
    `Paid: ${row.amountPaid || row.price} THB`,
    `SAT certificate: ${db.settings['satCertificateNumber'] || ''}`,
    `Signatory: ${db.settings['signatoryName'] || ''}`,
    '',
    DTV_DISCLAIMER,
    DTV_UNVERIFIED,
  ].join('\n');
}

function receipt(db: Desk, row: AppRow): string {
  return [String(db.settings['legalName'] || 'Muay Thai Gym'), `Receipt ${row.referenceNumber}`, `${row.firstName} ${row.lastName}`, row.programName, `${row.amountPaid || row.price} THB`, DTV_DISCLAIMER, DTV_UNVERIFIED].join('\n');
}

function samples(): AppRow[] {
  const base = (token: string, first: string, passport: string, status: string, paid: number, embassy: string, source: string): AppRow => ({
    id: `dtv-${token}`, status, firstName: first, lastName: 'Demo', email: `${first.toLowerCase()}.demo@example.com`, phone: '+1-000-000-0101',
    countryOfOrigin: 'Sampleland', nationality: 'Sampleland', dateOfBirth: '1992-02-02', passportNumber: passport, passportExpiry: '2031-01-01',
    hasPassportPhoto: false, homeAddress: '1 Demo Street, Sample City', plannedArrival: '2026-08-01', embassyCode: embassy,
    currentlyInThailand: false, currentVisaType: null, currentVisaExpiry: null, comments: null,
    programName: '6 Months', programNameTh: '6 เดือน', sessionsPerWeek: 5, durationDays: 180, price: 48000, amountPaid: paid,
    paymentId: paid ? `pay-${token}` : `pay-${token}`, source, programStart: '2026-08-01', programEnd: '2027-01-27',
    token, referenceNumber: `DTV-${token.toUpperCase()}`, packageId: 'p-6',
    timeline: [{ fromStatus: null, toStatus: status, note: 'Demo', actor: 'owner', atUtc: '2026-11-01T00:00:00Z' }],
    documents: [],
  });
  const lettered = base('demo-dtv-ken', 'Ken', 'X0000003', 'LetterIssued', 48000, 'singapore', 'instagram');
  lettered.documents.push({ id: 'doc-ken', kind: 'letter', version: 1, fileName: 'DTV-DEMO-DTV-KEN-v1.pdf', atUtc: '2026-11-02T00:00:00Z', body: 'Enrollment letter\nKen Demo\nPassport: X0000003\nProgram: 6 Months\n' + DTV_DISCLAIMER });
  return [
    base('demo-dtv-narin', 'Narin', 'X0000001', 'PaymentPending', 0, 'london', 'instagram'),
    base('demo-dtv-suda', 'Suda', 'X0000002', 'DocumentsInProgress', 48000, 'paris', 'direct'),
    lettered,
    base('demo-dtv-pim', 'Pim', 'X0000004', 'Arrived', 48000, 'los-angeles', 'instagram'),
  ];
}

function addMonths(iso: string, months: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + months, day));
  return date.toISOString().slice(0, 10);
}

function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function fail(code: string): never {
  throw new Error(code);
}
