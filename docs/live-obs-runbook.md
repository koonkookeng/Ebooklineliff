# OBS / RTMP Runbook — Live Classroom

> คู่มือผู้สอนสำหรับออกไลฟ์เข้า LINE Mini App / Web App
> อ้างอิง: `Phases/phase_162:liveclassroom.md`, `apps/backend/src/modules/live/**`

## 1. เตรียมก่อนไลฟ์

1. เข้า Web App → Creator Studio → Live → เลือกคอร์ส/ห้อง
2. กด **สร้างห้องไลฟ์** ระบบจะออก:
   - **RTMP ingest URL** (server-only, แสดงในหน้า studio)
   - **Stream key** (rotated ทุกครั้งที่สร้าง/หมุน key)
   - **Playback URL** สำหรับผู้เรียน (ผ่าน gatekeeper)
3. คัดลอกค่าไปใส่ OBS (อย่าแชร์ key ในแชต/สกรีนช็อต)

## 2. ตั้งค่า OBS

| ช่อง | ค่า |
|---|---|
| Service | Custom |
| Server | RTMP ingest URL จากหน้า studio |
| Stream Key | Stream key ของห้องนั้น |
| Output | 720p30 หรือ 1080p30, keyframe 2s, CBR |
| Bitrate | 2,500–4,500 kbps ตามความเร็วอัปโหลด |
| Audio | AAC 128 kbps |

> Keyframe 2 วินาทีสำคัญต่อ latency ของ HLS segment

## 3. ทดสอบก่อนเปิดห้องจริง

1. กด **Start Streaming** ใน OBS
2. กลับมาที่ studio → สถานะควรเป็น **LIVE**
3. เปิด playback ด้วยบัญชีที่มีสิทธิ์ (อีกอุปกรณ์) → เห็นภาพ
4. เปิดด้วยบัญชีที่ไม่มีสิทธิ์ → ต้องถูกปฏิเสธด้วย CTA ซื้อ

## 4. ระหว่างไลฟ์

- ถ้าภาพกระตุก: ลด bitrate/resolution ก่อน
- ถ้าผู้เรียนหลุด: player reconnect เอง (backoff) หรือกด "ลองเชื่อมต่อใหม่"
- ห้าม rotate stream key ระหว่างที่มีผู้ชม (ผู้เล่นจะหลุด) ยกเว้นกรณี key รั่ว:
  1. กด **Rotate Key** (ระบบตัด session เก่า)
  2. อัปเดต key ใน OBS แล้วรีสตาร์ทสตรีม
  3. ผู้ชมจะกลับเข้าผ่าน token ใหม่โดยอัตโนมัติ

## 5. จบไลฟ์

1. กด **Stop Streaming** ใน OBS
2. ระบบจะเริ่ม automated live-to-VOD (≤ 5 นาที)
3. ตรวจว่า replay ปรากฏในคลังคอร์สพร้อม playlist ที่ signed เหมือนบทเรียนอื่น

## 6. Incident checklist

- [ ] ไม่มี stream key ในแชต/ticket/log
- [ ] playback token หมดอายุเร็วและผูก user
- [ ] gatekeeper ปฏิเสธ non-owner
- [ ] chat มี rate limit และ moderation
- [ ] VOD สร้างเสร็จและเข้าคลัง
