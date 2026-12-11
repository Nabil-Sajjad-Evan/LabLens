// app/reports/[id]/page.tsx
// Report summary for a specific saved report (route: /reports/[id])
import ReportSummaryView from "@/app/reports/_components/ReportSummaryView";

export default async function ReportByIdPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ReportSummaryView reportId={id} />;
}
