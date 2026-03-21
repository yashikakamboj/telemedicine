"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import PatientAuthControl from "@/components/shared/PatientAuthControl";
import { fetchPublishedForms, getErrorMessage } from "@/lib/live-api";

interface PublishedForm {
  id: string;
  slug: string;
  name: string;
  description?: string;
  version?: number;
}

export default function FormsIndexPage() {
  const [loading, setLoading] = useState(true);
  const [forms, setForms] = useState<PublishedForm[]>([]);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const run = async () => {
      setLoading(true);
      setErrorMessage("");
      try {
        const data = await fetchPublishedForms();
        setForms(data || []);
      } catch (error) {
        setErrorMessage(getErrorMessage(error));
      } finally {
        setLoading(false);
      }
    };

    run().catch(() => undefined);
  }, []);

  return (
    <main className="live-page p-6">
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="live-kicker">Live Form Routes</p>
            <h1 className="text-2xl sm:text-3xl live-heading">Published Forms</h1>
            <p className="text-sm live-muted mt-1">Each form is available by unique slug URL.</p>
          </div>
          <PatientAuthControl loginHref="/forms" />
        </header>

        {loading ? <p className="live-muted">Loading forms...</p> : null}
        {errorMessage ? <p className="text-red-600">{errorMessage}</p> : null}

        <div className="grid gap-4 sm:grid-cols-2">
          {forms.map((form) => (
            <article
              key={form.id}
              className="live-shell-card p-5"
            >
              <p className="text-xs live-muted mb-1">/{form.slug}</p>
              <h2 className="text-lg live-heading">{form.name}</h2>
              <p className="text-sm live-muted mt-1 min-h-[40px]">{form.description || "No description"}</p>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs live-muted">v{form.version || 1}</span>
                <Link
                  href={`/forms/${form.slug}`}
                  className="live-btn-primary px-4 py-2 rounded-xl text-sm font-semibold"
                >
                  Open Live Form
                </Link>
              </div>
            </article>
          ))}
        </div>

        {!loading && !forms.length ? (
          <div className="rounded-2xl border border-dashed border-[var(--live-border)] bg-white p-6 mt-4 text-sm live-muted">
            No published forms yet. Publish one from the builder dashboard.
          </div>
        ) : null}
      </div>
    </main>
  );
}
