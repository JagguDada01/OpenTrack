const { execFileSync } = require('child_process');
const path = require('path');

/**
 * Ad-hoc sign the macOS .app bundle when no Developer ID identity is configured.
 * This ensures the bundle seal matches Info.plist and resources (avoiding macOS
 * reporting the app as "damaged") so users can allow it via Privacy & Security -> Open Anyway.
 */
exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'darwin') return;

  const appName = context.packager.appInfo.productFilename;
  const appPath = path.join(context.appOutDir, `${appName}.app`);

  console.log(`  • ad-hoc signing ${appPath}`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', '--timestamp=none', appPath], {
    stdio: 'inherit',
  });
};
