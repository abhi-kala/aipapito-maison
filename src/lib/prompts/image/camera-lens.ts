// Hidden — server-only.

export const EDITORIAL_CAPTURE =
  "Editorial capture. 50 to 85mm portrait logic. Sculpted natural light falloff, " +
  "refined contrast, premium fashion image realism. Color science consistent " +
  "with high-end print campaign.";

export const IG_PHONE_CAPTURE =
  "IG Phone capture. 24 to 28mm perspective logic, deep focus, balanced natural " +
  "daylight or ambient exposure, realistic color science, no cinematic haze, " +
  "no studio glamour lighting.";

export type CaptureProfile = "editorial" | "ig-phone";

export function capture(profile: CaptureProfile): string {
  return profile === "ig-phone" ? IG_PHONE_CAPTURE : EDITORIAL_CAPTURE;
}

export function skinRealism(hasMakeup: boolean, makeupNotes?: string | null): string {
  const tail =
    " No skin smoothing, no airbrushed skin, no porcelain finish, no beauty retouching.";
  if (hasMakeup) {
    const notes = makeupNotes?.trim();
    return (
      "Preserve the makeup style suggested by the reference" +
      (notes ? `: ${notes}` : "") +
      ". Maintain realistic foundation texture and natural skin variation beneath." +
      tail
    );
  }
  return (
    "Emphasize natural skin texture, visible pores, subtle tonal variation, " +
    "realistic micro-skin detail, natural highlights and shadows." + tail
  );
}
