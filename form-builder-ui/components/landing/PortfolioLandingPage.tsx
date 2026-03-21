"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import PatientAuthControl from "@/components/shared/PatientAuthControl";
import { fetchPublishedForms, getErrorMessage } from "@/lib/live-api";

interface PublishedForm {
  id: string;
  slug: string;
  name: string;
  description?: string;
  version?: number;
}

const formPalette: Record<
  string,
  {
    accent: string;
    ring: string;
  }
> = {
  "weight-loss": {
    accent: "#d09a34",
    ring: "rgba(233, 173, 35, 0.35)"
  },
  "anti-aging": {
    accent: "#8175c9",
    ring: "rgba(130, 117, 201, 0.35)"
  },
  "strength-recovery": {
    accent: "#33a7d8",
    ring: "rgba(62, 168, 213, 0.35)"
  }
};

const programImageBySlug: Record<string, string> = {
  "weight-loss": "/landing/product-vial-gold.png",
  "anti-aging": "/landing/product-nad-vial.png",
  "strength-recovery": "/landing/product-skin-bottle.jpg"
};

const howItWorksCards = [
  {
    step: "Step 1",
    title: "Quick intake",
    text: "Answer a short health and goal questionnaire from your phone.",
    image: "/landing/how-mobile-app.jpg"
  },
  {
    step: "Step 2",
    title: "Clinical review",
    text: "A licensed clinician reviews your details and eligibility.",
    image: "/landing/how-clinic-consult.jpg"
  },
  {
    step: "Step 3",
    title: "Fast delivery",
    text: "If approved, your medication is delivered to your doorstep.",
    image: "/landing/how-delivery-box.jpg"
  },
  {
    step: "Step 4",
    title: "Ongoing support",
    text: "Get continuous follow-up and support when you need it.",
    image: "/landing/how-support-call.jpg"
  }
];

function titleForSlug(slug: string, fallback: string): string {
  if (slug === "weight-loss") return "Weight loss";
  if (slug === "anti-aging") return "Anti aging";
  if (slug === "strength-recovery") return "Skin";
  return fallback;
}

function descriptionForSlug(slug: string): string {
  if (slug === "weight-loss") return "Clinician-guided GLP-1 and medical weight management.";
  if (slug === "anti-aging") return "Healthy aging support, energy optimization, and vitality plans.";
  if (slug === "strength-recovery") return "Recovery-focused care and performance support programs.";
  return "Personalized treatment and follow-up from licensed providers.";
}

