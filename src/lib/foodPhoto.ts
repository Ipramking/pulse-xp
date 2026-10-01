const BUCKET = "food-photos";

/**
 * The food-photos bucket is private, so a stored photo can't be shown with its
 * plain URL any more. Meals logged before that stored a full public URL; new
 * ones store just the object path. Accept both and return the object path.
 */
export function foodPhotoPath(urlOrPath: string): string {
  const marker = `/${BUCKET}/`;
  const i = urlOrPath.indexOf(marker);
  return i >= 0 ? urlOrPath.slice(i + marker.length).split("?")[0] : urlOrPath;
}
