import { Injectable, signal } from '@angular/core';

type Lang = 'th' | 'en';

const dict: Record<string, Record<Lang, string>> = {
  camp: { th: 'ค่าย', en: 'Camp' },
  staff: { th: 'พนักงาน', en: 'Staff' },
  tryOwner: { th: 'ลองเป็นเจ้าของ', en: 'Try as Owner' },
  tryTrainer: { th: 'ลองเป็นครู', en: 'Try as Trainer' },
  tryStudent: { th: 'ลองเป็นนักเรียน', en: 'Try as Student' },
  resetDemo: { th: 'ล้างเดโม', en: 'Reset demo' },
  demoRef: { th: 'รหัสเดโมของรายการนี้', en: 'Demo reference for this booking' },
  cancelSlot: { th: 'ยกเลิก', en: 'Cancel' },
  removeBooking: { th: 'ลบการจอง', en: 'Remove booking' },
  removeBookingAsk: { th: 'ลบรายการนี้? ถ้าเป็นห้อง ห้องจะว่างอีกครั้ง', en: 'Remove this booking? A room stay becomes free again.' },
  removed: { th: 'ลบแล้ว', en: 'Removed' },
  today: { th: 'วันนี้', en: 'Today' },
  checkin: { th: 'เช็คชื่อ', en: 'Check in' },
  schedule: { th: 'ตาราง', en: 'Schedule' },
  more: { th: 'เพิ่มเติม', en: 'More' },
  book: { th: 'จอง', en: 'Book' },
  bookTraining: { th: 'จองฝึก', en: 'Book training' },
  trainStay: { th: 'ฝึกและพัก', en: 'Train & Stay' },
  pageEdit: { th: 'หน้าค่าย', en: 'Gym page' },
  previewStudent: { th: 'ดูแบบนักเรียน', en: 'Preview as student' },
  changePhoto: { th: 'เปลี่ยนรูป', en: 'Change photo' },
  addPhoto: { th: 'เพิ่มรูป', en: 'Add photo' },
  hideSection: { th: 'ซ่อนส่วนนี้', en: 'Hide this section' },
  showSection: { th: 'แสดงส่วนนี้', en: 'Show this section' },
  altText: { th: 'คำอธิบายรูป', en: 'Alt text' },
  refundNote: { th: 'นโยบายการคืนเงิน', en: 'Refund policy' },
  myPass: { th: 'บัตรของฉัน', en: 'My pass' },
  classes: { th: 'คลาส', en: 'Classes' },
  packages: { th: 'แพ็กเกจ', en: 'Packages' },
  stay: { th: 'ที่พัก', en: 'Stay' },
  privates: { th: 'ส่วนตัว', en: 'Privates' },
  spots: { th: 'ว่าง', en: 'left' },
  placesFree: { th: 'ที่ว่าง', en: 'places free' },
  noFreePlaces: { th: 'ไม่มีที่ว่างแล้ว', en: 'No free places left' },
  bookingClosed: { th: 'ปิดรับจองแล้ว', en: 'Booking closed' },
  gymClosedDay: { th: 'ค่ายปิดวันนี้ ไม่มีที่จอง', en: 'The gym is closed this day. There are no places to book.' },
  dropInHint: { th: 'เลือกวันและคลาส ถ้ายังไม่มีแพ็กเกจ จะคิดตามราคารายครั้ง', en: 'Pick a day and a class. If you have no pass, this class is charged at the drop-in price.' },
  bookClass: { th: 'จองคลาส', en: 'Book a class' },
  bookStudent: { th: 'จองให้นักเรียน', en: 'Book a student' },
  pastBookHint: { th: 'ถ้าลืมจอง เลือกวันเก่า แล้วจองและเช็คชื่อได้', en: 'If a booking was missed, pick the earlier day, then book and check the student in.' },
  checkInNow: { th: 'เช็คชื่อเลย', en: 'Check in now' },
  full: { th: 'เต็มแล้ว', en: 'Full' },
  yourName: { th: 'ชื่อ', en: 'Name' },
  phone: { th: 'เบอร์โทร', en: 'Phone' },
  line: { th: 'ไลน์', en: 'LINE' },
  confirm: { th: 'ยืนยัน', en: 'Confirm' },
  close: { th: 'ปิด', en: 'Close' },
  paid: { th: 'จ่ายแล้ว', en: 'Paid' },
  unpaid: { th: 'ค้างจ่าย', en: 'Unpaid' },
  partial: { th: 'จ่ายบางส่วน', en: 'Part paid' },
  cash: { th: 'เงินสด รับแล้ว', en: 'Paid cash' },
  promptpay: { th: 'พร้อมเพย์ รับแล้ว', en: 'Paid PromptPay' },
  slip: { th: 'แนบสลิป', en: 'Add slip' },
  amount: { th: 'จำนวนเงิน', en: 'Amount' },
  expiring: { th: 'ใกล้หมดอายุ', en: 'Expiring soon' },
  revenue: { th: 'รายได้เดือนนี้', en: 'This month' },
  seeMonth: { th: 'ดูทั้งเดือน', en: 'See the month' },
  month: { th: 'รายได้เดือน', en: 'Month' },
  earlier: { th: 'เดือนก่อน', en: 'Earlier month' },
  later: { th: 'เดือนถัดไป', en: 'Later month' },
  received: { th: 'รับแล้ว', en: 'Received' },
  stillOpen: { th: 'ยังค้าง', en: 'Still open' },
  byWeek: { th: 'รายสัปดาห์', en: 'By week' },
  byProduct: { th: 'มาจากอะไร', en: 'Where it came from' },
  byTier: { th: 'ราคา', en: 'Price tier' },
  byMethod: { th: 'ช่องทาง', en: 'How it was paid' },
  payments: { th: 'รายการ', en: 'Payments' },
  clearMoney: { th: 'ล้างการจ่ายและรายได้', en: 'Clear payments and income' },
  clearMoneyAsk: { th: 'ล้างการจ่ายและรายได้ทั้งหมด? การจองและห้องพักยังอยู่ แต่ยอดค้างจ่ายจะหาย', en: 'Clear all payments and income? Bookings and room stays stay, and unpaid amounts are cleared.' },
  tookCash: { th: 'เงินสด', en: 'Cash' },
  tookPromptPay: { th: 'พร้อมเพย์', en: 'PromptPay' },
  tookCard: { th: 'บัตร', en: 'Card' },
  'bucket.package': { th: 'แพ็กเกจ', en: 'Packages' },
  'bucket.dropin': { th: 'รายครั้ง', en: 'Drop-in' },
  'bucket.private': { th: 'ส่วนตัว', en: 'Privates' },
  'bucket.room': { th: 'ห้องพัก', en: 'Rooms' },
  dtv: { th: 'ดีทีวี', en: 'DTV' },
  dtvPapers: { th: 'ถามเรื่องเอกสาร', en: 'Ask about training papers' },
  dtvOffer: { th: 'เปิดโปรแกรม DTV', en: 'Offer DTV programs' },
  dtvLegal: { th: 'ชื่อตามกฎหมาย', en: 'Legal name' },
  dtvSignatory: { th: 'ผู้ลงนาม', en: 'Signatory' },
  dtvTurnaround: { th: 'ระยะเวลาออกจดหมาย (นักเรียนเห็นภาษาอังกฤษ)', en: 'Letter timing shown to students (English)' },
  dtvTurnaroundTh: { th: 'ระยะเวลาออกจดหมาย (สำหรับเจ้าของ)', en: 'Letter timing for the owner (Thai)' },
  dtvRefund: { th: 'นโยบายคืนเงินที่นักเรียนเห็น (ภาษาอังกฤษ)', en: 'Refund policy students see (English)' },
  dtvRefundTh: { th: 'นโยบายคืนเงินสำหรับเจ้าของ (ภาษาไทย)', en: 'Refund policy for the owner (Thai)' },
  dtvKeep: { th: 'เก็บบันทึกกี่วัน', en: 'Keep records for days' },
  dtvUnverified: { th: 'ยังไม่ได้ตรวจสอบ - ไม่รับประกัน', en: 'To be verified - not guaranteed' },
  dtvDisclaimer: { th: 'ข้อมูลวีซ่าอาจไม่ครบหรือไม่เป็นปัจจุบัน และไม่รับประกัน 100% นักเรียนต้องตรวจกับสถานทูตและ thaievisa.go.th การตัดสินเป็นของหน่วยงานไทยเท่านั้น ค่ายให้เฉพาะเอกสารการฝึก', en: 'Visa information may be incomplete or out of date and is not guaranteed. Students must check their embassy and thaievisa.go.th. Thai authorities decide. The gym only provides training documents.' },
  dtvStudentsEnglish: { th: 'หน้าของนักเรียนเป็นภาษาอังกฤษอย่างเดียว', en: 'Student pages are English only' },
  dtvApplications: { th: 'ใบสมัคร DTV', en: 'DTV applications' },
  dtvStatus: { th: 'สถานะ', en: 'Status' },
  dtvNote: { th: 'บันทึก', en: 'Note' },
  dtvChange: { th: 'เปลี่ยนสถานะ', en: 'Change status' },
  dtvIssue: { th: 'ออกจดหมาย', en: 'Issue letter' },
  dtvExtra: { th: 'ขอเอกสารเพิ่ม', en: 'Request extra documents' },
  dtvRevenue: { th: 'รายได้ DTV', en: 'DTV revenue' },
  dtvStarted: { th: 'เริ่มฟอร์ม', en: 'Form started' },
  dtvSubmitted: { th: 'ส่งแล้ว', en: 'Submitted' },
  dtvPaidCount: { th: 'จ่ายแล้ว', en: 'Paid' },
  dtvEligible: { th: 'ใช้กับ DTV ได้', en: 'DTV eligible' },
  dtvPerWeek: { th: 'ครั้งต่อสัปดาห์', en: 'Sessions per week' },
  dtvSample: { th: 'หน้าสถานะนักเรียนตัวอย่าง', en: 'Sample student status page' },
  dtvAll: { th: 'ทั้งหมด', en: 'All' },
  'st.PaymentPending': { th: 'รอชำระ', en: 'Payment pending' },
  'st.DocumentsInProgress': { th: 'กำลังทำเอกสาร', en: 'Documents in progress' },
  'st.LetterIssued': { th: 'ออกจดหมายแล้ว', en: 'Letter issued' },
  'st.ExtraDocumentsRequested': { th: 'ขอเอกสารเพิ่ม', en: 'Extra documents requested' },
  'st.AppliedAtEmbassy': { th: 'นักเรียนแจ้งว่ายื่นสถานทูตแล้ว', en: 'Student says they applied' },
  'st.Approved': { th: 'นักเรียนแจ้งว่าผ่าน', en: 'Student says approved' },
  'st.Refused': { th: 'นักเรียนแจ้งว่าไม่ผ่าน', en: 'Student says refused' },
  'st.Arrived': { th: 'มาฝึกแล้ว', en: 'Arrived' },
  'st.Submitted': { th: 'ส่งฟอร์มแล้ว', en: 'Submitted' },
  'st.Paid': { th: 'จ่ายแล้ว', en: 'Paid' },
  occupied: { th: 'มีแขก', en: 'Occupied' },
  free: { th: 'ว่าง', en: 'Free' },
  available: { th: 'ว่าง', en: 'Available' },
  bedsLeft: { th: 'เตียงว่าง', en: 'beds left' },
  beds: { th: 'จำนวนเตียง', en: 'Beds' },
  until: { th: 'ถึง', en: 'until' },
  walkIn: { th: 'เพิ่มคนเดินเข้า', en: 'Add walk-in' },
  pastClassHint: { th: 'เพิ่มคนที่มาเรียนวันนั้น ถ้ายังไม่ได้รับเงิน รายการจะอยู่ในค้างจ่าย', en: 'Add someone who trained that day. If they have not paid, the charge stays under Unpaid.' },
  bookStay: { th: 'จองห้องให้นักเรียน', en: 'Book a stay' },
  checkedIn: { th: 'เช็คชื่อแล้ว', en: 'Checked in' },
  sessionsLeft: { th: 'เหลือ', en: 'left' },
  accept: { th: 'รับ', en: 'Accept' },
  decline: { th: 'ไม่รับ', en: 'Decline' },
  week: { th: 'สัปดาห์', en: 'Week' },
  day: { th: 'วัน', en: 'Day' },
  students: { th: 'นักเรียน', en: 'Students' },
  newStudent: { th: 'นักเรียนใหม่', en: 'New student' },
  rooms: { th: 'ห้องพัก', en: 'Rooms' },
  settings: { th: 'ตั้งค่าค่าย', en: 'Gym settings' },
  logout: { th: 'ออกจากระบบ', en: 'Log out' },
  login: { th: 'เข้าสู่ระบบ', en: 'Log in' },
  staffLogin: { th: 'พนักงาน', en: 'Staff' },
  email: { th: 'อีเมล', en: 'Email' },
  password: { th: 'รหัสผ่าน', en: 'Password' },
  owners: { th: 'เจ้าของค่าย', en: 'Owners' },
  addOwner: { th: 'เพิ่มเจ้าของค่าย', en: 'Add owner' },
  ownerHint: { th: 'เจ้าของแต่ละคนเข้าด้วยอีเมลของตัวเอง และเห็นสมุดเล่มเดียวกัน', en: 'Each owner signs in with their own email and sees the same book.' },
  passwordRule: { th: 'รหัสผ่านอย่างน้อย 6 ตัว และมีตัวเลข', en: 'Password needs at least 6 characters and one digit.' },
  changePassword: { th: 'เปลี่ยนรหัสผ่าน', en: 'Change password' },
  currentPassword: { th: 'รหัสผ่านปัจจุบัน', en: 'Current password' },
  newPassword: { th: 'รหัสผ่านใหม่', en: 'New password' },
  notifications: { th: 'แจ้งเตือน', en: 'Alerts' },
  save: { th: 'บันทึก', en: 'Save' },
  saved: { th: 'บันทึกแล้ว', en: 'Saved' },
  discount: { th: 'มีรหัสส่วนตัว', en: 'Private code' },
  code: { th: 'รหัส', en: 'Code' },
  room: { th: 'ห้อง', en: 'Room' },
  checkInDate: { th: 'วันเข้า', en: 'Check in' },
  classDate: { th: 'วันเรียน', en: 'Class date' },
  classBookings: { th: 'การจองคลาส', en: 'Class bookings' },
  laterClasses: { th: 'คลาสที่จองไว้ข้างหน้า', en: 'Later class bookings' },
  unpaidHint: { th: 'แตะรายการเพื่อรับเงิน', en: 'Tap a row to take the payment.' },
  weeklyClass: { th: 'คลาสประจำ', en: 'Weekly class' },
  addClass: { th: 'เพิ่มคลาส', en: 'Add class' },
  noClassDay: { th: 'วันนี้ไม่มีคลาส', en: 'No class on this day' },
  startTime: { th: 'เวลา', en: 'Time' },
  minutes: { th: 'นาที', en: 'Minutes' },
  places: { th: 'ที่นั่ง', en: 'Places' },
  classOff: { th: 'ปิดคลาสนี้', en: 'Turn this class off' },
  classOn: { th: 'เปิดคลาสนี้', en: 'Turn this class on' },
  removeClass: { th: 'ลบคลาส', en: 'Remove class' },
  removeClassDay: { th: 'ยกเลิกเฉพาะวันนี้', en: 'Remove this date' },
  removeWeeklyClass: { th: 'ปิดคลาสประจำ', en: 'Remove weekly class' },
  removeClassAsk: { th: 'ลบคลาสนี้ในวันนี้?', en: 'Remove this class on this date?' },
  removeWeeklyAsk: { th: 'ลบคลาสประจำนี้? วันถัดไปจะไม่มีคลาสนี้', en: 'Remove this weekly class? It will disappear from the coming days.' },
  'err.class_busy': { th: 'มีคนจองคลาสนี้แล้ว ลบการจองก่อน', en: 'Someone is booked into this class. Remove that booking first.' },
  checkOutDate: { th: 'วันออก', en: 'Check out' },
  empty: { th: 'ยังไม่มีรายการ', en: 'Nothing here yet' },
  loading: { th: 'กำลังโหลด', en: 'Loading' },
  tryAgain: { th: 'ลองอีกครั้ง', en: 'Try again' },
  scan: { th: 'สแกนด้วยแอปธนาคาร', en: 'Scan with a banking app' },
  seePass: { th: 'ดูบัตรของฉัน', en: 'See my pass' },
  keepPass: { th: 'เก็บบัตรนี้ไว้ เปิดใหม่ได้ด้วยเบอร์โทร', en: 'Keep this pass. You can open it later with your phone.' },
  openBooking: { th: 'เปิดการจองของฉัน', en: 'Open my booking' },
  openBookingHint: { th: 'ใส่เบอร์โทรที่ใช้ตอนจอง', en: 'Enter the phone number used for the booking.' },
  'err.phone_shared': { th: 'มีนักเรียนใช้เบอร์นี้มากกว่าหนึ่งคน ติดต่อค่าย', en: 'More than one student uses this phone. Ask the gym.' },
  'err.pass_not_found': { th: 'ไม่พบการจองของเบอร์นี้', en: 'No booking found for this phone.' },
  booked: { th: 'จองแล้ว', en: 'Booked' },
  requestSent: { th: 'ส่งให้ครูแล้ว', en: 'Sent to the trainer' },
  buy: { th: 'ซื้อ', en: 'Buy' },
  request: { th: 'ขอเวลา', en: 'Request' },
  includesRoom: { th: 'รวมห้องพัก', en: 'Includes a room' },
  tier: { th: 'ราคาพิเศษ', en: 'Price tier' },
  none: { th: 'ราคาปกติ', en: 'Public price' },
  notes: { th: 'โน้ต', en: 'Notes' },
  search: { th: 'ค้นชื่อหรือเบอร์', en: 'Name or phone' },
  closed: { th: 'วันหยุด', en: 'Closed days' },
  addClosed: { th: 'เพิ่มวันหยุด', en: 'Add a closed day' },
  reason: { th: 'เหตุผล', en: 'Reason' },
  promptPayId: { th: 'พร้อมเพย์', en: 'PromptPay' },
  localPriceHint: { th: 'Local คือราคาที่ไม่โชว์บนหน้าเว็บ ใช้เมื่อตั้งนักเรียนเป็น Local ในหน้าของเขา แขกยังเห็นราคาปกติ', en: 'Local is the hidden price. It applies after you set a student to Local on their page. Guests still see the public price.' },
  contactMissing: { th: 'ยังไม่มีเบอร์โทรหรือพร้อมเพย์ ใส่ไว้เพื่อให้นักเรียนโอนและติดต่อค่ายได้', en: 'Phone or PromptPay is empty. Add them so students can pay and reach the gym.' },
  promptPayHint: { th: 'เบอร์หรือเลขพร้อมเพย์ที่นักเรียนใช้โอน', en: 'The PromptPay number students use to pay.' },
  phoneHint: { th: 'เบอร์ที่โชว์บนหน้าค่าย', en: 'The phone number shown on the gym page.' },
  trainers: { th: 'ครูผู้สอน', en: 'Trainers' },
  trainerHint: { th: 'ครูที่สอนคลาส และบัญชีที่ครูใช้เข้าแอป', en: 'The trainers who teach class, and the login each trainer uses.' },
  trainerLoginHint: { th: 'ใส่อีเมลและรหัสผ่านถ้าครูต้องเข้าแอปเอง', en: 'Add an email and password if this trainer should sign in.' },
  trainerOn: { th: 'ครูคนนี้ยังสอนอยู่', en: 'This trainer is active' },
  addTrainer: { th: 'เพิ่มครู', en: 'Add trainer' },
  hidden: { th: 'ซ่อนอยู่', en: 'Hidden' },
  packageListHint: { th: 'แตะแพ็กเกจเพื่อแก้ราคาและรายละเอียด', en: 'Tap a package to edit the price and details.' },
  bookingHistory: { th: 'ประวัติการจอง', en: 'Booking history' },
  paymentHistory: { th: 'ประวัติการจ่าย', en: 'Payment history' },
  cancelHours: { th: 'ยกเลิกฟรีก่อนกี่ชั่วโมง', en: 'Free cancel, hours before' },
  privatePrice: { th: 'ราคาคลาสส่วนตัว', en: 'Private session price' },
  noShow: { th: 'ไม่มา', en: 'No-show' },
  comingUp: { th: 'นัดถัดไป', en: 'Coming up' },
  included: { th: 'รวมในแพ็กเกจ', en: 'Included' },
  markPaid: { th: 'รับเงิน', en: 'Take payment' },
  publicPrice: { th: 'ราคาหน้าเว็บ', en: 'Public price' },
  nameEn: { th: 'ชื่อภาษาอังกฤษ', en: 'English name' },
  nameTh: { th: 'ชื่อภาษาไทย', en: 'Thai name' },
  durationDays: { th: 'จำนวนวัน', en: 'Days' },
  dayOne: { th: 'วัน', en: 'Day' },
  sessionCount: { th: 'จำนวนครั้ง', en: 'Sessions' },
  showOnPage: { th: 'แสดงบนหน้าเว็บ', en: 'Show on the public page' },
  addPackage: { th: 'เพิ่มแพ็กเกจ', en: 'Add a package' },
  addRoom: { th: 'เพิ่มห้อง', en: 'Add a room' },
  deleteRoom: { th: 'ลบห้อง', en: 'Delete room' },
  deleteRoomAsk: { th: 'ลบห้องนี้?', en: 'Delete this room?' },
  perNight: { th: 'ต่อคืน', en: 'Per night' },
  perWeek: { th: 'ต่อสัปดาห์', en: 'Per week' },
  perMonth: { th: 'ต่อเดือน', en: 'Per month' },
  priceMonth: { th: 'ราคา 1 เดือน', en: 'Price for 1 month' },
  stayTotal: { th: 'ราคารวม', en: 'Total' },
  roomBusy: { th: 'มีคนพักอยู่ ซ่อนห้องนี้หลังเช็คเอาท์', en: 'Someone is staying. Hide this room after they check out.' },
  hiddenPrice: { th: 'ราคาที่ไม่โชว์', en: 'Hidden price' },
  open: { th: 'ว่าง', en: 'Open' },
  'err.class_full': { th: 'คลาสนี้เต็มแล้ว', en: 'This class is full' },
  'err.class_started': { th: 'คลาสนี้เริ่มแล้ว จองเองไม่ได้', en: 'This class has already started' },
  'err.already_booked': { th: 'จองคลาสนี้ไว้แล้ว', en: 'Already booked' },
  'err.room_taken': { th: 'ห้องนี้ไม่ว่างวันนั้น', en: 'That room is taken' },
  'err.room_busy': { th: 'มีคนพักอยู่ ซ่อนห้องหลังเช็คเอาท์', en: 'Someone is staying. Hide the room after checkout.' },
  'err.name_phone': { th: 'ใส่ชื่อและเบอร์โทร', en: 'Name and phone are required' },
  'err.invalid_credentials': { th: 'อีเมลหรือรหัสผ่านไม่ถูก', en: 'Email or password is wrong' },
  'err.invalid_password': { th: 'รหัสผ่านอย่างน้อย 6 ตัว และมีตัวเลข', en: 'Password needs at least 6 characters and one digit' },
  'err.email_taken': { th: 'อีเมลนี้มีในระบบแล้ว', en: 'That email is already registered' },
  'err.name_email': { th: 'ใส่ชื่อและอีเมล', en: 'Name and email are required' },
  'err.gym_closed': { th: 'ค่ายปิดวันนั้น', en: 'The gym is closed that day' },
  'err.slot_unavailable': { th: 'เวลานี้ถูกจองแล้ว', en: 'That time was just taken' },
  'err.package_expired': { th: 'แพ็กเกจหมดอายุแล้ว', en: 'This pass has expired' },
  'err.no_sessions_left': { th: 'ใช้ครบจำนวนครั้งแล้ว', en: 'No sessions left' },
  'err.invalid_code': { th: 'รหัสนี้ใช้ไม่ได้', en: 'That code is not valid' },
  'err.invalid_status': { th: 'เปลี่ยนสถานะแบบนี้ไม่ได้', en: 'That status change is not allowed' },
  'err.server_error': { th: 'มีบางอย่างผิดพลาด', en: 'Something went wrong' },
  'err.invalid_file': { th: 'ใช้รูปภาพที่เล็กลง', en: 'Use a smaller photo' },
  'err.forbidden': { th: 'หน้านี้สำหรับเจ้าของค่าย', en: 'Only the owner can open this' },
  'st.Scheduled': { th: 'มีคลาส', en: 'Scheduled' },
  'st.Requested': { th: 'รอครู', en: 'Requested' },
  'st.Accepted': { th: 'ยืนยันแล้ว', en: 'Accepted' },
  'st.Open': { th: 'ว่าง', en: 'Open' },
  'st.Confirmed': { th: 'จองแล้ว', en: 'Confirmed' },
  'st.Pending': { th: 'รอยืนยัน', en: 'Pending' },
  'st.Completed': { th: 'เช็คชื่อแล้ว', en: 'Checked in' },
  'st.Cancelled': { th: 'ยกเลิก', en: 'Cancelled' },
  'tier.Public': { th: 'ราคาปกติ', en: 'Public' },
  'tier.Local': { th: 'คนท้องถิ่น', en: 'Local' },
};

