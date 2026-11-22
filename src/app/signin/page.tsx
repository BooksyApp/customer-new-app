import { Suspense } from "react";

import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Daxil ol", robots: { index: false } };
export default function SignIn() {
  return <Suspense><AuthForm /></Suspense>;
}
