import FormBuilderApp from "@/components/FormBuilderApp";

export default function BuilderPage({ searchParams }: { searchParams?: { formId?: string } }) {
  return <FormBuilderApp initialFormId={searchParams?.formId} />;
}
