import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const BUCKET = "food-photos";
const SIGNED_URL_TTL = 60 * 60; // seconds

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

// Signed links are valid for an hour; cache them for slightly less so a list
// re-render doesn't re-request one per row.
const cache = new Map<string, { url: string; expires: number }>();

async function getSignedUrl(path: string): Promise<string | null> {
  const hit = cache.get(path);
  if (hit && hit.expires > Date.now()) return hit.url;

  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_TTL);
  if (error || !data?.signedUrl) return null;

  cache.set(path, { url: data.signedUrl, expires: Date.now() + (SIGNED_URL_TTL - 300) * 1000 });
  return data.signedUrl;
}

export const FoodPhoto = ({ src, alt, className }: { src: string; alt: string; className?: string }) => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getSignedUrl(foodPhotoPath(src)).then((u) => {
      if (!cancelled) setUrl(u);
    });
    return () => {
      cancelled = true;
    };
  }, [src]);

  // Reserve the space while the link is fetched / if it can't be
  if (!url) return <div className={`${className ?? ""} bg-muted`} aria-label={alt} />;
  return <img src={url} className={className} alt={alt} />;
};
