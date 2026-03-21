import PackageShowPage from "@/components/PackageShowPage";

export default function PackageDetailPage({ params }: { params: { id: string } }) {
  return <PackageShowPage mode="edit" id={params.id} />;
}