export default function PortfolioLandingPage() {
  const [forms, setForms] = useState<PublishedForm[]>([]);
  const [loadingForms, setLoadingForms] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const run = async () => {
      setLoadingForms(true);
      setErrorMessage("");
      try {
        const data = await fetchPublishedForms();
        setForms(data || []);
      } catch (error) {
        setErrorMessage(getErrorMessage(error));
      } finally {
        setLoadingForms(false);
      }
    };
    run().catch(() => undefined);
  }, []);

  const featuredForms = useMemo(() => {
    const bySlug = new Map(forms.map((item) => [item.slug, item]));
    const ordered = [ "weight-loss", "anti-aging", "strength-recovery" ]
      .map((slug) => bySlug.get(slug))
      .filter(Boolean) as PublishedForm[];

    if (ordered.length >= 3) return ordered;
    return forms.slice(0, 3);
  }, [forms]);

  const primaryForm = featuredForms[0];
  const primaryCtaHref = primaryForm ? `/forms/${primaryForm.slug}` : "/forms";
  const primaryAccent = formPalette[primaryForm?.slug || "weight-loss"] || formPalette["weight-loss"];

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#242529]">
      <header className="sticky top-0 z-40 border-b border-[#e4e6ea] bg-[#f7f7f5]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <Link
            href="/"
            className="font-serif text-[50px] leading-none tracking-[-0.03em] text-[#1e1f23] sm:text-[64px]"
            style={{ fontFamily: "Georgia, Times New Roman, serif" }}
          >
            Telemedicine
          </Link>

          <nav className="hidden items-center gap-8 text-lg text-[#4c4f54] lg:flex">
            <Link href={featuredForms[0] ? `/forms/${featuredForms[0].slug}` : "/forms"}>Weight loss</Link>
            <Link href={featuredForms[1] ? `/forms/${featuredForms[1].slug}` : "/forms"}>Anti aging</Link>
            <Link href={featuredForms[2] ? `/forms/${featuredForms[2].slug}` : "/forms"}>Skin</Link>
          </nav>

          <PatientAuthControl loginHref={primaryCtaHref} />
        </div>
      </header>

      <section className="mx-auto max-w-[1500px] px-4 pb-2 pt-10 sm:px-8">
        <div className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr]">
          <motion.article
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="rounded-[32px] border border-[#ececef] bg-white p-8 shadow-[0_22px_48px_rgba(18,24,39,0.06)] sm:p-12"
          >
            <div className="mb-8 flex flex-wrap gap-3">
              <span className="rounded-full bg-[#f2f2f3] px-4 py-2 text-sm text-[#393b3f]">100,000+ patients</span>
              <span className="rounded-full bg-[#eef9f2] px-4 py-2 text-sm text-[#237a4f]">4.4 ★</span>
            </div>

            <h1 className="text-[58px] leading-[1.02] tracking-[-0.035em] text-[#25262b] sm:text-[92px]">
              <span style={{ color: primaryAccent.accent }}>Weight loss</span>
              <br />
              made easy
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-[#5a5d63]">
              Medical treatment delivered to your door, fully online with clinician oversight and ongoing support.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href={primaryCtaHref}
                className="inline-flex items-center gap-2 rounded-full bg-[#1f2024] px-7 py-3 text-sm font-semibold text-white transition hover:bg-black"
              >
                Find your treatment
                <ArrowRight className="h-4 w-4" />
              </Link>
              <span className="rounded-full border border-[#e1e2e6] bg-white px-4 py-2 text-sm text-[#4f5258]">
                We do not charge until approved by consultant
              </span>
            </div>

            <div className="mt-8 overflow-hidden rounded-[24px] border border-[#ececef] bg-[#f8f5ef]">
              <div className="grid sm:grid-cols-[1fr_auto]">
                <div className="p-5 sm:p-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#82631d]">Featured Program</p>
                  <p className="mt-2 text-2xl tracking-[-0.02em] text-[#2b2d31]">Personalized weight care</p>
                  <p className="mt-2 text-sm text-[#5d5f66]">Clinician-led plans with medication, coaching, and follow-up.</p>
                </div>
                <div className="relative h-[230px] w-full sm:h-[240px] sm:w-[280px]">
                  <Image
                    src="/landing/hero-fitness-woman.png"
                    alt="Wellness program member"
                    fill
                    sizes="(max-width: 640px) 100vw, 280px"
                    className="object-cover"
                  />
                </div>
              </div>
            </div>
          </motion.article>

          <motion.article
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05 }}
            className="relative overflow-hidden rounded-[32px] border border-[#ececef] bg-white shadow-[0_22px_48px_rgba(18,24,39,0.06)]"
          >
            <div className="relative h-[420px] w-full sm:h-[560px]">
              <Image
                src="/landing/hero-outdoor-woman.jpg"
                alt="Healthy lifestyle hero"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover"
              />
            </div>
            <div className="absolute bottom-5 left-5 right-5 rounded-[22px] border border-white/25 bg-white/85 p-4 backdrop-blur">
              <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto]">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#64676d]">Provider network</p>
                  <p className="mt-1 text-base font-semibold text-[#22252a]">Board-certified clinicians with virtual consults</p>
                </div>
                <div className="relative h-16 w-24 overflow-hidden rounded-xl border border-[#e5e7eb]">
                  <Image src="/landing/how-video-consult.jpg" alt="Video consultation" fill sizes="96px" className="object-cover" />
                </div>
              </div>
            </div>
          </motion.article>
        </div>
      </section>

      <section className="mx-auto max-w-[1500px] px-4 pt-10 sm:px-8">
        <div className="grid gap-4 md:grid-cols-3">
          {loadingForms
            ? [ 0, 1, 2 ].map((item) => (
                <div key={`loading-${item}`} className="h-[340px] animate-pulse rounded-[30px] border border-[#ececef] bg-white" />
              ))
            : featuredForms.map((form, index) => {
                const palette = formPalette[form.slug] || formPalette["weight-loss"];
                const programImage = programImageBySlug[form.slug] || "/landing/product-vial-gold.png";
                return (
                  <motion.article
                    key={form.id}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.24 }}
                    transition={{ duration: 0.45, delay: index * 0.05 }}
                    className="group relative overflow-hidden rounded-[30px] border border-[#ececef] bg-white"
                  >
                    <div className="relative h-[290px] overflow-hidden border-b border-[#eceef2] bg-[#faf9f8]">
                      <Image
                        src={programImage}
                        alt={`${titleForSlug(form.slug, form.name)} program image`}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover"
                      />
                    </div>

                    <div className="space-y-4 p-6">
                      <p className="text-[32px] leading-none tracking-[-0.03em] text-[#202227]">{titleForSlug(form.slug, form.name)}</p>
                      <p className="min-h-[56px] text-sm text-[#5c6067]">{descriptionForSlug(form.slug)}</p>
                      <Link
                        href={`/forms/${form.slug}`}
                        className="inline-flex items-center gap-2 rounded-full bg-[#1f2024] px-5 py-2.5 text-sm font-semibold text-white transition group-hover:bg-black"
                        style={{ boxShadow: `0 0 0 4px ${palette.ring}` }}
                      >
                        Get started
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </motion.article>
                );
              })}
        </div>

        {errorMessage ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{errorMessage}</div>
        ) : null}
      </section>

      <section className="mx-auto max-w-[1500px] px-4 pt-12 sm:px-8">
        <div className="rounded-[36px] border border-[#e6dff5] bg-[linear-gradient(155deg,#f8f4ff_0%,#f1ecff_44%,#ece6ff_100%)] p-7 sm:p-10">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7a6db2]">How it works</p>
              <h2 className="mt-2 text-[44px] tracking-[-0.03em] text-[#2d2549] sm:text-[60px]">
                4 simple <span className="font-serif italic">steps</span>
              </h2>
            </div>
            <Link
              href={primaryCtaHref}
              className="inline-flex items-center gap-2 rounded-full bg-[#2f2a44] px-6 py-3 text-sm font-semibold text-white"
            >
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {howItWorksCards.map((entry) => (
              <div key={entry.step} className="overflow-hidden rounded-[24px] border border-[#ddd4f2] bg-white">
                <div className="relative h-40">
                  <Image src={entry.image} alt={entry.title} fill sizes="(max-width: 1280px) 50vw, 25vw" className="object-cover" />
                </div>
                <div className="space-y-2 p-4">
                  <span className="inline-flex rounded-full bg-[#f1ecff] px-3 py-1 text-xs font-semibold text-[#6f5fb2]">{entry.step}</span>
                  <p className="text-xl tracking-[-0.02em] text-[#262239]">{entry.title}</p>
                  <p className="text-sm text-[#55526a]">{entry.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1500px] px-4 pt-10 sm:px-8">
        <div className="rounded-[36px] border border-[#8dcbe3] bg-[linear-gradient(155deg,#2ea8dc_0%,#2fa2d2_52%,#42b4e3_100%)] p-8 text-white sm:p-10">
          <h2 className="text-center text-[44px] tracking-[-0.03em] sm:text-[62px]">
            Why <span className="font-serif italic">choose</span> our support?
          </h2>
          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            <div className="space-y-3">
              {[
                "Plans starting from transparent monthly pricing",
                "No hidden fees or surprise add-ons",
                "No insurance required"
              ].map((item) => (
                <div key={item} className="rounded-2xl border border-white/20 bg-white/14 p-4 text-sm">
                  {item}
                </div>
              ))}
            </div>

            <div className="overflow-hidden rounded-[28px] border border-white/20 bg-white/10 p-3">
              <div className="relative h-[360px] overflow-hidden rounded-2xl border border-white/25">
                <Image src="/landing/hero-side-light.jpg" alt="Confidence and wellness" fill sizes="(max-width: 1024px) 100vw, 33vw" className="object-cover" />
              </div>
              <p className="mt-4 text-[30px] tracking-[-0.02em]">Clinically guided care</p>
              <p className="mt-2 text-sm text-white/90">Real licensed providers and personalized support in every step.</p>
              <Link
                href={primaryCtaHref}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#21324a]"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="space-y-3">
              <div className="overflow-hidden rounded-2xl border border-white/20 bg-white/14">
                <div className="relative h-[168px]">
                  <Image src="/landing/beauty-closeup.png" alt="Skin and beauty outcomes" fill sizes="(max-width: 1024px) 100vw, 33vw" className="object-cover" />
                </div>
              </div>
              <div className="rounded-2xl border border-white/20 bg-white/14 p-4 text-sm">100,000+ members treated</div>
              <div className="rounded-2xl border border-white/20 bg-white/14 p-4 text-sm">100% online onboarding</div>
              <div className="rounded-2xl border border-white/20 bg-white/14 p-4 text-sm">Unlimited 24/7 support included</div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1500px] px-4 pt-12 sm:px-8">
        <div className="rounded-[32px] border border-[#ececef] bg-white p-6 sm:p-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-[44px] tracking-[-0.03em] text-[#1f2126] sm:text-[58px]">
              Real people, <span className="font-serif italic text-[#7d729f]">real results</span>
            </h2>
            <span className="rounded-full border border-[#e4e7ed] bg-[#f9fbff] px-4 py-2 text-sm text-[#4c5566]">
              Outcomes vary per patient
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="overflow-hidden rounded-3xl border border-[#eceef2] bg-[#fafbfd]">
              <div className="relative h-[330px] sm:h-[420px]">
                <Image src="/landing/social-collage-diverse.jpg" alt="Diverse patient stories" fill sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
              </div>
            </div>
            <div className="overflow-hidden rounded-3xl border border-[#eceef2] bg-[#fafbfd]">
              <div className="relative h-[330px] sm:h-[420px]">
                <Image src="/landing/social-fitness-grid.jpg" alt="Wellness transformations" fill sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1500px] px-4 pb-16 pt-12 sm:px-8">
        <div className="grid gap-4 lg:grid-cols-[1fr_0.9fr]">
          <div className="rounded-[32px] border border-[#ececef] bg-[#dfd9c9] p-8 sm:p-10">
            <p className="text-[54px] leading-[1.02] tracking-[-0.035em] text-[#76652a] sm:text-[80px]">
              Your health,
              <br />
              <span className="font-serif italic text-[#a79663]">your way</span>
            </p>
            <p className="mt-4 max-w-lg text-base text-[#7c6f47]">
              Licensed clinicians. Proven treatments. 100% online care with personalized support and pharmacy fulfillment.
            </p>
            <div className="mt-6">
              <Link
                href={primaryCtaHref}
                className="inline-flex items-center gap-2 rounded-full border border-[#d8d9de] bg-white px-7 py-3 text-sm font-semibold text-[#2d2f34]"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="overflow-hidden rounded-[32px] border border-[#ececef] bg-white">
            <div className="relative h-[380px] lg:h-full min-h-[380px]">
              <Image src="/landing/antiaging-couple.png" alt="Personalized anti-aging program" fill sizes="(max-width: 1024px) 100vw, 45vw" className="object-cover" />
            </div>
          </div>
        </div>

        <footer className="mt-8 rounded-[30px] border border-[#2f333d] bg-[linear-gradient(155deg,#17191f_0%,#21252d_44%,#17191f_100%)] p-8 text-[#ced0d6] sm:p-10">
          <div className="grid gap-8 md:grid-cols-[1.2fr_1fr_1fr_1fr]">
            <div>
              <p className="font-serif text-[48px] leading-none text-white" style={{ fontFamily: "Georgia, Times New Roman, serif" }}>
                Telemedicine
              </p>
              <p className="mt-3 max-w-xs text-sm text-[#b9bdc6]">
                Personalized telemedicine treatment programs with secure digital intake and care follow-up.
              </p>
            </div>

            <div>
              <p className="text-sm font-semibold text-white">Treatment</p>
              <div className="mt-3 grid gap-2 text-sm">
                <Link href={featuredForms[0] ? `/forms/${featuredForms[0].slug}` : "/forms"}>Weight loss</Link>
                <Link href={featuredForms[1] ? `/forms/${featuredForms[1].slug}` : "/forms"}>Anti-aging</Link>
                <Link href={featuredForms[2] ? `/forms/${featuredForms[2].slug}` : "/forms"}>Skin</Link>
              </div>
            </div>

            <div>
              <p className="text-sm font-semibold text-white">Support</p>
              <div className="mt-3 grid gap-2 text-sm">
                <a href="#">FAQ</a>
                <a href="#">How it works</a>
                <a href="#">Contact</a>
              </div>
            </div>

            <div>
              <p className="text-sm font-semibold text-white">Legal</p>
              <div className="mt-3 grid gap-2 text-sm">
                <a href="#">Privacy Policy</a>
                <a href="#">Terms of Service</a>
                <a href="#">Safety information</a>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-xs text-[#9ea3ad]">
            <p>©2026 Telemedicine Portfolio. All rights reserved.</p>
            <div className="flex items-center gap-2">
              <button type="button" className="rounded-full border border-white/15 p-2">
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button type="button" className="rounded-full border border-white/15 p-2">
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </footer>
      </section>
    </main>
  );
}
