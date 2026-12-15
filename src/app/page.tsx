import { loadDigestData } from "@/lib/supabase";
import { DigestClient } from "@/components/DigestClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await loadDigestData();
  return <DigestClient initialData={initialData} />;
}
