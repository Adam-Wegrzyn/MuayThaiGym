export interface PageImage { id: string; order: number; url: string; focusX: number; focusY: number; altText: string; }
export interface PageSection {
  id: string; order: number; templateType: string; isVisible: boolean;
  title: string; titleTh: string; body: string; bodyTh: string; settingsJson: string; images: PageImage[];
}
export interface PageReview { id: string; quote: string; quoteTh: string; author: string; }
export interface PublicPage {
  name: string; slug: string; satCertified: boolean; dtvOffered: boolean;
  refundEn: string; refundTh: string; reviews: PageReview[]; sections: PageSection[];
}

type Store = {
  settings: Record<string, unknown>;
  page?: any;
};

const templates = ['hero', 'split', 'gallery', 'trainers', 'packages', 'rooms', 'schedule', 'dtv', 'faq', 'banner', 'contact'];

export function photo(label: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="${color}"/><circle cx="600" cy="360" r="180" fill="#fffaf3" opacity="0.35"/><text x="600" y="430" text-anchor="middle" font-family="Georgia,serif" font-size="72" fill="#1c1612">${label}</text></svg>`;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

const stock: Record<string, { file: string; x: number; y: number; alt: string }> = {
  'img-hero': { file: 'kontong-3.jpg', x: 48, y: 46, alt: 'The ring at Kontong Muay Thai' },
  'img-about': { file: 'kontong-4.jpg', x: 62, y: 48, alt: 'Pad work at Kontong' },
  'img-pass': { file: 'kontong-2.jpg', x: 50, y: 40, alt: 'Training in the Kontong ring' },
  'img-pass-2': { file: 'kontong-4.jpg', x: 62, y: 48, alt: 'Pad work at Kontong' },
  'img-pass-3': { file: 'kontong-1.jpg', x: 40, y: 42, alt: 'Class on the mats' },
  'img-pass-4': { file: 'kontong-5.jpg', x: 50, y: 46, alt: 'Kontong ring' },
  'img-pass-5': { file: 'kontong-6.jpg', x: 50, y: 55, alt: 'Heavy bags at the gym door' },
  'img-pass-6': { file: 'kontong-3.jpg', x: 48, y: 46, alt: 'The gym floor' },
  'img-room': { file: 'room-bungalow.jpg', x: 72, y: 78, alt: 'Wooden bungalow bedroom' },
  'img-room-2': { file: 'room-private.jpg', x: 50, y: 68, alt: 'Private room with two beds' },
  'img-room-3': { file: 'room-fan.jpg', x: 42, y: 48, alt: 'Guest room with a ceiling fan' },
  'img-room-4': { file: 'room-dorm.jpg', x: 42, y: 48, alt: 'Dorm room with bunk beds' },
  'img-t1': { file: 'coach-a.jpg', x: 50, y: 16, alt: 'Fighter in the gym' },
  'img-t2': { file: 'knee.jpg', x: 68, y: 20, alt: 'Coach holding a belly pad' },
  'img-t3': { file: 'pads-indoor.jpg', x: 18, y: 28, alt: 'Fighter throwing a kick' },
  'img-g1': { file: 'kontong-1.jpg', x: 40, y: 42, alt: 'Class on the mats' },
  'img-g2': { file: 'kontong-2.jpg', x: 50, y: 40, alt: 'Training in the Kontong ring' },
  'img-g3': { file: 'kontong-3.jpg', x: 48, y: 46, alt: 'The gym floor and ring' },
  'img-g4': { file: 'kontong-4.jpg', x: 62, y: 48, alt: 'Pad work at Kontong' },
  'img-g5': { file: 'kontong-5.jpg', x: 50, y: 46, alt: 'Kontong ring' },
  'img-g6': { file: 'kontong-6.jpg', x: 50, y: 55, alt: 'Heavy bags at the gym door' },
  'img-dtv': { file: 'kontong-5.jpg', x: 50, y: 46, alt: 'Kontong ring' },
};

function shot(id: string, order: number, label: string, color: string, alt: string): PageImage {
  const row = stock[id];
  if (row) return { id, order, url: '/photos/' + row.file, focusX: row.x, focusY: row.y, altText: row.alt || alt };
  return { id, order, url: photo(label, color), focusX: 50, focusY: 40, altText: alt };
}

function fillStock(page: PublicPage): boolean {
  let changed = false;
  for (const section of page.sections ?? []) {
    const untouched = (section.images ?? []).every((image) => String(image.url ?? '').startsWith('/photos/') || String(image.url ?? '').startsWith('data:image/svg'));
    for (const image of section.images ?? []) {
      const row = stock[image.id];
      const url = String(image.url ?? '');
      const oldDemo = ['/photos/hero.jpg', '/photos/gym.jpg', '/photos/pads-indoor.jpg', '/photos/knee.jpg', '/photos/class.jpg', '/photos/lamai.jpg', '/photos/group.jpg', '/photos/train.jpg', '/photos/drill.jpg', '/photos/ropes.jpg'].includes(url);
      const trainingOnARoom = image.id.startsWith('img-room') && ['/photos/ropes.jpg', '/photos/lamai.jpg', '/photos/drill.jpg', '/photos/hero.jpg'].includes(url);
      const swapDemo = oldDemo && !image.id.startsWith('img-room') && !image.id.startsWith('img-t');
      if (!row || (!url.startsWith('data:image/svg') && !trainingOnARoom && !swapDemo)) continue;
      image.url = '/photos/' + row.file;
      image.focusX = row.x;
      image.focusY = row.y;
      image.altText = row.alt;
      changed = true;
    }
    if (!untouched) continue;
    for (const id of Object.keys(stock)) {
      if (!id.startsWith(section.templateType === 'packages' ? 'img-pass' : section.templateType === 'rooms' ? 'img-room' : 'skip')) continue;
      if (section.images.some((image) => image.id === id)) continue;
      const row = stock[id];
      section.images.push({ id, order: section.images.length + 1, url: '/photos/' + row.file, focusX: row.x, focusY: row.y, altText: row.alt });
      changed = true;
    }
  }
  return changed;
}

const oldDtv = 'If you are asking your embassy about a long stay, start with the form. The gym only prepares training papers.';
const dtvBody = 'The Destination Thailand Visa is a long-stay route some students use while they train. The gym can prepare an enrollment letter, a training schedule, and a receipt. You apply yourself. Thai authorities decide the visa, and this page does not promise an approval.';
const dtvBodyTh = 'วีซ่า DTV เป็นช่องทางอยู่ยาวที่นักเรียนบางคนใช้ระหว่างมาฝึก ค่ายเตรียมหนังสือรับรอง ตารางฝึก และใบเสร็จได้ คุณยื่นเอง หน่วยงานไทยเป็นผู้ตัดสิน และหน้านี้ไม่ได้รับประกันผลวีซ่า';

function ensureDtvStory(page: PublicPage): boolean {
  let changed = false;
  const section = page.sections?.find((row) => row.templateType === 'dtv');
  if (section) {
    if (!section.body || section.body === oldDtv) {
      section.title = 'Destination Thailand Visa';
      section.titleTh = 'วีซ่าอยู่ยาว DTV';
      section.body = dtvBody;
      section.bodyTh = dtvBodyTh;
      section.isVisible = true;
      changed = true;
    }
    if (!section.images?.length) {
      section.images = [shot('img-dtv', 1, 'DTV', '#e7cbb0', 'A Muay Thai bout at night')];
      changed = true;
    }
  }
  if (page.name === 'Muay Thai Gym') {
    page.name = 'Kontong Muay Thai';
    changed = true;
  }
  const hero = page.sections?.find((row) => row.templateType === 'hero');
  if (hero && (hero.title === 'Train Muay Thai in Bangkok' || hero.title === 'Train at Kontong')) {
    hero.title = 'Train at Kontong Muay Thai';
    hero.titleTh = 'ฝึกที่ค่ายมวยกรทอง';
    hero.body = 'Over 35 years in Muay Thai. All levels, from the first class to a fighter.';
    hero.bodyTh = 'มวยไทยมากว่า 35 ปี มือใหม่จนถึงนักชก';
    hero.settingsJson = JSON.stringify({
      chips: ['Muay Thai and kickboxing', 'All levels', 'DTV training papers'],
      chipsTh: ['มวยไทยและคิกบ็อกซิ่ง', 'ทุกระดับ', 'เอกสาร DTV'],
    });
    changed = true;
  }
  const about = page.sections?.find((row) => row.templateType === 'split');
  if (about && about.title === 'A neighbourhood gym') {
    about.title = 'The Kontong gym';
    about.titleTh = 'ค่ายกรทอง';
    about.body = 'Pads, clinch, and a ring under one roof in Bang Sao Thong. Pay when you arrive, or pay now with PromptPay.';
    about.bodyTh = 'เป้า คลินช์ และเวทีในค่ายที่บางเสาธง จ่ายตอนมา หรือจ่ายตอนนี้ด้วยพร้อมเพย์';
    changed = true;
  }
  return changed;
}

export function ensurePage(db: Store, save: () => void): PublicPage {
  if (db.page?.sections?.length) {
    if (fillStock(db.page) || ensureDtvStory(db.page)) save();
    return db.page;
  }
  const page: PublicPage = {
    name: 'Kontong Muay Thai',
    slug: 'muay-thai-gym',
    satCertified: Boolean(db.settings['satCertified']),
    dtvOffered: Boolean(db.settings['offerDtvPrograms']),
    refundEn: 'Cancel a class a day ahead and we move the session. Room nights follow the dates you book.',
    refundTh: 'ยกเลิกคลาสล่วงหน้าหนึ่งวัน เราเลื่อนให้ ค่าห้องคิดตามวันที่จอง',
    reviews: [
      { id: 'rev-1', quote: 'The morning class was small enough that the coach fixed my guard.', quoteTh: 'คลาสเช้าคนไม่เยอะ ครูแก้การ์ดให้', author: 'A. Demo' },
      { id: 'rev-2', quote: 'I booked a fan room for the week and slept after training.', quoteTh: 'จองห้องพัดลมหนึ่งสัปดาห์ นอนหลังซ้อมได้', author: 'B. Demo' },
    ],
    sections: [
      section('hero', 1, 'Train at Kontong Muay Thai', 'ฝึกที่ค่ายมวยกรทอง', 'Over 35 years in Muay Thai. All levels, from the first class to a fighter.', 'มวยไทยมากว่า 35 ปี มือใหม่จนถึงนักชก',
        '{"chips":["Muay Thai and kickboxing","All levels","DTV training papers"],"chipsTh":["มวยไทยและคิกบ็อกซิ่ง","ทุกระดับ","เอกสาร DTV"]}',
        [shot('img-hero', 1, 'Ring', '#e7cbb0', 'Training ring in warm light')]),
      section('split', 2, 'The Kontong gym', 'ค่ายกรทอง', 'Pads, clinch, and a ring under one roof in Bang Sao Thong. Pay when you arrive, or pay now with PromptPay.', 'เป้า คลินช์ และเวทีในค่ายที่บางเสาธง จ่ายตอนมา หรือจ่ายตอนนี้ด้วยพร้อมเพย์',
        '{"side":"right"}', [shot('img-about', 1, 'Pads', '#d7c4a8', 'Coach holding pads')]),
      section('packages', 3, 'Training passes', 'แพ็กเกจฝึก', '', '', '{}', [
        shot('img-pass', 1, 'Pass', '#efd8c4', 'Training pass'),
        shot('img-pass-2', 2, 'Pass', '#efd8c4', 'Training pass'),
        shot('img-pass-3', 3, 'Pass', '#efd8c4', 'Training pass'),
        shot('img-pass-4', 4, 'Pass', '#efd8c4', 'Training pass'),
        shot('img-pass-5', 5, 'Pass', '#efd8c4', 'Training pass'),
        shot('img-pass-6', 6, 'Pass', '#efd8c4', 'Training pass'),
      ]),
      section('schedule', 4, 'This week', 'สัปดาห์นี้', '', '', '{}', []),
      section('rooms', 5, 'Train and stay', 'ฝึกและพัก', 'Book a room on its own. If it is free on your dates, it is held for you.', 'จองห้องแยกจากแพ็กเกจ ถ้าว่างในวันที่เลือก ห้องจะถูกกันไว้', '{}',
        [
          shot('img-room', 1, 'Room', '#efe2cf', 'Simple guest room'),
          shot('img-room-2', 2, 'Room', '#efe2cf', 'Simple guest room'),
          shot('img-room-3', 3, 'Room', '#efe2cf', 'Simple guest room'),
          shot('img-room-4', 4, 'Room', '#efe2cf', 'Simple guest room'),
        ]),
      section('trainers', 6, 'Coaches', 'ครูฝึก', '', '', '{}', [
        shot('img-t1', 1, 'A', '#d4532b', 'Coach A'),
        shot('img-t2', 2, 'B', '#a97812', 'Coach B'),
        shot('img-t3', 3, 'C', '#0f6e67', 'Coach C'),
      ]),
      section('gallery', 7, 'The gym', 'ในค่าย', '', '', '{}', [
        shot('img-g1', 1, 'Floor', '#e7dccb', 'Gym floor'),
        shot('img-g2', 2, 'Bags', '#c9b59a', 'Heavy bags'),
        shot('img-g3', 3, 'Yard', '#b7c4b0', 'Yard outside the gym'),
        shot('img-g4', 4, 'Ring', '#e7cbb0', 'Ring ropes'),
        shot('img-g5', 5, 'Mats', '#d8c3a5', 'Mats'),
        shot('img-g6', 6, 'Door', '#efe6d6', 'Front door'),
      ]),
      section('dtv', 8, 'Destination Thailand Visa', 'วีซ่าอยู่ยาว DTV', dtvBody, dtvBodyTh, '{}', [shot('img-dtv', 1, 'DTV', '#e7cbb0', 'A Muay Thai bout at night')]),
      section('faq', 9, 'Questions', 'คำถาม', '', '', '{"items":[{"q":"Can I start as a beginner?","a":"Yes. Tell us when you book and the coach will keep the round simple.","qTh":"มือใหม่เริ่มได้ไหม","aTh":"ได้ บอกตอนจอง ครูจะจัดรอบให้เหมาะ"},{"q":"When do I pay?","a":"Pay now with PromptPay, or pay the gym when you arrive.","qTh":"จ่ายเมื่อไร","aTh":"จ่ายตอนนี้ด้วยพร้อมเพย์ หรือจ่ายที่ค่ายตอนมาถึง"}]}', []),
      section('contact', 10, 'Find the gym', 'มาค่าย', '', '', '{"hours":"Mon–Sat, classes 07:30 and 16:00","hoursTh":"จันทร์–เสาร์ คลาส 07:30 และ 16:00","whatsapp":"+10000000199"}', []),
    ],
  };
  const trainers = page.sections.find((row) => row.templateType === 'trainers');
  if (trainers) trainers.settingsJson = JSON.stringify({ people: [
    { name: 'Coach A', line: 'Pads and footwork', lineTh: 'เป้าและฟุตเวิร์ก' },
    { name: 'Coach B', line: 'Clinch', lineTh: 'คลินช์' },
    { name: 'Coach C', line: 'All levels', lineTh: 'ทุกระดับ' },
  ] });
  db.page = page;
  save();
  return page;
}

export function readPage(db: Store, owner: boolean): PublicPage {
  const page = ensurePage(db, () => undefined);
  page.satCertified = false;
  page.dtvOffered = Boolean(db.settings['offerDtvPrograms']) && Boolean(db.settings['dtvOwnerChoice']);
  return {
    ...page,
    sections: owner ? page.sections : page.sections.filter((row) => row.isVisible).map((row) => ({
      ...row,
      images: row.images.filter((image) => !!image.url),
    })),
  };
}

export function saveSection(db: Store, id: string, raw: Record<string, unknown>, save: () => void): PublicPage {
  const page = ensurePage(db, save);
  const section = page.sections.find((row) => row.id === id);
  if (!section) fail('not_found');
  if (raw['templateType'] && templates.includes(String(raw['templateType']))) section.templateType = String(raw['templateType']);
  section.isVisible = Boolean(raw['isVisible']);
  section.title = clip(raw['title'], 80);
  section.titleTh = clip(raw['titleTh'], 80);
  section.body = clip(raw['body'], 400);
  section.bodyTh = clip(raw['bodyTh'], 400);
  if (typeof raw['settingsJson'] === 'string') section.settingsJson = raw['settingsJson'];
  save();
  return readPage(db, true);
}

export function addSection(db: Store, template: string, save: () => void): PublicPage {
  if (!templates.includes(template)) fail('invalid_value');
  const page = ensurePage(db, save);
  page.sections.push(section(template, page.sections.length + 1, '', '', '', '', '{}', []));
  save();
  return readPage(db, true);
}

export function moveSection(db: Store, id: string, direction: number, save: () => void): PublicPage {
  const page = ensurePage(db, save);
  const index = page.sections.findIndex((row) => row.id === id);
  const next = index + direction;
  if (index < 0 || next < 0 || next >= page.sections.length) return readPage(db, true);
  const [row] = page.sections.splice(index, 1);
  page.sections.splice(next, 0, row);
  page.sections.forEach((item, i) => item.order = i + 1);
  save();
  return readPage(db, true);
}

export function putImage(db: Store, sectionId: string, imageId: string | null, dataUrl: string, alt: string, save: () => void): PageImage {
  const page = ensurePage(db, save);
  const section = page.sections.find((row) => row.id === sectionId);
  if (!section) fail('not_found');
  if (imageId) {
    const image = section.images.find((row) => row.id === imageId);
    if (!image) fail('not_found');
    if (dataUrl) image.url = dataUrl;
    if (alt) image.altText = clip(alt, 140);
    save();
    return image;
  }
  const image = { id: 'img-' + Math.random().toString(36).slice(2, 8), order: section.images.length + 1, url: dataUrl, focusX: 50, focusY: 50, altText: clip(alt, 140) };
  section.images.push(image);
  save();
  return image;
}

export function focusImage(db: Store, imageId: string, x: number, y: number, alt: string | null, save: () => void): void {
  const page = ensurePage(db, save);
  for (const section of page.sections) {
    const image = section.images.find((row) => row.id === imageId);
    if (!image) continue;
    image.focusX = Math.min(100, Math.max(0, x));
    image.focusY = Math.min(100, Math.max(0, y));
    if (alt !== null) image.altText = clip(alt, 140);
  }
  save();
}

export function saveTrust(db: Store, raw: { refundEn?: string; refundTh?: string; reviews?: PageReview[] }, save: () => void): void {
  const page = ensurePage(db, save);
  page.refundEn = clip(raw.refundEn, 400);
  page.refundTh = clip(raw.refundTh, 400);
  page.reviews = (raw.reviews ?? []).filter((row) => row.quote || row.quoteTh).slice(0, 8);
  save();
}

function section(type: string, order: number, title: string, titleTh: string, body: string, bodyTh: string, settings: string, images: PageImage[]): PageSection {
  return { id: 'sec-' + type, order, templateType: type, isVisible: true, title, titleTh, body, bodyTh, settingsJson: settings, images };
}

function clip(value: unknown, max: number): string {
  const text = String(value ?? '').trim();
  return text.length <= max ? text : text.slice(0, max);
}

function fail(code: string): never {
  throw new Error(code);
}
