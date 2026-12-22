import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { buildOutput } from '../../build/output.ts'

test('gzip keeps originals and respects byte size, file type and independent analysis', async () => {
  const text = '测'.repeat(3413)
  const files = {
    'assets/js/app.js': text + 'a',
    'assets/style.css': Buffer.alloc(10240, 97),
    'sw.js': text,
    'app.js.map': text.repeat(2),
    'logo.png': text.repeat(2)
  }
  const bundle = Object.fromEntries(
    Object.entries(files).map(([fileName, source]) => [
      fileName,
      fileName.endsWith('.js')
        ? { type: 'chunk', fileName, code: source, modules: { app: {} } }
        : { type: 'asset', fileName, source }
    ])
  )
  for (const compress of [true, false]) {
    for (const analyze of [true, false]) {
      const plugin = buildOutput({ compress, analyze })
      const emitted = new Map()
      await plugin.generateBundle.handler.call(
        {
          emitFile({ fileName, source }) {
            emitted.set(fileName, source)
          }
        },
        {},
        bundle
      )
      assert.equal(emitted.size, (compress ? 2 : 0) + Number(analyze))
      if (compress) {
        for (const file of ['assets/js/app.js', 'assets/style.css']) {
          assert.deepEqual(gunzipSync(emitted.get(file + '.gz')), Buffer.from(files[file]))
        }
      }
      if (analyze) {
        const report = JSON.parse(emitted.get('bundle-report.json'))
        assert.equal(report.length, Object.keys(files).length)
        assert.equal(report[0].bytes, 10240)
        assert.equal(report[0].modules, 1)
        assert.ok(report[0].gzip < 10240 && report[0].brotli < 10240)
      }
    }
  }
})
