import OrderWorkbenchPage from "@/components/OrderWorkbenchPage";

export default function OrderDetailPage({ params }: { params: { id: string } }) {
  return <OrderWorkbenchPage mode="edit" id={params.id} />;
}
