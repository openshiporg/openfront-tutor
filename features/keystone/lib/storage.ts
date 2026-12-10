import { mkdirSync } from 'node:fs'
import path from 'node:path'

import type { StorageConfig } from '@keystone-6/core/types'

/**
 * Homework and resource files. S3-compatible storage when its bucket is set,
 * otherwise files on the server's disk: UPLOAD_DIR if set, else the attached
 * Railway volume, else `.uploads/files` under the app. A folder inside the app
 * is lost on redeploy, so a hosted site needs a bucket, a volume or UPLOAD_DIR
 * on a disk that stays. Either way a file is read only through
 * `/api/files/<homework|resource>/<id>`, which checks who is asking. Links
 * (linkUrl) always work, with or without file storage.
 */
export function fileStorage(env: NodeJS.ProcessEnv = process.env): StorageConfig {
  if (env.S3_BUCKET_NAME) {
    return {
      kind: 's3',
      type: 'file',
      bucketName: env.S3_BUCKET_NAME,
      region: env.S3_REGION || 'us-east-1',
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      endpoint: env.S3_ENDPOINT || undefined,
      forcePathStyle: true,
      signed: { expiry: 3600 },
    }
  }
  const dir = uploadDir(env)
  // Keystone writes into this folder but does not create it; without it the first upload fails.
  try { mkdirSync(dir, { recursive: true }) } catch (e) { console.error('[tutor] upload folder', e instanceof Error ? e.message : e) }
  return {
    kind: 'local',
    type: 'file',
    storagePath: dir,
    // Not a public path: the guarded route above serves the bytes.
    generateUrl: (file) => `/api/files/stored${file}`,
    serverRoute: null,
  }
}

export function uploadDir(env: NodeJS.ProcessEnv = process.env) {
  if (env.UPLOAD_DIR) return path.resolve(env.UPLOAD_DIR)
  // Railway sets this when a volume is attached to the service; files there outlive a redeploy.
  if (env.RAILWAY_VOLUME_MOUNT_PATH) return path.join(env.RAILWAY_VOLUME_MOUNT_PATH, 'files')
  return path.resolve('.uploads/files')
}
