import { AccountShell } from "@/components/account/AccountShell";
import { NotificationsView } from "@/components/NotificationsView";

export const metadata = { title: "Bildirişlər", robots: { index: false } };
export default function Page() {
  return <AccountShell active="/me/notifications"><NotificationsView /></AccountShell>;
}
