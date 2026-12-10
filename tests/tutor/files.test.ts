/** Homework and resource files: where they are kept and the name a download gets. No database. */
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { fileStorage, uploadDir } from '../../features/keystone/lib/storage'
import { originalFileName } from '../../features/shared/file-name'

describe('files', () => {
  test('F1. the upload folder: UPLOAD_DIR, then the Railway volume, then the app folder; it is made on first use', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'tutor-files-'))
    try {
      const env = (o: Record<string, string>) => ({ NODE_ENV: 'test', ...o }) as NodeJS.ProcessEnv
      assert.equal(uploadDir(env({ UPLOAD_DIR: path.join(root, 'a'), RAILWAY_VOLUME_MOUNT_PATH: path.join(root, 'vol') })), path.join(root, 'a'))
      assert.equal(uploadDir(env({ RAILWAY_VOLUME_MOUNT_PATH: path.join(root, 'vol') })), path.join(root, 'vol', 'files'))
      assert.equal(uploadDir(env({})), path.resolve('.uploads/files'))
      const dir = path.join(root, 'new', 'deep')
      const local = fileStorage(env({ UPLOAD_DIR: dir }))
      assert.equal(local.kind, 'local')
      assert.ok(existsSync(dir), 'the folder exists before the first upload')
      assert.equal(fileStorage(env({ S3_BUCKET_NAME: 'bucket', UPLOAD_DIR: dir })).kind, 's3', 'a bucket wins over the disk')
    } finally { rmSync(root, { recursive: true, force: true }) }
  })

  test('F2. a download gets the name the tutor uploaded, not the stored one', () => {
    assert.equal(originalFileName('worksheet-ZhgqeyLbj-Wp8HFPTBycAw.pdf'), 'worksheet.pdf')
    assert.equal(originalFileName('my-unit-3 test-CFgXHXa2Xj2rLMZunuKLbw.docx'), 'my-unit-3 test.docx')
    assert.equal(originalFileName('notes-CFgXHXa2Xj2rLMZunuKLbw'), 'notes')
    assert.equal(originalFileName('plain.pdf'), 'plain.pdf')
  })
})
