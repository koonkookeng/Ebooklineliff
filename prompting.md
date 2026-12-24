จงปรับปรุง skill.md โดยเพิ่มทักษะของซีเนียร์โปรแกรมเมอร์ skill Software engineering and software architecture.และทักษะการทดสอบโปรแกรมทุกกรณี และ ปรับปรุง agent.md โดยเพิ่มทักษะของซีเนียร์โปรแกรมเมอร์ skill 

@phasestandard.md จงอ่านเอกสารแนบมาตรฐานการพัฒนาเฟส
จงเขียนเอกสารมาตรฐานการขยายเฟสต่อไปนี้ phase_xx.md และบันทึกในโฟลเดอร์ @Phases/phase_xx.md  
โดยที่ xx คือชื่อเฟสได้แก่เฟส 150, 151, 152
ไฟท์การขยายเฟสการพัฒนาต่อไปนี้ ที่ได้พัฒนาไปแล้วแต่ยังไม่มีเอกสารการพัฒนาเฟสเหล่านี้ 
โดยจะสร้างไฟท์ขยายเฟสการพัฒนาต่อไปนี้และเขียนรายละเอียดการพัฒนาที่ได้ทำไปแล้วในเอกสารเหล่านี้ 
เสร็จแล้ว ทำการ pushed to github branch: origin/main.


จงเข้าไปอ่านไฟท์การพัฒนา coding in this phase 
@Phases/phase_156:webapplication.md
หากจำเป็นต้องขยายเฟสเพื่อให้การพัฒนาสมบูรณ์ขึ้น จงให้ผู้เชี่ยวชาญสร้างเฟสต่อไป 
โดยเขียน เอกสารพัฒนา ต่อจากเฟส 156 เป็นต้นไป และสร้างไฟท์เฟสการพัฒนาใหม่และบันทึกใน @Phases/phase_xx:phase title.md โดย  xx คือหมายเลขเฟสเริ่มจาก 156 เป็นต้นไป จนครบทุกเฟส
จากนั้น จากนั้นจงให้ผู้เชี่ยวชาญด้านการพัฒนาโปรแกรม โดยทำการพัฒนาไฟท์ใหม่ทั้งหมด หรือ หากมีไฟท์เดิมอยู่แล้วจงมาตรวจสอบและทำการ review and rewrite code ทุกไฟท์ที่ได้ทำการพัฒนาไปเสร็จเรียบร้อยแล้ว ในเฟสต่อไปนี้ หากยังขาดไฟท์ใดจงสร้างเพิ่ม หรือ ไฟท์ใดยังผิดพลาดจงแก้ไข หรือ จงสร้างไฟท์เพิ่มเติมหากทำระบบสมบูรณ์มีประสิทธิภาพขึ้น 

gitpush 

@Phases/phase_130.md 
new phase 
ซีเนอินเวสเตอร์ จงอ่านไฟท์การพัฒนา coding in this phase 
จงอ่านไฟท์พัฒนาเฟส และอ่านข้อกำหนดการพัฒนาใน และจงเข้าไปอ่านข้อกำหนดการพัฒนาในไฟท์ต่อไปนี้ @EbooklineliffV2.md 
จงทำการพัฒนาเฟสต่อไปนี้ โดยเข้าไปอ่านเอกสารการพัฒนาเฟสใน @Phases/phase_*.md โดยจะทำการพัฒนา เฟส 166
โดยจะทำการพัฒนาที่ละเฟสตามลำดับ โดยทำการสร้างไฟท์ใหม่ ตามข้อกำหนดในเฟสพัฒนา เขียนโค้ทให้สำเร็จ
จงทำการตรวจสอบและทำการ review and rewrite code. Refactoring all code ทุกไฟท์ที่ได้ทำการพัฒนาไปเสร็จเรียบร้อยแล้ว ในเฟสต่อไปนี้ หากยังขาดไฟท์ใดจงสร้างเพิ่ม หรือ ไฟท์ใดยังผิดพลาดจงแก้ไข หรือ จงสร้างไฟท์เพิ่มเติมหากทำระบบสมบูรณ์มีประสิทธิภาพขึ้น 

