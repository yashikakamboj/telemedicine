import InvoiceShowPage from "@/components/InvoiceShowPage";

export default function InvoiceDetailPage({ params }: { params: { id: string } }) {
  return <InvoiceShowPage id={params.id} />;
}
