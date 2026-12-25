import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy", description: "What Logged keeps about you, who can see it, and how to delete it." };

// Set in Vercel once the owner has picked a contact address. Must be there before other people can make accounts.
const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
const changed = { en: "25 December 2026", ms: "25 Disember 2026" };

type Item = [question: string, answer: string];
const text: Record<"en" | "ms", { title: string; when: string; other: string; items: Item[]; ask: Item; back: string }> = {
  en: {
    title: "Privacy", when: "Last changed", other: "Baca dalam Bahasa Melayu", back: "Back to Logged",
    items: [
      ["Who runs Logged?", "Ammar Rasyid Bin Remy Azrai, an engineering student in Malaysia trying to make it easier for people to keep track of what they build. Logged is free and isn't a company."],
      ["Who can see my projects?", "Only you, until you invite someone or share it. Teammates you invite can see that one project. If you share a project, anyone with the link can see the shared copy, with your name and course if you added them. Stop sharing and the link stops working. Copies other people already saved can't be taken back."],
      ["What do my teammates see?", "Everything in that project, with your name and the date on what you added. They don't see your email or your other projects. An entry marked Only me stays hidden from them. The owner of the project can share it with a public link, which shows the team's names."],
      ["Can the person who runs Logged read my projects?", "Yes, technically, because they look after the database. They won't, unless you ask for help, something is broken, or the law requires it."],
      ["What does Logged keep?", "Your email, so you can sign in. Your name and course, if you add them. What you put in your projects: notes, photos, videos, plans, parts and links. Only the email is required. Without it there is no account."],
      ["What if I use Google to sign in?", "Google gives Logged your email address, name and profile picture address. They are used only for your account. Logged can't see your Gmail, Drive or Google password."],
      ["What about my photos and videos?", "Your device removes the hidden location and other hidden details before a photo or video is sent. They can still show a place or a face, and a video keeps its sound, so ask people before you add them. If you're in someone's photo or video and want it gone, ask the project's owner."],
      ["What doesn't Logged do?", "No ads, no visitor tracking and no selling of data. Your projects aren't used to train AI by Logged."],
      ["Where is it kept?", "Your projects and photos are stored in Singapore by a company called Supabase, which also sends the sign-in emails. Vercel runs the website. Both keep short technical logs, such as your IP address and the time, and some of that is handled in other countries."],
      ["Does it use cookies?", "Only ones that keep you signed in and remember how you like your projects shown."],
      ["Can I get my data, fix it or delete it?", "Yes. On your account page you can change your name, download everything, and delete your account. It goes from Logged straight away. Backup copies may last up to 30 days."],
      ["What happens to a project I delete?", "It waits 30 days in Recently deleted, where only you can see it, in case you change your mind. A shared link stops working straight away. After 30 days it can't be brought back, and it is removed for good the next time you open Logged. You can also remove it sooner yourself."],
      ["What if I leave a team or delete my account?", "If you leave, what you added stays with the team, with your name on it. If you delete your account, you choose: leave it there without your name, or delete it too. Pages the team already shared keep a copy until the owner updates them."],
      ["What if I'm under 18?", "Ask a parent or guardian before you make an account."],
      ["What if something goes wrong?", "If something happens to your data, you'll get an email saying what happened. If this page changes in a way that matters, you'll be told before it does."],
    ],
    ask: ["Who do I ask?", "Write to"],
  },
  ms: {
    title: "Privasi", when: "Kali terakhir diubah", other: "Read in English", back: "Kembali ke Logged",
    items: [
      ["Siapa yang mengendalikan Logged?", "Ammar Rasyid Bin Remy Azrai, seorang pelajar kejuruteraan di Malaysia yang mahu memudahkan orang ramai menyimpan rekod projek yang mereka bina. Logged percuma dan bukan sebuah syarikat."],
      ["Siapa boleh melihat projek saya?", "Hanya anda, sehingga anda menjemput seseorang atau berkongsi projek itu. Rakan sepasukan yang anda jemput boleh melihat projek itu sahaja. Jika anda berkongsi sesuatu projek, sesiapa yang ada pautannya boleh melihat salinan yang dikongsi, dengan nama dan kursus anda jika anda mengisinya. Apabila anda berhenti berkongsi, pautan itu tidak lagi berfungsi. Salinan yang sudah disimpan oleh orang lain tidak dapat ditarik balik."],
      ["Apa yang rakan sepasukan saya nampak?", "Semua yang ada dalam projek itu, dengan nama anda dan tarikh pada apa yang anda tambah. Mereka tidak nampak e-mel atau projek anda yang lain. Catatan bertanda Only me kekal tersembunyi daripada mereka. Pemilik projek boleh berkongsi projek itu melalui pautan awam yang memaparkan nama ahli pasukan."],
      ["Bolehkah orang yang mengendalikan Logged membaca projek saya?", "Dari segi teknikal, ya, kerana dia menjaga pangkalan data. Dia tidak akan membacanya melainkan anda meminta bantuan, ada kerosakan, atau undang-undang memerlukannya."],
      ["Apa yang Logged simpan?", "E-mel anda, supaya anda boleh log masuk. Nama dan kursus anda, jika anda mengisinya. Apa yang anda masukkan dalam projek: nota, gambar, video, pelan, bahagian dan pautan. Hanya e-mel yang wajib. Tanpanya, akaun tidak dapat dibuat."],
      ["Bagaimana jika saya log masuk dengan Google?", "Google memberikan alamat e-mel, nama dan alamat gambar profil anda kepada Logged. Maklumat ini digunakan untuk akaun anda sahaja. Logged tidak dapat melihat Gmail, Drive atau kata laluan Google anda."],
      ["Bagaimana dengan gambar dan video saya?", "Peranti anda membuang lokasi dan maklumat tersembunyi lain sebelum gambar atau video dihantar. Gambar dan video masih boleh menunjukkan tempat atau wajah, dan video mengekalkan bunyinya, jadi minta izin sebelum menambah gambar atau video orang lain. Jika anda ada dalam gambar atau video seseorang dan mahu ia dibuang, tanya pemilik projek."],
      ["Apa yang Logged tidak buat?", "Tiada iklan, tiada penjejakan pelawat dan tiada penjualan data. Logged tidak menggunakan projek anda untuk melatih AI."],
      ["Di mana data disimpan?", "Projek dan gambar anda disimpan di Singapura oleh syarikat bernama Supabase, yang juga menghantar e-mel log masuk. Vercel menjalankan laman web ini. Kedua-duanya menyimpan log teknikal untuk tempoh yang singkat, seperti alamat IP anda dan masa, dan sebahagiannya dikendalikan di negara lain."],
      ["Adakah Logged menggunakan kuki?", "Hanya kuki yang mengekalkan log masuk anda dan mengingati cara anda suka projek dipaparkan."],
      ["Bolehkah saya mendapatkan, membetulkan atau memadam data saya?", "Boleh. Di halaman akaun, anda boleh menukar nama, memuat turun semuanya dan memadam akaun anda. Data dibuang daripada Logged serta-merta. Salinan sandaran mungkin kekal sehingga 30 hari."],
      ["Apa berlaku kepada projek yang saya padam?", "Projek itu disimpan selama 30 hari dalam Recently deleted, yang hanya anda boleh lihat, sekiranya anda berubah fikiran. Pautan yang dikongsi terus tidak berfungsi. Selepas 30 hari, projek itu tidak boleh dikembalikan lagi dan akan dibuang terus apabila anda membuka Logged semula. Anda juga boleh membuangnya lebih awal."],
      ["Bagaimana jika saya keluar daripada pasukan atau memadam akaun?", "Jika anda keluar, apa yang anda tambah kekal dengan pasukan, dengan nama anda. Jika anda memadam akaun, anda boleh memilih: biarkan ia di situ tanpa nama anda, atau padam juga. Halaman yang sudah dikongsi oleh pasukan menyimpan salinan sehingga pemilik mengemas kininya."],
      ["Bagaimana jika saya di bawah 18 tahun?", "Tanya ibu bapa atau penjaga sebelum anda membuat akaun."],
      ["Bagaimana jika berlaku masalah?", "Jika sesuatu berlaku pada data anda, anda akan menerima e-mel yang menerangkan apa yang berlaku. Jika halaman ini berubah dengan cara yang penting, anda akan diberitahu terlebih dahulu."],
    ],
    ask: ["Siapa yang boleh saya hubungi?", "Tulis kepada"],
  },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const lang = (await searchParams).lang === "ms" ? "ms" : "en";
  const t = text[lang];
  return (
    <main lang={lang} className="mx-auto max-w-2xl px-5 pb-20 pt-8">
      <Link href="/" className="act">{t.back}</Link>
      <h1 className="mt-4 text-[2.5rem]">{t.title}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-x-5 text-soft">{t.when} {changed[lang]}<Link href={lang === "en" ? "/privacy?lang=ms" : "/privacy"} className="act">{t.other}</Link></p>
      {t.items.map(([question, answer]) => <section key={question} className="mt-7"><h2>{question}</h2><p className="mt-1">{answer}</p></section>)}
      {contact && <section className="mt-7"><h2>{t.ask[0]}</h2><p className="mt-1">{t.ask[1]} <a className="link" href={`mailto:${contact}`}>{contact}</a>.</p></section>}
    </main>
  );
}
