หน้า 6 / 92: /consent — ความยินยอม PDPA (PDPA Consent & Privacy Governance)
Design System & Shell Parity

คงธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้า Hub (/) และชุด Auth/Entry ก่อนหน้า พร้อมใช้ URL เดียวกันทั้ง Standalone Web App (apps/web-portal) และ LINE Mini App (apps/line-miniapp)

เคารพหลัก Thin Frontend และ Non-Repudiation โดยแสดงตัวอย่าง Consent Receipt (รหัสผู้ใช้แบบ Masked, tenantId, เวลา และ SHA-256 Digest) สำหรับบันทึกเข้า Append-Only Audit Log หลังยืนยัน

Responsive Breakpoints

Desktop (1440px): 2-Column Privacy Governance Layout ฝั่งซ้ายเป็น Toggle Cards แยกหมวด (Essential Session & Security, Analytics & Performance, Marketing & LINE OA Alerts, AI Personalization & Slip Forensics) พร้อม Accordion สรุปนโยบาย ฝั่งขวาเป็น Live Consent Receipt Preview และปุ่ม CTA (ยืนยันและบันทึกความยินยอม, ปฏิเสธหมวดที่ไม่จำเป็น)

Tablet (1024px): Consent Matrix Card แบบกระชับ มีสวิตช์เปิด-ปิด ลิงก์เอกสารนโยบาย และ Sticky Action Bar ด้านล่าง

Mobile (390px): LINE Mini App Safe-Area Adaptive Consent Sheet พร้อม PDPA Shield Badge, Toggle รายหมวด และปุ่มเต็มความกว้าง ยอมรับและดำเนินการต่อ