/**
 * Keystone stores an upload as `<original name>-<22 random characters><extension>`.
 * This gives back the name the person uploaded, for links and downloads.
 */
export function originalFileName(stored: string) {
  return stored.replace(/-[A-Za-z0-9_-]{22}(\.[^.]*)?$/, '$1')
}