โดยจะใช้โมเดลเอไอต่อไปนี้ provider ai: opencode go   Model: [subq-savant-1.4-free, beam-contributor]  api key: oc_sk_8c5c4529eea4_ef-I3ioTovVrTarKRwS8whfDU4_i2IDr
โดยจะแบ่งเป็น subagent 1 ตัวต่อ 1 เฟส ทำการพัฒนาเมื่อเสร็จแล้ว ก็ส่งเฟสต่อไปให้พัฒนา โดยแบ่งเลนทุกๆขั้นตอนในเฟสการพัฒนาทุกเฟส ต้องทำตามขั้นตอนต่อไปนี้ทุกขั้นตอนจนจบ โดยจะใช้ ai subagent 6 ตัว ในการพัฒน โดยใช้ ai subagent 1 ตัวต่อ 1 lane ต่อ 1 เฟส และจะปรับเปลี่ยน lane ตามโควต้าเอไอ และหาก เอไอหยุดทำงาน ให้ทำการ restart และทำการพัฒนาอย่างอัตโนมัติ
โดยจะให้ subagent ทำงานเบื้องหลังขนานกันไป เมื่อ subagent ใดทำงานเสร็จแล้ว ให้จัดงานพัฒนาเฟสต่อไปให้ทำงานโดยอั9โนมัติ จนกว่าจนจบเฟสสุดท้าย
ให้การพัฒนาทำงานเบื้องหลังโดยอันโนมัติ จนกว่าจะจบเฟสสุดท้าย และแจ้งความคืบหน้าเป็นระยะเมื่อจบเฟสใดๆ
โดยทุกขั้นตอนในเฟสการพัฒนาทุกเฟส ไม่ว่าเฟสใดๆ จะต้องทำตามขั้นตอนต่อไปนี้ทุกขั้นตอนจนจบ
@EbooklineliffV2.md คือเอกสารที่อธิบายถึงการพัฒนาโปรแกรมทั้งหมด ทุกๆส่วน ทุกๆฟังก์ชั่น ทุกๆโมดูล ทุกๆไฟท์ ทุกๆขั้นตอนการพัฒนา ทุกๆขั้นตอนการทดสอบ ทุกๆขั้นตอนการ deploy ทุกๆขั้นตอนการ maintain ทุกๆขั้นตอนการ update ทุกๆขั้นตอนการ bug fix ทุกๆขั้นตอนการ optimize ทุกๆขั้นตอนการ scale ทุกๆขั้นตอนการ security ทุกๆขั้นตอนการ performance ทุกๆขั้นตอนการ reliability ทุกๆขั้นตอนการ availability ทุกๆขั้นตอนการ maintainability ทุกๆขั้นตอนการ testability ทุกๆขั้นตอนการ deployability ทุกๆขั้นตอนการ observability ทุกๆขั้นตอนการ traceability ทุกๆขั้นตอนการ auditability ทุกๆขั้นตอนการ compliance ทุกๆขั้นตอนการ governance ทุกๆขั้นตอนการ risk management ทุกๆขั้นตอนการ quality assurance ทุกๆขั้นตอนการ continuous improvement ทุกๆขั้นตอนการ innovation ทุกๆขั้นตอนการ learning ทุกๆขั้นตอนการ growth ทุกๆขั้นตอนการ success ทุกๆขั้นตอนการ failure ทุกๆขั้นตอนการ recovery ทุกๆขั้นตอนการ resilience ทุกๆขั้นตอนการ adaptability ทุกๆขั้นตอนการ flexibility ทุกๆขั้นตอนการ scalability ทุกๆขั้นตอนการ maintainability ทุกๆขั้นตอนการ testability ทุกๆขั้นตอนการ deployability ทุกๆขั้นตอนการ observability ทุกๆขั้นตอนการ traceability ทุกๆขั้นตอนการ auditability ทุกๆขั้นตอนการ compliance ทุกๆขั้นตอนการ governance ทุกๆขั้นตอนการ risk management ทุกๆขั้นตอนการ quality assurance ทุกๆขั้นตอนการ continuous improvement ทุกๆขั้นตอนการ innovation ทุกๆขั้นตอนการ learning ทุกๆขั้นตอนการ growth ทุกๆขั้นตอนการ success ทุกๆขั้นตอนการ failure ทุกๆขั้นตอนการ recovery ทุกๆขั้นตอนการ resilience ทุกๆขั้นตอนการ adaptability ทุกๆขั้นตอนการ flexibility ทุกๆขั้นตอนการ scalability 
จากนั้น ทำการเขียนโค้ทการพัฒนาตามขั้นตอนในเอกสารพัฒนา ทีละขั้นจนเสร็จสมบูรณ์ครบทุกขั้นตอน 
โดยทำตาม @agent.md, @skill.md, @.rule, @context.md, @index.md จงอ่านไฟท์นี้ @filefolder.md, @schema.md 
โดยจะทำการแก้ไขไฟท์ refactoring file  ภายในโครงสร้าง this folder และทำต่อจากขั้นตอนใน @memory.md โดยจะทำการพัฒนาตามขั้นตอน software engineering 
เมื่อเขียนโค้ทเสร็จ จงทำการ ตรวจสอบโค้ทที่ละบันทัด ทีละฟังก์ชั่น ที่ละโมดูล ทีละไฟท์ จนครบทุกไฟท์ว่าถูกต้อง 
ทำการ review and rewrite code.จงทำการตรวจสอบและทำการ Refactoring all code and all file ที่ได้ทำการพัฒนาไปเสร็จเรียบร้อยแล้ว ในเฟสนี้
ทำการทดสอบทุกกรณีจนผ่าน 100% และทำการ pushed to github branch: origin/main. docker compose and docker build and docker run
ci/cd and deploy to cloudflare.

