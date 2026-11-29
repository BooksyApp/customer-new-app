import { FRAMES } from "@/lib/spec/frames";
import { skeletonize } from "@/lib/spec/skeleton";
import { w04Veil } from "@/lib/spec/w04sk";

/** The frame the server did not send (viewport crossed 900px): GET /spec-frame?id=W01&v=m|d -> the frame's inner HTML. */
export function GET(req: Request) {
  const u = new URL(req.url); const id = u.searchParams.get("id") ?? ""; const m = u.searchParams.get("v") === "m";
  const f = FRAMES[id];
  if (!f) return new Response("not found", { status: 404 });
  const src = f[m ? 1 : 0];
  return new Response(skeletonize(src) + (id === "W04" ? w04Veil(m) : ""), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
}
