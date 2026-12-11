export const FEATURES = {
  /**
   * Cloud-relay P2P sync is disabled due to public-relay key exposure,
   * brute-forceable 6-digit PINs, and incomplete record coverage.
   * Use encrypted .khataghar backup files for device transfer.
   */
  P2P_SYNC_ENABLED: false,
} as const;
