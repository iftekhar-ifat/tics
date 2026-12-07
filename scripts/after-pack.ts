import { existsSync, readdirSync, rmSync, chmodSync } from 'fs'
import { join } from 'path'
import type { AfterPackContext } from 'electron-builder'

export default async function afterPack(context: AfterPackContext): Promise<void> {
  // --- Locale pruning ---
  const localeDir = join(context.appOutDir, 'locales')
  if (existsSync(localeDir)) {
    const keepLocales = ['en-US.pak', 'en-GB.pak']
    for (const file of readdirSync(localeDir)) {
      if (file.endsWith('.pak') && !keepLocales.includes(file)) {
        rmSync(join(localeDir, file))
        console.log(`Removed locale: ${file}`)
      }
    }
  }

  // --- Verify the PyInstaller binary shipped via extraResources ---
  // electron-builder copies backend/dist -> <resources>/backend (see extraResources).
  // On macOS the resources folder lives inside the .app bundle, not next to it.
  const platform = context.electronPlatformName
  const binaryName = platform === 'win32' ? 'ipc_bridge.exe' : 'ipc_bridge'
  const resourcesDir =
    platform === 'darwin' || platform === 'mas'
      ? join(
          context.appOutDir,
          `${context.packager.appInfo.productFilename}.app`,
          'Contents',
          'Resources'
        )
      : join(context.appOutDir, 'resources')
  const binaryPath = join(resourcesDir, 'backend', binaryName)

  console.log(`[after-pack] Platform: ${platform}`)
  console.log(`[after-pack] Expecting backend binary at: ${binaryPath}`)

  if (!existsSync(binaryPath)) {
    throw new Error(
      `[after-pack] Backend binary not found at ${binaryPath}. Run "pnpm run build:backend" on this platform first.`
    )
  }

  // Ensure executable bit is set on macOS/Linux
  if (platform !== 'win32') {
    chmodSync(binaryPath, 0o755)
    console.log(`[after-pack] Set executable bit on ${binaryName}`)
  }
}