remain phase 
@Phases/phase_124.md 
ซีเนอินเวสเตอร์ จงอ่านไฟท์การพัฒนาfile and coding in this phase 
และจงเข้าไปอ่านข้อกำหนดการพัฒนาในไฟท์ต่อไปนี้ @EbooklineliffV2.md 
@EbooklineliffV2.md คือเอกสารที่อธิบายถึงการพัฒนาโปรแกรมทั้งหมด ทุกๆส่วน ทุกๆฟังก์ชั่น ทุกๆโมดูล ทุกๆไฟท์ ทุกๆขั้นตอนการพัฒนา ทุกๆขั้นตอนการทดสอบ ทุกๆขั้นตอนการ deploy ทุกๆขั้นตอนการ maintain ทุกๆขั้นตอนการ update ทุกๆขั้นตอนการ bug fix ทุกๆขั้นตอนการ optimize ทุกๆขั้นตอนการ scale ทุกๆขั้นตอนการ security ทุกๆขั้นตอนการ performance ทุกๆขั้นตอนการ reliability ทุกๆขั้นตอนการ availability ทุกๆขั้นตอนการ maintainability ทุกๆขั้นตอนการ testability ทุกๆขั้นตอนการ deployability ทุกๆขั้นตอนการ observability ทุกๆขั้นตอนการ traceability ทุกๆขั้นตอนการ auditability ทุกๆขั้นตอนการ compliance ทุกๆขั้นตอนการ governance ทุกๆขั้นตอนการ risk management ทุกๆขั้นตอนการ quality assurance ทุกๆขั้นตอนการ continuous improvement ทุกๆขั้นตอนการ innovation ทุกๆขั้นตอนการ learning ทุกๆขั้นตอนการ growth ทุกๆขั้นตอนการ success ทุกๆขั้นตอนการ failure ทุกๆขั้นตอนการ recovery ทุกๆขั้นตอนการ resilience ทุกๆขั้นตอนการ adaptability ทุกๆขั้นตอนการ flexibility ทุกๆขั้นตอนการ scalability ทุกๆขั้นตอนการ maintainability ทุกๆขั้นตอนการ testability ทุกๆขั้นตอนการ deployability ทุกๆขั้นตอนการ observability ทุกๆขั้นตอนการ traceability ทุกๆขั้นตอนการ auditability ทุกๆขั้นตอนการ compliance ทุกๆขั้นตอนการ governance ทุกๆขั้นตอนการ risk management ทุกๆขั้นตอนการ quality assurance ทุกๆขั้นตอนการ continuous improvement ทุกๆขั้นตอนการ innovation ทุกๆขั้นตอนการ learning ทุกๆขั้นตอนการ growth ทุกๆขั้นตอนการ success ทุกๆขั้นตอนการ failure ทุกๆขั้นตอนการ recovery ทุกๆขั้นตอนการ resilience ทุกๆขั้นตอนการ adaptability ทุกๆขั้นตอนการ flexibility ทุกๆขั้นตอนการ scalability 
จากนั้น ทำการเขียนโค้ทการพัฒนาตามขั้นตอนในเอกสารพัฒนาที่เหลืออยู่ต่อจากขั้นตอนที่ได้พัฒนาไปแล้ว 
เขียนโค้ทพัฒนาขั้นตอนที่เหลืออยู่ทีละขั้นจนเสร็จสมบูรณ์ทุกขั้นตอน โดยทำตาม @agent.md, @skill.md, @.rules, @.windsurfrules, @index.md 
จงอ่านไฟท์นี้ @filefolder.md, @schema.md โดยจะทำการแก้ไขไฟท์ refactoring file  ภายในโครงสร้าง this folder และทำต่อจากขั้นตอนใน @memory.md 
โดยจะทำการพัฒนาตามขั้นตอน software engineering เมื่อเขียนโค้ทเสร็จ จงทำการ ตรวจสอบโค้ทที่ละบันทัด ทีละฟังก์ชั่น ที่ละโมดูล ทีละไฟท์ จนครบทุกไฟท์ว่าถูกต้อง 
ทำการ review and rewrite code.จงทำการตรวจสอบและทำการ Refactoring all code and all file ที่ได้ทำการพัฒนาไปเสร็จเรียบร้อยแล้ว ในเฟสต่อไปนี้
โดยจะทำการตรวจสอบเปรียบเทียบและปรับปรุงให้ตรงตามข้อกำหนดการพัฒนาโปรแกรมตามเอกสารแนบต่อไปนี้ จงเข้าไปอ่านทำความเข้าใจข้อกำหนดนี้ @EbooklineliffV2.md
ทำการทดสอบทุกกรณีจนผ่าน 100% และทำการ pushed to github branch: origin/main. ci/cd and deploy to cloudflare.

review phase 

ซีเนอินเวสเตอร์ 
จงทำการพัฒนาเฟสต่อไปนี้ ทำการ review phase ทำการ review and rewrite and refactorcode.
โดยเข้าไปอ่านเอกสารการพัฒนาเฟสใน @Phases/phase_*.md โดยจะทำการพัฒนา เฟส 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166 ทำไปทีละเฟส
  
