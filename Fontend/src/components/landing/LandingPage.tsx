import {
  ArrowRight,
  BellRing,
  Check,
  Clock,
  Crown,
  Languages,
  LayoutGrid,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  UserCog,
  Users,
  Zap,
} from "lucide-react";
import { ADMIN_APP_URL, CONTACT_EMAIL, CONTACT_WHATSAPP, PRODUCT_NAME } from "@/lib/constants";

const LOGIN_URL = `${ADMIN_APP_URL}/login`;
const CONTACT_URL = "#contact";
const MAIL_URL = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`${PRODUCT_NAME} account for my restaurant`)}`;
const WHATSAPP_URL = CONTACT_WHATSAPP
  ? `https://wa.me/${CONTACT_WHATSAPP}?text=${encodeURIComponent(`Hi, I'd like a ${PRODUCT_NAME} menu for my restaurant.`)}`
  : null;

const FEATURES = [
  { icon: QrCode, title: "One scan, full menu", text: "Print a QR for every table or room. Guests open your menu instantly — no app to install." },
  { icon: Zap, title: "Live stock updates", text: "Mark a dish sold out from your phone and every open menu updates in seconds." },
  { icon: Clock, title: "Automatic timings", text: "Breakfast till 11, tea at 3 PM, kitchen closes at midnight — the menu switches by itself." },
  { icon: Sparkles, title: "Offers & combos", text: "Daily specials, combo deals and promo banners that show on the right day and hour." },
  { icon: Star, title: "Reviews that help", text: "Collect ratings for dishes, waiters and the restaurant, and choose which ones to show." },
  { icon: UserCog, title: "Team logins", text: "Give each staff member a login that only opens what they need — like adding dishes." },
];

const STEPS = [
  { n: "1", title: "Get your account", text: "Contact us and we set up your restaurant. Your first QR menu is ready right away." },
  { n: "2", title: "Add your dishes", text: "Categories, photos, prices, veg tags and serving times — from a laptop or your phone." },
  { n: "3", title: "Print & share the QR", text: "Put it on tables, counters or WhatsApp. Guests browse, add to cart and order." },
];

const FAQ = [
  { q: "Do my guests need to install anything?", a: "No. They scan the QR with the phone camera and the menu opens in the browser." },
  { q: "Can my staff update the menu without seeing everything?", a: "Yes. As the owner you add team logins and tick what each person can manage — for example only Menu Items." },
  { q: "Can dishes turn on and off by time?", a: "Yes. Set serving timings on a dish or a whole category, and opening hours for the restaurant. It switches automatically." },
  { q: "How do I get an account?", a: "Contact us by email or WhatsApp. We create your restaurant account and send you the login." },
  { q: "I already use the menu — will my QR codes keep working?", a: "Yes. Existing QR links keep opening your menu exactly as before." },
];

