import TrainingView from "@/components/TrainingView";
import TabBar from "@/components/TabBar";
import { getTrainingWeek, HR_ZONES, KEY_RULES } from "@/lib/training";

export const dynamic = "force-dynamic";

export default async function TrainingPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const { week } = await searchParams;
  const valid = week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? week : undefined;
  const data = await getTrainingWeek(valid);
  return (
    <>
      <TrainingView initial={data} zones={HR_ZONES} rules={KEY_RULES} key={data.weekStart} />
      <TabBar />
    </>
  );
}
