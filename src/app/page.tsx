import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "../lib/auth";

const features = [
  {
    title: "อัปโหลดเอกสาร",
    body: "PDF หรือ TXT ระบบแยกข้อความและจัดเก็บให้ค้นได้ทันที",
  },
  {
    title: "ถามตอบจากเนื้อหา",
    body: "คำตอบอ้างอิงจากเอกสารของคุณ แสดงผลแบบ streaming",
  },
  {
    title: "เก็บประวัติและ workspace",
    body: "แยกงานเป็น workspace กลับมาคุยต่อได้ทุกเมื่อ",
  },
];

export default async function Home() {
  const session = await auth();

  if (session?.user) {
    redirect("/chat");
  }

  return (
    <main className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Knowledge Assistant home">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent font-serif text-base text-on-accent">
            K
          </span>
          <span className="hidden font-serif text-lg sm:inline">Knowledge Assistant</span>
        </Link>

        <nav className="flex items-center gap-2 text-sm font-medium">
          <Link className="rounded-lg px-4 py-2 text-ink transition hover:bg-hover" href="/login">
            เข้าสู่ระบบ
          </Link>
          <Link
            className="rounded-lg bg-ink px-4 py-2 text-canvas transition hover:opacity-90"
            href="/register"
          >
            สมัครใช้งาน
          </Link>
        </nav>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center px-4 pb-16 pt-10">
        <span className="mb-5 text-3xl leading-none text-accent" aria-hidden="true">
          &#10045;
        </span>
        <h1 className="max-w-3xl text-center font-serif text-4xl font-normal leading-tight tracking-tight sm:text-[3.25rem]">
          คุยกับเอกสารของคุณ
          <br />
          ได้คำตอบจากเนื้อหาจริง
        </h1>
        <p className="mt-5 max-w-xl text-center text-base leading-7 text-muted">
          อัปโหลดคู่มือ เอกสารอบรม หรือรายงาน แล้วถามได้เหมือนคุยกับคนที่อ่านมาครบทุกหน้า
        </p>

        <form className="mt-10 w-full max-w-[680px]" action="/login">
          <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface px-4 pb-3 pt-4 shadow-[0_1px_2px_rgba(31,30,27,0.05),0_12px_32px_rgba(31,30,27,0.07)]">
            <input
              className="h-10 w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-muted"
              placeholder="เช่น สรุปขั้นตอนสำคัญจากคู่มือนี้ให้หน่อย"
              aria-label="Prompt"
              name="q"
            />
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg border border-line text-lg leading-none text-muted">
                +
              </span>
              <span className="text-xs text-muted">PDF, TXT</span>
              <button
                className="ml-auto grid h-8 w-8 place-items-center rounded-lg bg-accent text-base font-semibold text-on-accent transition hover:bg-accent-hover"
                type="submit"
                aria-label="Start"
              >
                &uarr;
              </button>
            </div>
          </div>
        </form>

        <div className="mt-14 grid w-full max-w-4xl gap-3 sm:grid-cols-3">
          {features.map((feature) => (
            <div key={feature.title} className="rounded-xl border border-line bg-surface p-5">
              <p className="font-serif text-base">{feature.title}</p>
              <p className="mt-1.5 text-sm leading-6 text-muted">{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      <p className="pb-6 text-center text-xs text-muted">
        เข้าสู่ระบบเพื่อบันทึกประวัติ อัปโหลดเอกสาร และคุยต่อจากเดิม
      </p>
    </main>
  );
}
