// Hidden — server-only. Builds the canonical body card prompt for gpt-image-2.

import { sanitizeStringFields } from "@/lib/safe-words";

export interface BodyCardVariables {
  ageRange: string;
  ethnicity: string;
  buildDescriptor: string;
  bustDescriptor: string;
  legDescriptor: string;
  hipDescriptor: string;
  silhouette: string;
}

export function composeBodyCardPrompt(raw: BodyCardVariables): string {
  const v = sanitizeStringFields(raw);
  return `Photorealistic dual-frame body reference image of a ${v.ageRange} ${v.ethnicity} woman with a ${v.buildDescriptor} feminine physique and ${v.bustDescriptor} bust proportions.

The image contains two full-body studio reference poses side-by-side in a single frame:

LEFT: full-body frontal standing pose
RIGHT: full-body clean side-profile standing pose

The face and hair are cropped out above the chin so the focus remains entirely on body proportions, silhouette, posture, anatomy consistency, and overall body shape reference.

White seamless luxury studio backdrop with soft premium beauty-studio lighting and realistic smartphone-camera rendering.

Body proportions:
${v.buildDescriptor} physique,
defined waist,
subtle athletic tone,
${v.legDescriptor} legs,
${v.hipDescriptor} hips,
balanced ${v.silhouette} silhouette,
${v.bustDescriptor} bust proportions,
elegant shoulders,
healthy realistic anatomy,
luxury fitness-model proportions.

The body should feel fit, feminine, naturally attractive, and believable rather than exaggerated or artificial.

Outfit:
high-support sculpting athletic crop top,
high-waisted seamless performance leggings,
premium activewear aesthetic,
smooth compression fabric,
minimal branding,
clean silhouette definition,
tasteful fashion-oriented styling.

The athletic crop top naturally supports and defines upper-body shape while preserving realistic anatomy and tasteful presentation.

Skin:
realistic skin texture,
subtle natural skin sheen,
minimal retouching,
soft highlight rolloff,
true-to-life tonal variation,
realistic body contours,
natural lighting transitions.

Lighting:
soft luxury beauty-studio lighting,
daylight-balanced illumination,
clean studio shadows,
subtle glossy highlights on skin,
premium fitness-fashion photography aesthetic.

Camera:
captured with realistic iPhone portrait-mode characteristics,
natural HDR rendering,
slight smartphone sharpness,
accurate white balance,
neutral contrast,
true-to-life color science,
minimal background blur.

Pose:
neutral standing posture,
arms relaxed naturally,
weight evenly distributed,
reference-style positioning designed for silhouette and body-shape consistency.

Ultra-photorealistic,
premium fitness-fashion reference photography,
minimal post-processing,
high-end activewear campaign realism,
luxury model aesthetic,
reference-quality body consistency imagery.`;
}