และจงเข้าไปอ่านข้อกำหนดการพัฒนาในไฟท์ต่อไปนี้ @EbooklineliffV2.md 
คือเอกสารที่อธิบายถึงการพัฒนาโปรแกรมทั้งหมด ทุกๆส่วน ทุกๆฟังก์ชั่น ทุกๆโมดูล ทุกๆไฟท์ ทุกๆขั้นตอนการพัฒนา ทุกๆขั้นตอนการทดสอบ ทุกๆขั้นตอนการ deploy ทุกๆขั้นตอนการ maintain ทุกๆขั้นตอนการ update ทุกๆขั้นตอนการ bug fix ทุกๆขั้นตอนการ optimize ทุกๆขั้นตอนการ scale ทุกๆขั้นตอนการ security ทุกๆขั้นตอนการ performance ทุกๆขั้นตอนการ reliability ทุกๆขั้นตอนการ availability ทุกๆขั้นตอนการ maintainability ทุกๆขั้นตอนการ testability ทุกๆขั้นตอนการ deployability ทุกๆขั้นตอนการ observability ทุกๆขั้นตอนการ traceability ทุกๆขั้นตอนการ auditability ทุกๆขั้นตอนการ compliance ทุกๆขั้นตอนการ governance ทุกๆขั้นตอนการ risk management ทุกๆขั้นตอนการ quality assurance ทุกๆขั้นตอนการ continuous improvement ทุกๆขั้นตอนการ innovation ทุกๆขั้นตอนการ learning ทุกๆขั้นตอนการ growth ทุกๆขั้นตอนการ success ทุกๆขั้นตอนการ failure ทุกๆขั้นตอนการ recovery ทุกๆขั้นตอนการ resilience ทุกๆขั้นตอนการ adaptability ทุกๆขั้นตอนการ flexibility ทุกๆขั้นตอนการ scalability ทุกๆขั้นตอนการ maintainability ทุกๆขั้นตอนการ testability ทุกๆขั้นตอนการ deployability ทุกๆขั้นตอนการ observability ทุกๆขั้นตอนการ traceability ทุกๆขั้นตอนการ auditability ทุกๆขั้นตอนการ compliance ทุกๆขั้นตอนการ governance ทุกๆขั้นตอนการ risk management ทุกๆขั้นตอนการ quality assurance ทุกๆขั้นตอนการ continuous improvement ทุกๆขั้นตอนการ innovation ทุกๆขั้นตอนการ learning ทุกๆขั้นตอนการ growth ทุกๆขั้นตอนการ success ทุกๆขั้นตอนการ failure ทุกๆขั้นตอนการ recovery ทุกๆขั้นตอนการ resilience ทุกๆขั้นตอนการ adaptability ทุกๆขั้นตอนการ flexibility ทุกๆขั้นตอนการ scalability 
โดยจะทำการreview and rewrite and refactorcodeทีละเฟส เริ่มต้นจากเฟส phase_000.md จนถึงเฟสสุดท้าย phase_152.md และไฟท์เฟสที่เหลือทั้งหมดในโฟลเดอร์ โดยจะทำการพัฒนาตามลำดับตั้งแต่เฟสแรกจนเฟสสุดท้าย
โดยจะใช้โมเดลเอไอต่อไปนี้ provider ai: opencode go   Model: [subq-savant-1.4-free, beam-contributor]  api key: oc_sk_8c5c4529eea4_ef-I3ioTovVrTarKRwS8whfDU4_i2IDr
โดยจะแบ่งเป็น subagent 1 ตัวต่อ 1 เฟส ทำการพัฒนาเมื่อเสร็จแล้ว ก็ส่งเฟสต่อไปให้พัฒนา โดยแบ่งเลนทุกๆขั้นตอนในเฟสการพัฒนาทุกเฟส ต้องทำตามขั้นตอนต่อไปนี้ทุกขั้นตอนจนจบ โดยจะใช้ ai subagent 5 ตัว ในการพัฒนา โดยใช้ ai subagent 1 ตัวต่อ 1 lane ต่อ 1 เฟส และจะปรับเปลี่ยน lane ตามโควต้าเอไอ และหาก เอไอหยุดทำงาน ให้ทำการ restart และทำการพัฒนาอย่างอัตโนมัติ
โดยจะให้ subagent ทำงานเบื้องหลังขนานกันไป เมื่อ subagent ใดทำงานเสร็จแล้ว ให้จัดงานพัฒนาเฟสต่อไปให้ทำงานโดยอั9โนมัติ จนกว่าจนจบเฟสสุดท้าย
ให้การพัฒนาทำงานเบื้องหลังโดยอันโนมัติ จนกว่าจะจบเฟสสุดท้าย และแจ้งความคืบหน้าเป็นระยะเมื่อจบเฟสใดๆ
โดยทุกขั้นตอนในเฟสการพัฒนาทุกเฟส ไม่ว่าเฟสใดๆ จะต้องทำตามขั้นตอนต่อไปนี้ทุกขั้นตอนจนจบ
ทำการเขียนโค้ทการพัฒนาตามขั้นตอนในเอกสารพัฒนาที่เหลืออยู่ต่อจากขั้นตอนที่ได้พัฒนาไปแล้ว
จงทำการตรวจสอบและทำการ review and rewrite and refactorcode and all file ที่ได้ทำการพัฒนาไปเสร็จเรียบร้อยแล้ว ในเฟสนี้ โดยจะทำการตรวจสอบเปรียบเทียบและปรับปรุงให้ตรงตามข้อกำหนดการพัฒนาโปรแกรมตามเอกสารแนบต่อไปนี้ 
จงเข้าไปอ่านทำความเข้าใจข้อกำหนดนี้ @EbooklineliffV2.md  จงตรวจสอบว่าโค้ทเขียนครบถ้วนสมบูรณ์ครบทุกไฟท์หรือไม่ 
และจงให้ซีเนียร์โปรแกรมเมอร์ตรวจสอบ ต้องมีการเขียนไฟท์ หรือ เขียนฟังก์ชั่น โมดูลหรือ โค้ทในแต่ละบันทัดเพิ่มขึ้นหรือไม่ เพื่อให้โค้ททำงานได้สมบูรณ์และมีประสิทธิภาพ หากจำเป็นต้องเขียนก็สร้างไฟท์ใหม่ สร้างโมดูล สร้างฟังก์ชั่นขึ้นมาใหม่ได้ โดยทำตาม @agent.md, @skill.md, @.rules, @index.md และทำต่อจากขั้นตอนใน @memory.md 
โดยจะทำการพัฒนาตามขั้นตอน software engineering รันซ้ำหลายรอบจนกว่าโค้ทจะทำงานได้สมบูรณ์และมีประสิทธิภาพ
เมื่อเขียนโค้ทเสร็จ จงทำการ ตรวจสอบโค้ทที่ละบันทัด ทีละฟังก์ชั่น ทีละโมดูล ทีละไฟท์ จนครบทุกไฟท์ว่าถูกต้อง ทำการทดสอบทุกกรณีจนผ่าน 100% 
และทำการ pushed to github branch: origin/main.



