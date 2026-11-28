import { redirect } from "next/navigation";

/** Old phone route: the thread is now /me/messages?c=<id>. */
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  redirect(c ? `/me/messages?c=${encodeURIComponent(c)}` : "/me/messages");
}
