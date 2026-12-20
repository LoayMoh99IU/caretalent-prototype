import { NurseShell } from "@/components/proto/Shell";
import ApplyFlow from "@/components/proto/ApplyFlow";
import { ROLES } from "@/lib/demo";

export function generateStaticParams() {
  return ROLES.map((r) => ({ slug: r.slug }));
}

export default function Apply({ params }: { params: { slug: string } }) {
  return (
    <NurseShell>
      <ApplyFlow slug={params.slug} />
    </NurseShell>
  );
}