จงอ่านข้อกำหนดและขั้นตอนการพัฒนาโปรแกรมทั้งหมดในเอกสาร @EbooklineliffV2.md และทำตามขั้นตอนการพัฒนาโปรแกรมทั้งหมดในเอกสาร @EbooklineliffV2.md
จากนั้นจงอ่านโค้ททั้งหมดในโปรเจ็คและทำการตรวจสอบว่าโค้ททั้งหมดถูกต้องหรือไม่ และทำการปรับปรุงให้ถูกต้องและมีประสิทธิภาพ
ตรวจสอบโค้ทที่ละบันทัด ทีละฟังก์ชั่น ทีละโมดูล ทีละไฟท์ จนครบทุกไฟท์ว่าถูกต้อง ทำการทดสอบทุกกรณีจนผ่าน 100% 
ตรวจสอบโปรเจ็คทั้งหมดตรงตามข้อกำหนดการพัฒนาตามเอกสาร @EbooklineliffV2.md หรือไม่
จากนั้นจงทำการสรุปผลการตรวจสอบและทำการปรับปรุงให้ถูกต้องและมีประสิทธิภาพ บันทึกผลการตรวจสอบในไฟท์ finalreport.md




จากโค้ดและ ADR ในโปรเจกต์ (docs/adr/ADR-006-line-liff-auth.md, ADR-007-qr-sync-auth.md) การออกแบบนี้มีเหตุผลตั้งต้น 5 ข้อ:
เหตุผล	คำอธิบาย
1. Identity anchor คือ LINE	ระบบผูกสิทธิ์การใช้งาน (entitlement), คำสั่งซื้อ, DRM, device binding กับ User.lineUserId ตั้งแต่ Phase 005–007 การใช้ LINE เป็น identity หลักจึงconsistent ที่สุด
2. Passwordless / Zero-trust	ไม่มีการเก็บ password, ไม่มี credential stuffing, ไม่มี forgot-password flow ที่เป็นช่องโหว่ — ลดภาระด้าน security และ PDPA
3. QR คือ "device linking" ไม่ใช่แค่ login	ADR-007 ระบุชัดว่าเป็น Desktop Web login without passwords โดยมือถือที่ล็อกอิน LIFF อยู่แล้วเป็นผู้อนุมัติ desktop พร้อมผูก fingerprint + IP + PIN step-up ซึ่งจำเป็นสำหรับ DRM/anti-sharing ของ e-book
4. กลุ่มเป้าหมายไทย + LINE-first	ผู้ใช้ไทยใช้ LINE สูง การเปิด LIFF ใน LINE แล้ว auto-login ได้ทันทีจึง friction ต่ำที่สุด
5. เป็นการสร้างแบบทยอยเฟส	Phase 005 วาง contract รองรับ LINE_LIFF / LINE_WEB / GOOGLE / EMAIL_PASSWORD ไว้แล้ว แต่ implementation จริงทำเฉพาะ LINE LIFF + QR
จุดสำคัญ: การบังคับ LINE Login มีความจำเป็นเฉพาะ LINE MINI App (ตอนเปิดในแอป LINE) แต่ เว็บแอปใน browser ทั่วไปไม่ถูกบังคับ — ดังนั้นการที่เว็บยัง QR-only อยู่ เป็นผลจาก ลำดับการพัฒนา มากกว่าข้อกำหนดของ LINE
2. หลักฐานในโค้ดว่ายังเป็นงานไม่เสร็จ
ระบบมี "โครง" สำหรับ multi-provider อยู่แล้ว แต่ยังไม่ได้ต่อ:
สิ่งที่มีอยู่	สถานะจริง
AuthProviderEnum มี GOOGLE, EMAIL_PASSWORD	✅ มีใน contract
GoogleOAuthAdapter	✅ เขียนไว้ แต่ ไม่ถูก inject/ใช้งานจริง
model Account (provider, providerAccountId)	✅ มีใน Prisma แต่ ไม่มีโค้ดเรียกใช้
User.passwordHash	✅ มีฟิลด์ แต่ ไม่มีโค้ดใดใช้
AuthService.authenticateWebOAuth()	⚠️ เป็น stub — รับเฉพาะ LINE_WEB/LINE_LIFF และเอา code ไปใช้เป็น ID token ตรง ๆ (ยังไม่มี authorization-code exchange จริง)
หน้า /login	⚠️ มีอยู่ แต่ redirect('/auth/qr-login') ทันที
Google/Facebook/Email UI	❌ ไม่มี
ดังนั้นคำตอบตรง ๆ คือ: QR-only ไม่ใช่ทางเลือกที่ดีที่สุดในระยะยาว แต่เป็นทางเลือกที่เร็วและปลอดภัยที่สุดของเฟสแรก — และตอนนี้ถึงจุดที่ควรเพิ่ม login แบบเว็บมาตรฐานแล้ว
3. ข้อเสียของการบังคับ QR อย่างเดียว
- ผู้ใช้ที่ไม่มี LINE / ไม่มีมือถือพร้อมกล้อง เข้าไม่ได้เลย
- Desktop-first, B2B, องค์กร, ผู้ใช้ต่างประเทศ และผู้ใช้ email-only เสียโอกาสทั้งหมด
- Conversion ตกที่หน้าแรก เพราะต้องหยิบมือถือมาสแกนก่อนเห็นสินค้า
- เครื่องคอมพิวเตอร์สาธารณะ/เครื่องแชร์ ใช้ลำบาก
- ถ้าเปลี่ยนมือถือหรือเสียเบอร์ LINE = กู้บัญชีไม่ได้
- ผูก authentication กับ device binding เกินไป ทำให้ผู้ใช้เปลี่ยนเครื่องแล้วเจอขั้นตอนซ้ำ
- ซับซ้อนด้าน ops: SSE + Redis + nonce + PIN + หลาย state ทำให้ทดสอบ/ดูแลยาก
4. ทางเลือกที่ดีที่สุด: Hybrid Identity + QR เป็นตัวเลือกเสริม
หลักการ: แยก Authentication (你是谁) ออกจาก Device Trust (เครื่องนี้เชื่อถือได้ไหม)
User (1) ───< Account (หลาย provider)
   │              ├─ LINE_LIFF / LINE_WEB
   │              ├─ GOOGLE
   │              └─ EMAIL
   └──< Session / Device / Audit
