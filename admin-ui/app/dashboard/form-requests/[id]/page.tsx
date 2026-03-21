import FormRequestReviewPage from "@/components/FormRequestReviewPage";

export default function FormRequestReviewRoute({ params }: { params: { id: string } }) {
  return <FormRequestReviewPage id={params.id} />;
}
