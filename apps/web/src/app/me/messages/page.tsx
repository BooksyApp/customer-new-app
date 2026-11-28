import { MessagesView } from "@/components/MessagesView";

export const metadata = { title: "Mesajlar", robots: { index: false } };
export default function Page() {
  return <MessagesView />;
}
