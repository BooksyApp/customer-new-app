import { permanentRedirect } from "next/navigation";

/** There is no legal index; the terms are the first document (same as the old site). */
export default function LegalIndex() {
  permanentRedirect("/legal/terms");
}