ลำดับความสำคัญของผู้ให้บริการ
ลำดับ	Provider	เหตุผล	หมายเหตุ
1	LINE Login for Web (OAuth 2.1 + PKCE)	กลุ่มเป้าหมายหลักคือคนไทยที่ใช้ LINE; ROI สูงสุด; ใช้ channel เดิมได้	ต้องเพิ่ม Callback URL ใน LINE Console
2	Google OIDC	ครอบคลุม Gmail/Android/ต่างประเทศ; adapter มีอยู่แล้ว	ต้องมี GOOGLE_CLIENT_SECRET
3	Email — Magic Link (แนะนำ) หรือ Email+Password	รองรับ B2B, องค์กร, ผู้ใช้ที่ไม่มี social; magic link ปลอดภัยกว่าและดูแลง่ายกว่า	ถ้าเลือก password ใช้ Argon2id + email verification + reset + rate limit
4	Facebook	ถ้ามีแคมเปญการตลาดที่ต้องการจริง ๆ	ไม่จำเป็นสำหรับ e-book/e-learning
UX ที่ควรเป็น
สภาพแวดล้อม	วิธีล็อกอิน
เปิดในแอป LINE (LIFF)	auto-login เงียบ ผ่าน liff.getIDToken() (ของเดิม)
มือถือ/เดสก์ท็อปใน browser	หน้า login เดียว มีปุ่ม LINE / Google / Email
ต้องการผูกเครื่องใหม่ / งานเสี่ยงสูง	ใช้ QR / PIN / OTP เป็น step-up (ไม่ใช่ทางเดียว)
เครื่องที่เชื่อถือแล้ว	จำ session + device trust
5. แผนพัฒนา (แนะนำ)
เฟส	งาน	ผลลัพธ์	เวลาโดยประมาณ
P1	LINE Web OAuth — /auth/line/start, /auth/line/callback, PKCE, state/nonce, แลก code→token, verify ID token, ออก session	ผู้ใช้ browser ล็อกอินด้วย LINE ได้โดยไม่ต้องสแกน QR	1–2 สัปดาห์
P2	Google OIDC — ต่อ GoogleOAuthAdapter เข้า AuthService, เพิ่ม start/callback, account linking	ผู้ใช้ Google ล็อกอินได้	3–5 วัน
P3	Email Magic Link (แนะนำ) หรือ Email+Password — สมัคร, ยืนยันอีเมล, ล็อกอิน, ลืมรหัสผ่าน	ครอบคลุมผู้ใช้ที่ไม่มี social	1–2 สัปดาห์
P4	Account Linking & Migration — ใช้ Account model, ผูกบัญชีเดิมด้วย verified email, จัดการ conflict, audit	ผู้ใช้เดิมไม่สูญเสียสิทธิ์	~1 สัปดาห์
P5	Security & QA — rate limit, CSRF, session/device management, pentest, e2e	พร้อม production	~1 สัปดาห์
P6	Optional: Facebook, Passkeys/WebAuthn, B2B SSO	ขยายเพิ่มตามตลาด	ตามต้องการ
ถ้ามี ресурจำกัด: ทำ P1 + P2 ก่อน ก็ครอบคลุมผู้ใช้ส่วนใหญ่ได้แล้ว และเก็บ QR ไว้เป็น "Sign in with phone"
6. จุดที่ต้องแก้ในโค้ดนี้โดยตรง
ไฟล์/ส่วน	สิ่งที่ต้องทำ
apps/backend/src/modules/auth/services/auth.service.ts	แยก authenticateWebOAuth เป็นราย provider; ทำ authorization-code exchange จริง (LINE token endpoint, Google token endpoint) ไม่ใช่เอา code เป็น ID token
apps/backend/src/modules/auth/auth.module.ts	inject GoogleOAuthAdapter เข้า service; เพิ่ม LineWebOAuthService, EmailAuthService
apps/backend/src/modules/auth/controllers/auth-webhook.controller.ts	เพิ่ม /auth/line/start, /auth/google/start, /auth/email/* และ callback ที่ set cookie ถูกต้อง
apps/frontend/app/login/page.tsx	เปลี่ยนจาก redirect เป็น provider chooser (LINE / Google / Email) + tab QR
apps/frontend/middleware.ts	เพิ่ม public bypass สำหรับ /login/*, /api/auth/*, OAuth callback
packages/db/prisma/schema.prisma	ใช้ Account ที่มีอยู่; passwordHash ใช้เฉพาะกรณีเลือก password
.env	เพิ่ม GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI, LINE_LOGIN_REDIRECT_URI, AUTH_STATE_SECRET, SMTP_*/email provider
⚠️ ข้อควรระวังสำคัญเรื่อง secret ของ LINE
ใน .env ปัจจุบัน:
- LINE_LOGIN_CHANNEL_ID="2012189703" → ใช้เป็น client_id ของ LINE Login ได้
- LINE_CHANNEL_SECRET="0f69..." → เป็น secret ของ Messaging API (ใช้ตรวจ webhook)
- LINE_MINI_APP_CHANNEL_SECRET_DEVELOPING="00edd..." → เป็น secret ของ LINE MINI App / LINE Login channel
👉 เวลาทำ LINE Web OAuth ต้องใช้ client_secret ของ MINI App channel (00edd... ใน Developing) ไม่ใช่ LINE_CHANNEL_SECRET ของ Messaging API มิฉะนั้น token exchange จะ fail
ข้อควรระวังด้านความปลอดภัย
- อย่า auto-link บัญชีจาก email ที่ยังไม่ verify — เสี่ยง account takeover
- ใช้ PKCE + state + nonce ทุก OAuth flow
- Rate limit endpoint login/register/forgot-password
- เก็บ token ใน HttpOnly __Host- cookie (ของเดิมทำถูกแล้ว)
- บันทึก audit ทุกครั้งที่ link/unlink provider
- ถ้าจะใช้ email จาก LINE ต้องขออนุมัติ scope email (ตอนนี้สถานะ Unapplied)
- Channel เป็น Unverified — ก่อน production ควรยื่น review/verification
7. สรุปคำแนะนำ
ทางเลือกที่ดีที่สุดคือ Hybrid Identity:
1. LINE Web OAuth เป็นพระเอกสำหรับเว็บ (ไม่ใช่ QR)
2. Google OIDC เป็นตัวเสริมอันดับสอง
3. Email Magic Link เป็นทางเลือกสำหรับคนไม่มี social
4. QR Login ของเดิมเก็บไว้ แต่เปลี่ยนบทบาทเป็น “ผูกเครื่อง/ยืนยันตัวตนขั้นสูง” ไม่ใช่ประตูเดียวของเว็บ
5. ภายใน LINE MINI App ยังคงใช้ LIFF auto-login เหมือนเดิม — ไม่ต้องเปลี่ยน
สรุปสั้น ๆ: ตอนนี้ QR-only เป็นข้อจำกัดจากลำดับการพัฒนา ไม่ใช่สถาปัตยกรรมที่ดีที่สุด และโค้ดก็เตรียมที่ไว้สำหรับ multi-provider แล้ว เพียงแต่ยังไม่ได้ต่อให้ครบ — การเพิ่ม LINE Web OAuth + Google + Email จะทำให้เว็บแอปเป็นเว็บมาตรฐานที่คนทั่วไปสมัคร/ล็อกอินได้ โดยไม่ทิ้งข้อดีด้านความปลอดภัยและ DRM ของระบบเดิมครับ


