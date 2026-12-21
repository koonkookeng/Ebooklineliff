# On-Call Rotation (template)

> SSOT Phase 152. Template นี้พร้อมใช้เมื่อองค์กรกำหนดทีมจริง
> กติกาหลักอยู่ใน `docs/operations-runbook.md` (severity, escalation, playbooks)
> ห้ามใส่เบอร์โทร/อีเมลส่วนตัวหรือ secret ลงใน repo นี้ — ใช้ช่องทางภายในองค์กร

## 1. Purpose

ให้มีผู้รับผิดชอบชัดเจนตลอด 24×7 เมื่อเกิดเหตุการณ์ และมี handoff ที่ไม่ทำข้อมูลหาย
ระหว่างกะ

## 2. Roles

| Role | Responsibility | Escalates to |
|---|---|---|
| Primary on-call | รับ alert แรก, triage, declare severity, mitigate | Secondary |
| Secondary on-call | ช่วย primary, รับช่วงเมื่อ primary ไม่ตอบ 15 นาที | Platform lead |
| Platform lead | ตัดสินใจ infra/DB/edge/rollback | CTO |
| Security owner / DPO | เหตุด้านข้อมูลส่วนบุคคล, key rotation | Legal |
| Finance owner | payout, reconciliation, escrow | CFO |

## 3. Weekly rotation

| Week (Mon–Sun) | Primary | Secondary | Platform lead | Notes |
|---|---|---|---|---|
| {{YYYY-Www}} | {{name}} | {{name}} | {{name}} | |
| {{YYYY-Www}} | {{name}} | {{name}} | {{name}} | |
| {{YYYY-Www}} | {{name}} | {{name}} | {{name}} | |

Rules:
- หนึ่งกะ = 7 วัน เริ่มจันทร์ 09:00 (Asia/Bangkok) และมี handoff ก่อน 10:00
- ห้าม primary และ secondary เป็นคนเดียวกันหรือกะเดียวกันซ้ำติดกันเกิน 2 สัปดาห์
- เปลี่ยนเวรต้องมีทั้งคู่ยืนยันในช่องทางภายในขององค์กร

## 4. Handoff checklist

ก่อนจบกะ ต้องส่งต่อครบทุกข้อ:

- [ ] เปิด incident ที่ยังไม่ปิด + สถานะล่าสุด + owner
- [ ] deploy/release ที่ค้างอยู่ (rollout, rollback ที่อาจต้องทำ)
- [ ] secret/certificate ที่ใกล้หมดอายุ (LINE token, R2 key, JWT rotation window)
- [ ] งานซ่อมชั่วคราว (workaround) ที่ยังไม่ถาวร
- [ ] alert ที่ mute อยู่และเหตุผล
- [ ] กำหนดเวลา drill/backup ที่จะถึงในสัปดาห์ถัดไป
- [ ] ข้อความ handoff สั้น ๆ: สถานะระบบ, ความเสี่ยง, สิ่งที่ต้องจับตา

## 5. Response expectations

| Severity | Ack | Update cadence | Who |
|---|---|---|---|
| SEV1 | 5 นาที | ทุก 15 นาที | Primary → Secondary → Platform lead → CTO |
| SEV2 | 15 นาที | ทุก 30 นาที | Primary → Secondary |
| SEV3 | 1 ชั่วโมง | รายวัน | Primary |
| SEV4 | วันทำการถัดไป | รายสัปดาห์ | Primary |

(รายละเอียดและ playbook อยู่ใน `docs/operations-runbook.md` §2 และ §5)

## 6. Escalation contacts

ช่องทางภายในขององค์กรเท่านั้น (ไม่เก็บใน repo):

| Level | Contact channel | Owner |
|---|---|---|
| L1 | {{internal chat / pager}} | Primary |
| L2 | {{phone bridge}} | Secondary |
| L3 | {{escalation policy}} | Platform lead |
| L4 | {{executive channel}} | CTO / DPO / CFO |

## 7. Access checklist (ก่อนขึ้นเวรครั้งแรก)

- [ ] Cluster read access (`kubectl` context production) และ logs
- [ ] Cloudflare dashboard (read) + DNS record ที่ DR ใช้
- [ ] GitHub repo access (rollback/revert)
- [ ] LINE Developers console (read)
- [ ] Redis/PostgreSQL access ผ่าน bastion หรือ read-only credential
- [ ] เข้า incident channel และเห็น alert dashboard
- [ ] อ่าน runbook ทั้งหมด + เคย join drill อย่างน้อย 1 ครั้ง

## 8. Incident handoff message template

```text
[HANDOFF] <date/time Asia/Bangkok>
Status: <SEV + summary>
Open incidents: <id / owner / next action>
In-flight deploys: <none | detail>
Watch items: <error rate, redis, slip provider, ...>
Muted alerts: <none | why>
```

## 9. Review cadence

- รายสัปดาห์: ดู alert ที่ล้น/เงียบผิดปกติ
- รายเดือน: ทบทวน rotation, access ของคนที่ออก, และ action item จาก postmortem
- รายไตรมาส: drill (restore/audit/R2) ตาม `docs/operations-runbook.md` §10
