// Hidden — server-only. Builds the canonical face card prompt for gpt-image-2.
// Variables are filled from the casting director's structured tool call.
// See skills/aipapito-platform/SKILL_MODEL_CARD_GENERATION.md.

import { sanitizeStringFields } from "@/lib/safe-words";

export interface FaceCardVariables {
  age: string;
  ethnicity: string;
  hairDescriptor: string;
  bodyDescriptor: string;
  cheekboneStyle: string;
  noseDescriptor: string;
  eyeShape: string;
  lipFinish: string;
  skinTone: string;
  eyeshadow: string;
  lipColor: string;
  hairLength: string;
  hairTones: string;
}

export function composeFaceCardPrompt(raw: FaceCardVariables): string {
  // Strip filter-tripping words (rose nude, glossy nude, etc) before composing.
  const v = sanitizeStringFields(raw);
  return `Photorealistic triple-frame photogrid of an exceptionally beautiful ${v.age}-year-old ${v.ethnicity} woman with ${v.hairDescriptor} and naturally elegant ${v.bodyDescriptor} proportions.

Three iPhone-style portraits arranged side-by-side:
- straight-on frontal headshot
- clean 90-degree side profile
- soft three-quarter beauty angle

White seamless studio backdrop with soft luxury beauty lighting and realistic smartphone-camera rendering.

She has striking but natural supermodel-level facial harmony:
symmetrical facial structure,
${v.cheekboneStyle} cheekbones,
${v.noseDescriptor} nose,
${v.eyeShape} eyes,
long wispy eyelashes,
soft feathered brows,
naturally full plush lips with ${v.lipFinish},
subtle jawline definition,
smooth feminine neck and collarbones.

Her skin is ${v.skinTone} with realistic pores, subtle peach-fuzz texture, natural skin sheen, soft highlight rolloff, healthy glow, and minimal retouching. Skin should feel expensive, hydrated, youthful, and ultra realistic rather than plastic or over-airbrushed.

Makeup is soft luxury beauty editorial styling:
${v.eyeshadow},
soft brown eyeliner,
warm blush tones,
subtle contouring,
${v.lipColor},
lightly highlighted cheekbones,
clean under-eyes,
minimal but expensive-looking makeup aesthetic.

Hair is ${v.hairLength}, softly voluminous, and naturally luxurious with realistic strand detail, subtle flyaways, ${v.hairTones}, healthy shine, and soft movement around the shoulders.

She wears a fitted neutral-toned tank top with thin straps and clean minimal styling to preserve facial reference clarity while subtly emphasizing elegant shoulders and feminine silhouette.

Expression is calm, confident, emotionally detached, effortlessly beautiful, and slightly seductive without overt posing. She looks like a luxury fashion model captured naturally rather than heavily styled.

Lighting:
soft beauty-dish lighting,
gentle daylight-balanced illumination,
natural catchlights in the eyes,
soft shadows,
flattering facial falloff,
premium luxury beauty photography aesthetic.

Captured with realistic iPhone portrait-mode characteristics:
natural HDR rendering,
gentle computational depth blur,
slight smartphone sharpness,
accurate white balance,
realistic skin rendering,
neutral contrast,
close shoulder-up crop,
crisp eye focus.

Ultra-photorealistic,
luxury beauty campaign realism,
high-end skincare advertisement aesthetic,
modern supermodel beauty,
natural femininity,
minimal post-processing,
true-to-life color rendering,
premium Instagram beauty aesthetic,
reference-quality consistency for future fashion and cinematic shoots.`;
}