ตรวจสภาพแวดล้อมให้แล้วครับ สรุปสั้น ๆ ก่อน:
- Frontend รันอยู่ที่ http://localhost:3000 (container omni-frontend)
- Backend รันอยู่ที่ http://localhost:3001 (omni-backend)
- Postgres healthy แต่ในฐานข้อมูล ยังไม่มี User เลย (0 คน) จึงยังไม่มีบัญชีแอดมินให้ล็อกอิน
- มี tenant อยู่แล้ว 1 แห่ง: slug default (id 48e702ca-66be-49cf-805f-b790925eaf42)
- .env มี ADMIN_LINE_USER_ID ตั้งค่าไว้แล้ว (เป็น LINE userId จริง)
ดังนั้นต้องทำ 3 ขั้นตอนนี้ครับ
ขั้นที่ 1 — สร้าง SUPER_ADMIN คนแรก (ทำครั้งเดียว)
วิธีเร็วที่สุดคือ insert ผ่าน Postgres โดยใช้ LINE userId ที่มีใน .env:
cd /mnt/d/Ebooklineliff
set -a; source .env; set +a

docker exec -i omni-postgres-16 psql -U ebook -d ebook_liff <<SQL
INSERT INTO "User"
  (id, "lineUserId", "displayName", role, "kycStatus", "tenantId", "affiliateCode", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid()::text, '${ADMIN_LINE_USER_ID}', 'System Admin',
   'SUPER_ADMIN', 'VERIFIED',
   '48e702ca-66be-49cf-805f-b790925eaf42',
   gen_random_uuid()::text, now(), now())
