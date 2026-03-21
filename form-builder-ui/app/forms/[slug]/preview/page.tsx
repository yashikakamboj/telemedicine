import LiveFormApp from "@/components/live/LiveFormApp";

interface FormPreviewBySlugPageProps {
  params: {
    slug: string;
  };
}

export default function FormPreviewBySlugPage({ params }: FormPreviewBySlugPageProps) {
  return <LiveFormApp slug={params.slug} enablePreviewMode />;
}
