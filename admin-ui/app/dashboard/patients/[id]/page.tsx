import PatientProfilePage from "@/components/PatientProfilePage";

export default function PatientDetailPage({ params }: { params: { id: string } }) {
  return <PatientProfilePage mode="edit" id={params.id} />;
}
