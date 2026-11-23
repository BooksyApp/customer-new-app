// Spec HTML references #i-NAME / #i-NAME-f. The symbols come from packages/shared/icons/svg through `npm run icons` (same file as public/icons/sprite.svg).
import { SPRITE } from "@/lib/icons.generated";

export function Sprite() {
  return <div aria-hidden="true" style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }} dangerouslySetInnerHTML={{ __html: SPRITE }} />;
}