function PhoneMock() {
  const dishes = [
    { name: "Chicken Mandi", price: "2.800", tag: "Bestseller", color: "from-amber-400 to-orange-500" },
    { name: "Appam & Stew", price: "1.200", tag: "Breakfast", color: "from-emerald-400 to-teal-500" },
    { name: "Grilled Hammour", price: "3.500", tag: "Chef's pick", color: "from-rose-400 to-pink-500" },
    { name: "Karak Chai", price: "0.200", tag: "From 3 PM", color: "from-yellow-300 to-amber-400" },
  ];
  return (
    <div className="relative mx-auto w-[260px] sm:w-[290px]" aria-hidden>
      <div className="absolute -inset-8 bg-gradient-to-tr from-gold-500/30 via-emerald-400/20 to-transparent blur-3xl rounded-full" />
      <div className="relative rounded-[2.5rem] border-[10px] border-stone-900 bg-[#F8F7F3] shadow-2xl overflow-hidden">
        <div className="h-6 bg-stone-900 mx-auto w-28 rounded-b-2xl" />
        <div className="px-4 pt-3 pb-5 space-y-3">
          <div className="rounded-2xl bg-gradient-to-br from-brand-900 to-brand-950 p-4 text-white">
            <p className="text-[10px] uppercase tracking-widest text-gold-300 font-bold">Today&apos;s special</p>
            <p className="font-serif text-lg font-bold leading-tight mt-1">Mandi Night 🔥</p>
            <span className="inline-block mt-2 text-[10px] font-bold bg-gold-400 text-brand-950 px-2.5 py-1 rounded-full">Explore</span>
          </div>
          <div className="flex gap-1.5 text-[10px] font-semibold overflow-hidden">
            {["All", "Breakfast", "Grill", "Drinks"].map((c, i) => (
              <span key={c} className={`px-2.5 py-1 rounded-full ${i === 0 ? "bg-brand-900 text-white" : "bg-white text-stone-500 border border-stone-200"}`}>
                {c}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {dishes.map((d) => (
              <div key={d.name} className="rounded-2xl bg-white border border-stone-200/80 overflow-hidden">
                <div className={`h-16 bg-gradient-to-br ${d.color}`} />
                <div className="p-2">
                  <p className="text-[9px] font-bold text-gold-600 uppercase">{d.tag}</p>
                  <p className="text-[11px] font-serif font-bold text-brand-950 leading-tight truncate">{d.name}</p>
                  <div className="flex items-center justify-between gap-1 mt-1">
                    <span className="text-[9px] font-bold text-stone-800 whitespace-nowrap">OMR {d.price}</span>
                    <span className="text-[9px] font-bold text-white bg-emerald-600 px-1.5 py-0.5 rounded-md whitespace-nowrap">+ Add</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="absolute -left-24 top-[46%] hidden lg:flex items-center gap-2 bg-white text-stone-800 rounded-2xl shadow-xl px-3 py-2 text-xs font-semibold">
        <BellRing className="w-4 h-4 text-rose-500" /> Grill sold out — updated live
      </div>
      <div className="absolute -right-20 -bottom-5 hidden lg:flex items-center gap-2 bg-white text-stone-800 rounded-2xl shadow-xl px-3 py-2 text-xs font-semibold">
        <Clock className="w-4 h-4 text-emerald-600" /> Breakfast ends at 11 AM
      </div>
    </div>
  );
}

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F8F7F3] text-stone-900 font-sans">
      {/* Nav */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-[#021a12]/90 text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 shrink-0">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 text-brand-950 flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </span>
            <span className="font-serif text-lg font-bold">{PRODUCT_NAME}</span>
          </a>
          <nav className="hidden md:flex items-center gap-7 text-sm text-stone-300">
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#team" className="hover:text-white">Team logins</a>
            <a href="#faq" className="hover:text-white">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <a href={LOGIN_URL} className="px-3.5 py-2 rounded-xl text-sm font-semibold text-white hover:bg-white/10">
              Log in
            </a>
            <a href={CONTACT_URL} className="px-4 py-2 rounded-xl text-sm font-bold bg-gold-400 hover:bg-gold-300 text-brand-950">
              Contact us
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section id="top" className="relative overflow-hidden bg-gradient-to-b from-brand-950 via-brand-900 to-brand-950 text-white">
        <div className="absolute inset-0 opacity-[0.07] bg-[radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px]" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-24 grid lg:grid-cols-2 gap-10 sm:gap-14 items-center">
          <div className="space-y-6 text-center lg:text-left">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gold-300 bg-white/5 border border-white/10 px-3 py-1.5 rounded-full">
              <Sparkles className="w-3.5 h-3.5 shrink-0" /> <span>QR menu for restaurants<span className="hidden sm:inline"> & hotels</span></span>
            </span>
            <h1 className="font-serif text-[2.1rem] sm:text-5xl lg:text-6xl font-black leading-[1.05] tracking-tight">
              Your menu, on every table. <span className="text-gold-400">Always up to date.</span>
            </h1>
            <p className="text-base sm:text-lg text-stone-300 max-w-xl mx-auto lg:mx-0">
              Guests scan a QR and see beautiful photos, prices and today&apos;s specials. You change dishes, stock and timings from
              your phone — and your staff get their own logins.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
              <a href={CONTACT_URL} className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-bold bg-gold-400 hover:bg-gold-300 text-brand-950 shadow-lg shadow-gold-500/20">
                Get your QR menu <ArrowRight className="w-4 h-4" />
              </a>
              <a href={LOGIN_URL} className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-semibold border border-white/20 hover:bg-white/10">
                I already have an account
              </a>
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 justify-center lg:justify-start text-sm text-stone-300">
              {["No app for guests", "Works on any phone", "Ready in minutes"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-emerald-400" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <PhoneMock />
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20 scroll-mt-16">
        <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12">
          <p className="text-xs font-bold uppercase tracking-widest text-gold-600">Everything in one place</p>
          <h2 className="font-serif text-[1.7rem] leading-tight sm:text-4xl font-bold text-brand-950 mt-2">Built for busy kitchens and happy guests</h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="group flex sm:block items-start gap-4 bg-white rounded-2xl sm:rounded-3xl border border-stone-200/80 p-4 sm:p-6 shadow-card hover:shadow-cardHover sm:hover:-translate-y-1 transition-all">
              <span className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-xl sm:rounded-2xl bg-brand-900 text-gold-300 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Icon className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-serif text-base sm:text-lg font-bold text-brand-950 sm:mt-4">{title}</h3>
                <p className="text-[13px] sm:text-sm text-stone-600 mt-1 sm:mt-1.5 leading-relaxed">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="bg-white border-y border-stone-200/70 scroll-mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-gold-600">How it works</p>
            <h2 className="font-serif text-[1.7rem] leading-tight sm:text-4xl font-bold text-brand-950 mt-2">Live in three simple steps</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-3 sm:gap-6">
            {STEPS.map((s) => (
              <div key={s.n} className="relative flex md:block items-start gap-4 rounded-2xl md:rounded-3xl bg-[#F8F7F3] border border-stone-200/80 p-4 md:p-6">
                <span className="w-9 h-9 md:w-10 md:h-10 shrink-0 rounded-full bg-gold-400 text-brand-950 font-serif font-black text-lg flex items-center justify-center">{s.n}</span>
                <div>
                  <h3 className="font-serif text-base md:text-lg font-bold text-brand-950 md:mt-4">{s.title}</h3>
                  <p className="text-[13px] md:text-sm text-stone-600 mt-1 md:mt-1.5">{s.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Team logins */}
      <section id="team" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20 scroll-mt-16">
        <div className="grid lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <p className="text-xs font-bold uppercase tracking-widest text-gold-600">Owner & staff accounts</p>
            <h2 className="font-serif text-[1.7rem] leading-tight sm:text-4xl font-bold text-brand-950">Your team, your rules</h2>
            <p className="text-stone-600">
              As the owner you get the main login. Then add logins for your staff with their own email and choose exactly what they can touch —
              a cashier who only updates stock, a manager who runs offers, or a chef who adds new dishes.
            </p>
            <ul className="space-y-2.5 text-sm text-stone-700">
              {[
                "Each person logs in with their own email",
                "Tick the sections they can manage",
                "Disable or remove a login anytime",
              ].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-white rounded-3xl border border-stone-200/80 shadow-card p-5 space-y-3">
            {[
              { icon: Crown, name: "You", role: "Owner · full access", tone: "bg-gold-100 text-gold-700" },
              { icon: UserCog, name: "Rahul", role: "Menu Items · Categories", tone: "bg-emerald-50 text-emerald-700" },
              { icon: Users, name: "Fatima", role: "Offers & Combos · Banners", tone: "bg-sky-50 text-sky-700" },
            ].map(({ icon: Icon, name, role, tone }) => (
              <div key={name} className="flex items-center gap-3 p-3 rounded-2xl border border-stone-100">
                <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${tone}`}>
                  <Icon className="w-5 h-5" />
                </span>
                <div>
                  <p className="font-semibold text-stone-900">{name}</p>
                  <p className="text-xs text-stone-500">{role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Highlights strip */}
      <section className="bg-brand-950 text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-6 text-center">
          {[
            { icon: Smartphone, t: "Mobile-first menu" },
            { icon: LayoutGrid, t: "Categories & photos" },
            { icon: Languages, t: "Your brand & currency" },
            { icon: BellRing, t: "Real-time updates" },
          ].map(({ icon: Icon, t }) => (
            <div key={t} className="space-y-2">
              <Icon className="w-6 h-6 mx-auto text-gold-400" />
              <p className="text-[13px] sm:text-sm font-semibold text-stone-200">{t}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-20 scroll-mt-16">
        <h2 className="font-serif text-[1.7rem] sm:text-3xl font-bold text-brand-950 text-center mb-6 sm:mb-8">Questions</h2>
        <div className="space-y-3">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 open:shadow-card">
              <summary className="cursor-pointer list-none flex items-center justify-between gap-4 text-[15px] sm:text-base font-semibold text-brand-950">
                {q}
                <span className="text-gold-600 transition-transform group-open:rotate-45 text-xl leading-none">+</span>
              </summary>
              <p className="text-sm text-stone-600 mt-3">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Contact (accounts are created by the platform team) */}
      <section id="contact" className="px-4 sm:px-6 pb-12 sm:pb-20 scroll-mt-20">
        <div className="max-w-5xl mx-auto rounded-[2rem] bg-gradient-to-br from-brand-900 to-brand-950 text-white px-6 py-10 sm:p-14 text-center relative overflow-hidden">
          <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-gold-500/20 blur-3xl" />
          <h2 className="relative font-serif text-[1.6rem] leading-tight sm:text-4xl font-bold">Put your menu in your guests&apos; hands today</h2>
          <p className="relative text-stone-300 mt-3">Talk to us and we&apos;ll set up your restaurant account. Then add your dishes and print your QR code.</p>
          <div className="relative mt-7 flex flex-col sm:flex-row gap-3 justify-center">
            <a href={WHATSAPP_URL || MAIL_URL} className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-bold bg-gold-400 hover:bg-gold-300 text-brand-950">
              {WHATSAPP_URL ? "Chat on WhatsApp" : "Email us"} <ArrowRight className="w-4 h-4" />
            </a>
            <a href={LOGIN_URL} className="inline-flex items-center justify-center px-6 py-3.5 rounded-2xl font-semibold border border-white/20 hover:bg-white/10">
              Log in
            </a>
          </div>
          <p className="relative mt-6 text-sm text-stone-300">
            Email{" "}
            <a href={MAIL_URL} className="font-semibold text-gold-300 underline underline-offset-4">
              {CONTACT_EMAIL}
            </a>
            {WHATSAPP_URL && (
              <>
                {" "}· WhatsApp{" "}
                <a href={WHATSAPP_URL} className="font-semibold text-gold-300 underline underline-offset-4">
                  +{CONTACT_WHATSAPP}
                </a>
              </>
            )}
          </p>
        </div>
      </section>

      <footer className="border-t border-stone-200/80 py-8 text-center text-xs text-stone-500">
        © {new Date().getFullYear()} {PRODUCT_NAME} · Digital QR menus for restaurants, cafés and hotels
      </footer>
    </div>
  );
}
