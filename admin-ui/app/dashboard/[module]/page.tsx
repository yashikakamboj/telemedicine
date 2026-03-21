import { notFound } from "next/navigation";
import AdminDashboardApp from "@/components/AdminDashboardApp";
import { MODULE_TO_TAB } from "@/lib/dashboard-routes";

export default function DashboardModulePage({
  params,
  searchParams
}: {
  params: { module: string };
  searchParams?: { formId?: string | string[] };
}) {
  const tab = MODULE_TO_TAB[params.module];
  if (!tab) return notFound();

  const formId = Array.isArray(searchParams?.formId) ? searchParams?.formId[0] : searchParams?.formId;
  return <AdminDashboardApp initialTab={tab} initialFormId={formId} />;
}
