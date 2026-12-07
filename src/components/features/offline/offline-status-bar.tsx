"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Badge } from "@/components/ui/badge";
import {
  ensureTrustedDeviceVaultUnlocked,
  getBrowserOfflineDb,
  getVaultCustody,
  recordOnlineSessionAnchor,
} from "@/offline/client";
import {
  getOfflineSyncStatus,
  type SyncStatusSummary,
} from "@/offline/sync-engine";
import {
  DAISY_OFFLINE_VAULT_EVENT,
  DAISY_OPEN_SYNC_MODAL_EVENT,
  notifyOfflineVaultChanged,
  triggerForegroundSyncIfUnlocked,
} from "@/offline/workspace-bridge";
import { OfflineSyncDialog } from "./offline-sync-dialog";

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function useBrowserOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => (typeof navigator !== "undefined" ? navigator.onLine : true),
    () => true,
  );
}

const FOREGROUND_POLL_MS = 15_000;
const PENDING_RETRY_POLL_MS = 5_000;
const DEVICE_CHECK_TTL_MS = 5 * 60_000;

/**
 * Registers the service worker, anchors authenticated online presence in the
 * local vault metadata, and automatically polls foreground sync while online
 * and visible so users don't need to open the sync modal and click Update now.
 */
export function OfflineStatusBar() {
  const online = useBrowserOnline();
  const [syncSummary, setSyncSummary] = useState<SyncStatusSummary | null>(
    null,
  );
  const [syncingNow, setSyncingNow] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    let swRegistration: ServiceWorkerRegistration | null = null;
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          swRegistration = reg;
          void reg.update().catch(() => {});
        })
        .catch(() => {
          // Non-fatal in unsupported / private contexts
        });
    }

    let cancelled = false;
    let inFlight = false;
    let lastAutoSyncMs = 0;
    let lastDeviceCheckMs = 0;
    let trustedCached = false;
    let pollTimer: number | null = null;

    function scheduleNextPoll(pendingCount: number) {
      if (cancelled) return;
      if (pollTimer !== null) {
        window.clearTimeout(pollTimer);
      }
      const delayMs =
        pendingCount > 0 ? PENDING_RETRY_POLL_MS : FOREGROUND_POLL_MS;
      pollTimer = window.setTimeout(() => {
        if (document.visibilityState === "visible") {
          void refreshLocalState({ forceSync: true });
        } else {
          scheduleNextPoll(pendingCount);
        }
      }, delayMs);
    }

    async function refreshLocalState(options?: {
      forceSync?: boolean;
      recheckDevice?: boolean;
      statusOnly?: boolean;
    }) {
      if (inFlight || cancelled) return;
      inFlight = true;
      let nextPendingCount = 0;

      try {
        const db = getBrowserOfflineDb();
        const custody = getVaultCustody();
        const nowMs = Date.now();

        if (
          navigator.onLine &&
          !options?.statusOnly &&
          (options?.recheckDevice ||
            !trustedCached ||
            nowMs - lastDeviceCheckMs >= DEVICE_CHECK_TTL_MS)
        ) {
          const res = await fetch("/api/devices", { cache: "no-store" });
          if (res.ok) {
            const body = (await res.json()) as {
              devices?: Array<{
                id: string;
                isCurrent?: boolean;
                revokedAt?: string | null;
              }>;
            };
            const currentDevice =
              body.devices?.find((d) => d.isCurrent && !d.revokedAt) ?? null;
            trustedCached = Boolean(currentDevice?.id);
            lastDeviceCheckMs = nowMs;
            await recordOnlineSessionAnchor(db, {
              ownerUserId: "owner",
              deviceId: currentDevice?.id ?? null,
            });
          }
        }

        const unlockRes = await ensureTrustedDeviceVaultUnlocked({
          db,
          custody,
          isOnline: navigator.onLine,
        });

        let status = await getOfflineSyncStatus(db);
        nextPendingCount = status.pendingCount;

        if (
          navigator.onLine &&
          !options?.statusOnly &&
          document.visibilityState === "visible" &&
          trustedCached &&
          unlockRes.status === "unlocked"
        ) {
          const shouldAutoSync =
            options?.forceSync ||
            !status.lastSyncedAt ||
            status.pendingCount > 0 ||
            nowMs - lastAutoSyncMs >= FOREGROUND_POLL_MS;

          if (shouldAutoSync) {
            lastAutoSyncMs = nowMs;
            if (!cancelled) setSyncingNow(true);
            try {
              const synced = await triggerForegroundSyncIfUnlocked();
              if (synced) {
                status = await getOfflineSyncStatus(db);
                nextPendingCount = status.pendingCount;
              }
            } finally {
              if (!cancelled) setSyncingNow(false);
            }
          } else if (unlockRes.initializedNew) {
            notifyOfflineVaultChanged();
          }
        } else if (
          unlockRes.status === "unlocked" &&
          unlockRes.initializedNew
        ) {
          notifyOfflineVaultChanged();
        }

        if (
          !cancelled &&
          swRegistration?.waiting &&
          status.syncingCount === 0
        ) {
          swRegistration.waiting.postMessage({ type: "DAISY_SKIP_WAITING" });
        }
        if (!cancelled) {
          setSyncSummary(status);
        }
      } catch {
        // Ignore IndexedDB unavailable states in hardened privacy browsers.
      } finally {
        inFlight = false;
        scheduleNextPoll(nextPendingCount);
      }
    }

    void refreshLocalState({ forceSync: true, recheckDevice: true });

    const handleVaultChange = () => {
      void refreshLocalState({ statusOnly: true });
    };
    const handleOnlineReconnect = () => {
      void refreshLocalState({ forceSync: true, recheckDevice: true });
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void refreshLocalState({ forceSync: true });
      }
    };
    const handleWindowFocus = () => {
      if (document.visibilityState === "visible") {
        void refreshLocalState({ forceSync: true });
      }
    };
    const handleOpenSyncModal = () => {
      setModalOpen(true);
    };

    window.addEventListener(DAISY_OFFLINE_VAULT_EVENT, handleVaultChange);
    window.addEventListener("online", handleOnlineReconnect);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleWindowFocus);
    window.addEventListener(DAISY_OPEN_SYNC_MODAL_EVENT, handleOpenSyncModal);

    return () => {
      cancelled = true;
      if (pollTimer !== null) {
        window.clearTimeout(pollTimer);
      }
      window.removeEventListener(DAISY_OFFLINE_VAULT_EVENT, handleVaultChange);
      window.removeEventListener("online", handleOnlineReconnect);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleWindowFocus);
      window.removeEventListener(
        DAISY_OPEN_SYNC_MODAL_EVENT,
        handleOpenSyncModal,
      );
    };
  }, []);

  const syncTone =
    syncSummary && syncSummary.needsAttentionCount > 0
      ? "danger"
      : syncingNow || (syncSummary && syncSummary.syncingCount > 0)
        ? "info"
        : syncSummary && syncSummary.pendingCount > 0
          ? "warning"
          : "neutral";

  const syncLabel = !syncSummary
    ? "Offline copy"
    : syncSummary.needsAttentionCount > 0
      ? `${syncSummary.needsAttentionCount} need attention`
      : syncingNow || syncSummary.syncingCount > 0
        ? "Updating…"
        : syncSummary.pendingCount > 0
          ? `${syncSummary.pendingCount} waiting to save`
          : syncSummary.lastSyncedAt
            ? "Up to date"
            : "Not updated yet";

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className="inline-flex min-h-11 cursor-pointer flex-wrap items-center gap-1.5 rounded-control px-1.5 py-1 text-xs transition-colors duration-(--duration-control) ease-(--ease-control) hover:bg-surface-muted sm:min-h-9"
        title="Open offline access & updates"
        aria-label={`Connection and offline status: ${online ? "Online" : "Offline"}, ${syncLabel}`}
      >
        <Badge tone={online ? "success" : "warning"}>
          {online ? "Online" : "Offline"}
        </Badge>
        <Badge tone={syncTone}>{syncLabel}</Badge>
      </button>

      <OfflineSyncDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        online={online}
      />
    </>
  );
}
