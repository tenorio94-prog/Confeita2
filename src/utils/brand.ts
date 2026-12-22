export const BRAND_NAME = 'Confeita';
export const BRAND_DEFAULT_DOMAIN = 'confeita.ai.studio';
export const BRAND_DEFAULT_ORIGIN = `https://${BRAND_DEFAULT_DOMAIN}`;

function extractHost(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('MY_')) return null;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    return parsed.host || null;
  } catch {
    return null;
  }
}

function isLocalOrEphemeralHost(host: string): boolean {
  const lower = host.toLowerCase();
  if (
    lower.startsWith('localhost') ||
    lower.startsWith('127.0.0.1') ||
    lower.startsWith('0.0.0.0')
  ) {
    return true;
  }
  // Long ephemeral preview subdomains (e.g. ais-dev-...us-east1.run.app)
  if (lower.endsWith('.run.app') && lower.length > 36) {
    return true;
  }
  return false;
}

/**
 * Resolves the public display domain for Confeita storefront links.
 * Priority:
 * 1. Explicit env override (`VITE_PUBLIC_APP_URL` / `VITE_APP_DOMAIN`)
 * 2. Current runtime host (when hosted on a real custom domain)
 * 3. Brand fallback (`confeita.ai.studio`)
 */
export function resolveBrandDomain(options?: {
  envUrl?: string;
  runtimeOrigin?: string;
}): string {
  const envUrl =
    options?.envUrl !== undefined
      ? options.envUrl
      : typeof import.meta !== 'undefined' && import.meta.env
        ? (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined) ||
          (import.meta.env.VITE_APP_DOMAIN as string | undefined)
        : undefined;

  const envHost = extractHost(envUrl);
  if (envHost) return envHost;

  const runtimeOrigin =
    options?.runtimeOrigin !== undefined
      ? options.runtimeOrigin
      : typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : undefined;

  const runtimeHost = extractHost(runtimeOrigin);
  if (runtimeHost && !isLocalOrEphemeralHost(runtimeHost)) {
    return runtimeHost;
  }

  return BRAND_DEFAULT_DOMAIN;
}

export function getStorefrontDisplayUrl(
  slug: string,
  options?: { envUrl?: string; runtimeOrigin?: string }
): string {
  const cleanSlug = (slug || 'doceria-da-marina').replace(/^\/+/, '');
  return `${resolveBrandDomain(options)}/p/${cleanSlug}`;
}

export function getPublicAppOrigin(options?: {
  envUrl?: string;
  runtimeOrigin?: string;
}): string {
  const envUrl =
    options?.envUrl !== undefined
      ? options.envUrl
      : typeof import.meta !== 'undefined' && import.meta.env
        ? (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)
        : undefined;

  if (envUrl && !envUrl.trim().startsWith('MY_')) {
    try {
      const normalized = /^https?:\/\//i.test(envUrl.trim())
        ? envUrl.trim()
        : `https://${envUrl.trim()}`;
      return new URL(normalized).origin;
    } catch {
      // Fall through to runtime or brand default
    }
  }

  if (options?.runtimeOrigin) {
    return options.runtimeOrigin.replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }

  return BRAND_DEFAULT_ORIGIN;
}