@Injectable({ providedIn: 'root' })
export class I18n {
  readonly lang = signal<Lang>('th');
  private surface: 'student' | 'staff' = 'staff';

  t(key: string): string {
    const row = dict[key];
    return row ? row[this.lang()] : key;
  }

  bind(surface: 'student' | 'staff'): void {
    this.surface = surface;
    const stored = localStorage.getItem(surface === 'student' ? 'camp-lang-student' : 'camp-lang-staff');
    const next: Lang = stored === 'en' || stored === 'th' ? stored : surface === 'student' ? 'en' : 'th';
    this.lang.set(next);
    document.documentElement.lang = next;
  }

  toggle(): void {
    const next: Lang = this.lang() === 'th' ? 'en' : 'th';
    this.lang.set(next);
    localStorage.setItem(this.surface === 'student' ? 'camp-lang-student' : 'camp-lang-staff', next);
    document.documentElement.lang = next;
  }

  set(lang: string): void {
    const next: Lang = lang === 'en' ? 'en' : 'th';
    this.lang.set(next);
    localStorage.setItem('camp-lang', next);
  }

  baht(value: number): string {
    const amount = new Intl.NumberFormat(this.lang() === 'th' ? 'th-TH' : 'en-GB', {
      maximumFractionDigits: 0,
    }).format(value);
    return `฿${amount}`;
  }

  dmy(iso: string | null | undefined): string {
    if (!iso) return '';
    const [year, month, day] = iso.split('-');
    return `${day}/${month}/${year}`;
  }

  weekday(iso: string): string {
    const date = new Date(`${iso}T12:00:00+07:00`);
    return new Intl.DateTimeFormat(this.lang() === 'th' ? 'th-TH' : 'en-GB', {
      weekday: 'short',
      timeZone: 'Asia/Bangkok',
    }).format(date);
  }

  status(value: string): string {
    const key = `st.${value}`;
    const text = this.t(key);
    return text === key ? value : text;
  }

  tier(name: string): string {
    const key = `tier.${name}`;
    const text = this.t(key);
    return text === key ? name : text;
  }

  named(name?: string | null, nameTh?: string | null): string {
    if (this.lang() === 'th') return nameTh || name || '';
    return name || nameTh || '';
  }

  error(err: unknown): string {
    const code = err instanceof Error ? err.message : 'server_error';
    const key = `err.${code}`;
    const text = this.t(key);
    return text === key ? this.t('err.server_error') : text;
  }
}
