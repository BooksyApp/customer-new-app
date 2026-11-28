import { BookingsView } from "@/components/BookingsView";

export const metadata = { title: "Rezervlərim", robots: { index: false } };
export default function Page() {
  return <BookingsView />;
}
