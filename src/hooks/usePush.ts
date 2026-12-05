import { useServerFn } from "@tanstack/react-start";
import { useCallback } from "react";

import { notifyPush, savePushSubscription } from "@/lib/push.functions";
import { VAPID_PUBLIC_KEY } from "@/lib/push";

type Kind = "message" | "comment" | "place" | "report" | "photo";

/** Fire-and-forget: tells the server a new row exists so it can push to the people it concerns. */
export function usePushNotify() {
  const notify = useServerFn(notifyPush);
  return useCallback((kind: Kind, id: string | undefined | null) => {
    if (id) notify({ data: { kind, id } }).catch(() => {});
  }, [notify]);
}

export type EnablePushResult = "ok" | "unsupported" | "iframe" | "denied" | "error";

export function useEnablePush() {
  const save = useServerFn(savePushSubscription);
  return useCallback(async (): Promise<EnablePushResult> => {
    if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return "unsupported";
    if (window.top !== window.self) return "iframe";
    const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (perm !== "granted") return "denied";
    try {
      const reg = await navigator.serviceWorker.register("/push-sw.js", { scope: "/push/" });
      await navigator.serviceWorker.ready.catch(() => {});
      const raw = Uint8Array.from(atob(VAPID_PUBLIC_KEY.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((VAPID_PUBLIC_KEY.length + 3) % 4)), (c) => c.charCodeAt(0));
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw }));
      await save({ data: { endpoint: sub.endpoint } });
      return "ok";
    } catch (e) {
      console.error(e);
      return "error";
    }
  }, [save]);
}
