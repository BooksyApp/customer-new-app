import { redirect } from "next/navigation";

/** The old "Lent" view is gone: one Instagram-style Looks page. */
export default function Page() {
  redirect("/looks");
}
