import { redirect } from "next/navigation";

export default async function StudentPortalPreview({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/fahrschueler-app/${encodeURIComponent(id)}`);
}
