import type { Manifest, ManifestParserInterface } from './types.js';

export const ManifestParserImpl: ManifestParserInterface = {
  convertManifestToString: (manifest, isFirefox, isSafari = false) => {
    if (isSafari) {
      manifest = convertToSafariCompatibleManifest(manifest);
    } else if (isFirefox) {
      manifest = convertToFirefoxCompatibleManifest(manifest);
    }

    return JSON.stringify(manifest, null, 2);
  },
};

const convertToFirefoxCompatibleManifest = (manifest: Manifest) => {
  const manifestCopy = {
    ...manifest,
  } as { [key: string]: unknown };

  if (manifest.background?.service_worker) {
    manifestCopy.background = {
      scripts: [manifest.background.service_worker],
      type: 'module',
    };
  }
  if (manifest.options_page) {
    manifestCopy.options_ui = {
      page: manifest.options_page,
      browser_style: false,
    };
  }
  manifestCopy.content_security_policy = {
    extension_pages: "script-src 'self'; object-src 'self'",
  };
  manifestCopy.permissions = (manifestCopy.permissions as string[]).filter(value => value !== 'sidePanel');

  delete manifestCopy.options_page;
  delete manifestCopy.side_panel;
  return manifestCopy as Manifest;
};

/**
 * Safari MV3 manifest adapter:
 * - Uses a non-persistent HTML background page (`background.html`) that loads `background.js`
 *   as an ES module, providing full WebKit DOM globals (`EventSource`, `WebSocket`, `fetch`)
 *   across Safari 15.4–26+ without service-worker EventSource limitations.
 * - Uses `options_ui` with `open_in_tab: true` instead of Chrome-only `options_page`.
 * - Adds a toolbar `action` so Safari users can click the toolbar icon to open Settings and
 *   manage per-site / all-sites permissions directly.
 * - Removes Chrome-only keys (`version_name`, `side_panel`, `sidePanel`) that trigger Safari
 *   converter warnings.
 */
const convertToSafariCompatibleManifest = (manifest: Manifest) => {
  const manifestCopy = {
    ...manifest,
  } as { [key: string]: unknown };

  if (manifest.background?.service_worker) {
    manifestCopy.background = {
      page: 'background.html',
      persistent: false,
    };
  }

  if (manifest.options_page) {
    manifestCopy.options_ui = {
      page: manifest.options_page,
      open_in_tab: true,
    };
  }

  if (!manifestCopy.action) {
    manifestCopy.action = {
      default_title: manifest.name || 'MCP SuperAssistant G',
      default_icon: {
        16: 'icon-16.png',
        32: 'icon-34.png',
        48: 'icon-128.png',
        128: 'icon-128.png',
      },
    };
  }

  manifestCopy.icons = {
    16: 'icon-16.png',
    32: 'icon-34.png',
    48: 'icon-128.png',
    128: 'icon-128.png',
  };

  manifestCopy.permissions = ((manifestCopy.permissions as string[]) || []).filter(
    value => value !== 'sidePanel',
  );

  delete manifestCopy.options_page;
  delete manifestCopy.side_panel;
  delete manifestCopy.version_name;
  return manifestCopy as Manifest;
};
