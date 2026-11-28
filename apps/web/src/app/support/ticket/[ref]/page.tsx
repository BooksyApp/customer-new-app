import { Suspense } from "react";

import { SupportTicketView } from "@/components/SupportTicketView";

export const metadata = { robots: { index: false } };

/** One support ticket's thread. Signed in, the account is the credential; from an email link, the signed `t` token is. */
export default async function SupportTicketPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return (
    <Suspense>
      <SupportTicketView ref_={ref} />
    </Suspense>
  );
}
