const PENDING_KEY = "mm-pending-share";

export function savePendingShare(text: string) {
  try {
    if (text.trim()) sessionStorage.setItem(PENDING_KEY, text.trim());
  } catch {}
}

export function readPendingShare(): string {
  try {
    return sessionStorage.getItem(PENDING_KEY) || "";
  } catch {
    return "";
  }
}

export function clearPendingShare() {
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {}
}
