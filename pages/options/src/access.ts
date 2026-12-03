import { useEffect, useState } from 'react';

const ALL_URLS: chrome.permissions.Permissions = { origins: ['<all_urls>'] };

/** Live `<all_urls>` grant state; null until the first check returns. */
export const useFullAccess = () => {
  const [granted, setGranted] = useState<boolean | null>(null);
  useEffect(() => {
    const sync = () => {
      if (typeof chrome.permissions?.contains !== 'function') {
        setGranted(false);
        return;
      }
      chrome.permissions
        .contains(ALL_URLS)
        .then(setGranted)
        .catch(() => setGranted(false));
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') sync();
    };
    sync();
    chrome.permissions?.onAdded?.addListener(sync);
    chrome.permissions?.onRemoved?.addListener(sync);
    // Safari users can toggle "Always Allow on Every Website" directly in Safari Settings.
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      chrome.permissions?.onAdded?.removeListener(sync);
      chrome.permissions?.onRemoved?.removeListener(sync);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
  return granted;
};

// Must run inside a click handler: Chrome/Safari only show prompts during a user gesture.
export const requestFullAccess = () =>
  typeof chrome.permissions?.request === 'function'
    ? chrome.permissions.request(ALL_URLS).catch(() => false)
    : Promise.resolve(false);
export const removeFullAccess = () =>
  typeof chrome.permissions?.remove === 'function'
    ? chrome.permissions.remove(ALL_URLS).catch(() => false)
    : Promise.resolve(false);

// Firefox 140+ asks for data collection consent separately from the Settings toggle, and does not
// ask people who updated from an older version. null = this browser has no such consent.
type DataPerms = chrome.permissions.Permissions & { data_collection?: string[] };
const DATA: DataPerms = { data_collection: ['technicalAndInteraction'] };

export const useDataConsent = () => {
  const [granted, setGranted] = useState<boolean | null>(null);
  useEffect(() => {
    const sync = () => {
      if (typeof chrome.permissions?.getAll !== 'function') {
        setGranted(null);
        return;
      }
      chrome.permissions
        .getAll()
        .then(p => {
          const dc = (p as DataPerms).data_collection;
          setGranted(dc ? dc.includes('technicalAndInteraction') : null);
        })
        .catch(() => setGranted(null));
    };
    sync();
    chrome.permissions?.onAdded?.addListener(sync);
    chrome.permissions?.onRemoved?.addListener(sync);
    return () => {
      chrome.permissions?.onAdded?.removeListener(sync);
      chrome.permissions?.onRemoved?.removeListener(sync);
    };
  }, []);
  return granted;
};

// Must run inside a click handler.
export const requestDataConsent = () =>
  typeof chrome.permissions?.request === 'function'
    ? chrome.permissions.request(DATA as chrome.permissions.Permissions).catch(() => false)
    : Promise.resolve(false);
