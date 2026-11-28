export function contentSecurityPolicy(nonce:string,development=false){
 return [
  "default-src 'self'",
  `script-src 'self' 'nonce-${nonce}' 'wasm-unsafe-eval'${development?" 'unsafe-eval'":''}`,
  // Charts, progress indicators and next-themes use dynamic inline styles.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:","font-src 'self'","worker-src 'self'",
  `connect-src 'self'${development?' ws: wss:':''}`,
  "object-src 'none'","base-uri 'self'","form-action 'self'","frame-ancestors 'none'",
 ].join('; ');
}
