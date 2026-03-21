import LiveFormApp from "@/components/live/LiveFormApp";

interface FormBySlugPageProps {
  params: {
    slug: string;
  };
}

export default function FormBySlugPage({ params }: FormBySlugPageProps) {
  return <LiveFormApp slug={params.slug} enablePreviewMode={false} />;
}
