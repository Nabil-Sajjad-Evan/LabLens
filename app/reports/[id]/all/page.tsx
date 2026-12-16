// app/reports/[id]/all/page.tsx
// All results for a specific saved report (route: /reports/[id]/all)
import AllResultsView from "@/app/reports/_components/AllResultsView";

export default async function ReportByIdAllResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AllResultsView reportId={id} />;
}
