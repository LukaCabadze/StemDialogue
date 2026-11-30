/** Router target for an internal URL that may carry a fragment: `/projects/x#about` → path + `about`. */
export interface InternalLink {
  readonly path: string;
  readonly fragment: string | undefined;
}

export function splitInternalUrl(url: string): InternalLink {
  const hash = url.indexOf('#');
  if (hash === -1) {
    return { path: url, fragment: undefined };
  }
  return { path: url.slice(0, hash) || '/', fragment: url.slice(hash + 1) || undefined };
}
