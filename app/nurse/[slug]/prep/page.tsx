import { NurseShell } from "@/components/proto/Shell";
import PrepGuide from "@/components/proto/PrepGuide";
import { ROLES } from "@/lib/demo";

export function generateStaticParams() {
  return ROLES.map((r) => ({ slug: r.slug }));
}

export default function Prep({ params }: { params: { slug: string } }) {
  return (
    <NurseShell>
      <PrepGuide slug={params.slug} />
    </NurseShell>
  );
}
