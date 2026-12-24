หน้า 3 / 92: /auth — ยืนยันตัวตน LINE (LINE LIFF & OAuth Handshake)
Design System & Shell Parity

ใช้ธีม Deep Navy Slate, Emerald และ Gold ให้ต่อเนื่องเป็นหนึ่งเดียวกับหน้า Hub (/) และหน้าเข้าสู่ระบบ (/login) พร้อมใช้ URL ชุดเดียวกันทั้ง Standalone Web App และ LINE Mini App

รองรับ 5 Mandatory States (LIFF_INIT → IDLE → LOADING → SUCCESS → ERROR) โดยแสดงสถานะการจับมือ (Handshake) ระหว่าง LINE Platform กับ Sovereign Apex อย่างโปร่งใส

Responsive Breakpoints

Desktop (1440px): Centered Verification Card แสดงสัญลักษณ์เชื่อมโยง LINE Official Account กับโลโก้ Sovereign Apex, วงแหวนความคืบหน้าสีเขียวมรกต (กำลังยืนยันตัวตนผ่าน LINE...), ป้าย PDPA Compliant และปุ่มสำรอง เข้าสู่ระบบด้วยอีเมล / OTP

Tablet (1024px): แสดงการ์ด LINE LIFF Profile Handshake พร้อมชื่อผู้ใช้แบบ Masked, tenantId และรายการตรวจสอบความปลอดภัย (เชื่อมต่อ LINE Account สำเร็จ, ตรวจสอบสิทธิ์ Tenant, เข้ารหัสข้อมูล AES-256, ยินยอม PDPA)

Mobile (390px): ปรับเป็น Native LINE Mini App Adaptive Shell รองรับ Safe-Area Inset พร้อม Tenant Branding Badge, สถานะยืนยันสิทธิ์ และปุ่มดำเนินการต่อ/ยกเลิก