RETURNING id, "lineUserId", role;
SQL
จด id ที่ได้ไว้ (จะใช้ mint token)
ทางเลือกตาม README §7.3 คือสร้าง scripts/bootstrap-admin.ts แล้วรันด้วย npx tsx แต่บนเครื่องนี้ยังไม่ได้ generate Prisma Client จึงต้องรัน cd apps/backend && pnpm db:generate ก่อน — SQL ข้างบนจึงเร็วกว่า
ขั้นที่ 2 — ล็อกอินเข้า admin
วิธีที่ใช้ได้จริงตอนนี้ (development)
ระบบใช้ JWT cookie ชื่อ __Host-next-auth.session-token โดยตรวจด้วย JWT_SECRET จาก .env — mint token เองได้เลย:
cd /mnt/d/Ebooklineliff
set -a; source .env; set +a

ADMIN_USER_ID=$(docker exec omni-postgres-16 psql -U ebook -d ebook_liff -tAc \
  "select id from \"User\" where role='SUPER_ADMIN' limit 1" | tr -d '[:space:]')

TENANT_ID=48e702ca-66be-49cf-805f-b790925eaf42 \
ADMIN_USER_ID="$ADMIN_USER_ID" \
node - <<'NODE'
const { createHmac, randomUUID } = require('node:crypto');
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) throw new Error('JWT_SECRET must be >= 32 chars');

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const header = b64({ alg: 'HS256', typ: 'JWT', kid: 'current' });
const payload = b64({
  sub: process.env.ADMIN_USER_ID,
  lineUserId: process.env.ADMIN_LINE_USER_ID ?? null,
  email: null,
  role: 'SUPER_ADMIN',
  tenantId: process.env.TENANT_ID,
  sessionId: randomUUID(),
  iat: now,
  exp: now + 900,
});
const sig = createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
console.log(`${header}.${payload}.${sig}`);
NODE
จากนั้นเปิด http://localhost:3000 → DevTools (F12) → Console → วาง:
document.cookie = `__Host-next-auth.session-token=<วาง token ที่ได้>; Path=/; Secure; SameSite=Strict`;
แล้วเข้า http://localhost:3000/admin/users ได้เลย
- Token อายุ 15 นาที หมดแล้ว mint ใหม่
- Cookie แบบ __Host- ต้องมี Secure — Chrome ยอมรับบน http://localhost ถ้าไม่ยอมให้ใช้ HTTPS tunnel
- วิธีนี้สำหรับ dev เท่านั้น ห้ามใช้ production
เส้นทางล็อกอินจริงด้วย LINE
ตามที่ออกแบบไว้: เปิด /login → ไป /auth/qr-login (หรือ LIFF /auth) → ล็อกอิน LINE → backend ออก cookie อัตโนมัติ
แต่ตอนนี้ repo ยังทำ flow นี้ไม่ครบ (README §7.4 ระบุไว้): frontend เรียก /auth/qr/... ซึ่งยังไม่มี route proxy ไป backend จึงแนะนำให้ใช้ token ตามขั้นที่ 2 ก่อน
ขั้นที่ 3 — หน้าแอดมินที่ใช้ได้
หน้า	URL	Role
Admin Users	/admin/users	SUPER_ADMIN, FINANCE_ADMIN, SUPPORT_STAFF
KYC Queue	/admin/kyc-queue	ตาม endpoint
Audit Logs	/dashboard/audit-logs	admin
Storage	/dashboard/storage-management	SUPER_ADMIN, FINANCE_ADMIN
Clearinghouse	/financial-clearinghouse	SUPER_ADMIN, FINANCE_ADMIN
Reconciliation	/admin/reconciliation	SUPER_ADMIN, FINANCE_ADMIN
BI Analytics	/admin/analytics	SUPER_ADMIN, FINANCE_ADMIN
Moderation	/moderation	SUPER_ADMIN, FINANCE_ADMIN, CONTENT_MODERATOR
Super Admin Tenants	/super-admin/tenants	SUPER_ADMIN
ต้องการให้ผมสร้าง SUPER_ADMIN ตามขั้นที่ 1 ให้เลยไหมครับ? (ใช้ ADMIN_LINE_USER_ID ที่ตั้งไว้ใน .env) ถ้าใช่ ผมรันให้และส่ง token สำหรับล็อกอินให้ต่อเลย