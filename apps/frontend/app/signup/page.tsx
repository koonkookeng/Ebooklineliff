// Persona chooser for signup — each persona has its own isolated frontend.
import Link from 'next/link';
import { headers } from 'next/headers';
import styles from '../login/login.module.css';
import { PERSONA_LIST } from '../../lib/personas';

export const metadata = {
  title: 'เลือกประเภทบัญชี — สมัครสมาชิก',
  robots: { index: false, follow: false },
};

export default async function SignupChooserPage() {
  const headerStore = await headers();
  const tenant = headerStore.get('x-tenant-identifier') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(tenant)}`;

  return (
    <main className={styles.page}>
      <div className={styles.authShell}>
        <section className={styles.brandPane} aria-label="ภาพรวมแพลตฟอร์ม">
          <span className={styles.brandGlow} aria-hidden="true" />
          <span className={styles.brandGrid} aria-hidden="true" />
          <p className={styles.brandTitle}>Sovereign Apex</p>
          <p className={styles.brandTagline}>
            เลือกประเภทบัญชีเพื่อเข้าสู่พื้นที่ทำงานที่ออกแบบมาเฉพาะคุณ — แต่ละบทบาทมีหน้าล็อกอินและแดชบอร์ดแยกจากกัน
          </p>
          <p className={styles.brandFoot}>RBAC · PDPA · 6 Context Headers · 5 Mandatory States</p>
        </section>
        <section className={styles.formPane} aria-label="เลือกประเภทบัญชี">
          <div className={styles.card}>
            <header className={styles.cardHead}>
              <h1 className={styles.title}>
                สมัครสมาชิก <span className={styles.titleAccent}>/ Choose Persona</span>
              </h1>
              <p className={styles.subtitle}>เลือกบทบาทที่ตรงกับคุณเพื่อเริ่มต้นใช้งาน</p>
            </header>
            <div className={styles.personaCards}>
              {PERSONA_LIST.map((persona) => (
                <div key={persona.id} className={styles.personaCard}>
                  <h2 className={styles.personaCardTitle}>
                    {persona.name} <span>· {persona.nameTh}</span>
                  </h2>
                  <p className={styles.personaCardDesc}>{persona.tagline}</p>
                  <div className={styles.personaCardActions}>
                    <Link
                      className={`${styles.button} ${styles.primary}`}
                      href={`/signup/${persona.id.toLowerCase()}${tenantQ}`}
                    >
                      สมัครสมาชิก {persona.name}
                    </Link>
                    <Link
                      className={styles.quickLink}
                      href={`/login/${persona.id.toLowerCase()}${tenantQ}`}
                    >
                      เข้าสู่ระบบ {persona.name}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
            <div className={styles.quickRow}>
              <Link className={styles.quickLink} href={`/login${tenantQ}`}>
                กลับหน้าเข้าสู่ระบบ
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
