import { isNative } from "@/services/nativePush";

/** The public address of the web app. */
export const SITE_URL = "https://pulse-xp.vercel.app";

/**
 * Base address to put inside emailed links (confirm email, reset password).
 *
 * Inside the installed Android app the page's own origin is the WebView's private
 * "https://localhost", which means nothing on a phone's browser or mail app - so
 * a link built from it opens a dead page. In the app we use the real website;
 * on the web we keep the current origin so local/preview builds still work.
 */
export const authRedirectBase = (): string => (isNative() ? SITE_URL : window.location.origin);
