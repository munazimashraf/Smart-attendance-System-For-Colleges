import crypto from "crypto";

const QR_SECRET =
  process.env.NEXTAUTH_SECRET ||
  process.env.DATABASE_URL ||
  "iust_smart_attendance_dynamic_qr_secret_salt_2026";

export const QR_INTERVAL_MS = 2000; // QR rotates every 2 seconds
export const QR_GRACE_WINDOWS = 4; // Allow current window + previous 4 windows (up to ~8-10s network grace)

// In-memory registry for session limits: masterToken -> { maxStudents: number, classId: string, createdAt: number }
const sessionLimitRegistry = new Map<string, { maxStudents: number; classId: string; createdAt: number }>();

export function registerSessionLimit(token: string, maxStudents: number, classId: string) {
  if (maxStudents > 0) {
    sessionLimitRegistry.set(token, { maxStudents, classId, createdAt: Date.now() });
  } else {
    sessionLimitRegistry.delete(token);
  }

  // Auto clean up items older than 2 hours
  if (sessionLimitRegistry.size > 200) {
    const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;
    for (const [k, v] of sessionLimitRegistry.entries()) {
      if (v.createdAt < twoHoursAgo) {
        sessionLimitRegistry.delete(k);
      }
    }
  }
}

export function getSessionLimit(token: string): number | null {
  const reg = sessionLimitRegistry.get(token);
  return reg ? reg.maxStudents : null;
}

export function removeSessionLimit(token: string) {
  sessionLimitRegistry.delete(token);
}

/**
 * Computes an HMAC signature for a session token and time window
 */
function computeSignature(token: string, windowIndex: number): string {
  return crypto
    .createHmac("sha256", QR_SECRET)
    .update(`${token}:${windowIndex}`)
    .digest("hex")
    .slice(0, 10);
}

/**
 * Generates a signed rolling dynamic QR code string
 * Format: `<sessionToken>.<windowIndex>.<signature>`
 */
export function generateDynamicQrPayload(token: string, timestamp = Date.now()): string {
  const windowIndex = Math.floor(timestamp / QR_INTERVAL_MS);
  const signature = computeSignature(token, windowIndex);
  return `${token}.${windowIndex}.${signature}`;
}

export interface VerificationResult {
  valid: boolean;
  masterToken?: string;
  error?: string;
}

/**
 * Verifies a submitted dynamic QR payload.
 * Returns the underlying master session token if valid, or an error.
 */
export function verifyDynamicQrPayload(rawPayload: string): VerificationResult {
  if (!rawPayload || typeof rawPayload !== "string") {
    return { valid: false, error: "Invalid QR code" };
  }

  const trimmed = rawPayload.trim();

  // If payload does not contain separators, allow legacy raw token check
  if (!trimmed.includes(".")) {
    return { valid: true, masterToken: trimmed };
  }

  const parts = trimmed.split(".");
  if (parts.length !== 3) {
    return { valid: false, error: "Invalid QR code format" };
  }

  const [masterToken, windowStr, signature] = parts;
  const windowIndex = parseInt(windowStr, 10);

  if (isNaN(windowIndex)) {
    return { valid: false, error: "Invalid QR timestamp" };
  }

  const currentWindow = Math.floor(Date.now() / QR_INTERVAL_MS);
  const diff = currentWindow - windowIndex;

  // Reject future QR timestamps (skew > 1 window) or expired QR codes
  if (diff < -1) {
    return { valid: false, error: "QR code clock mismatch. Please ensure your device clock is accurate." };
  }

  if (diff > QR_GRACE_WINDOWS) {
    return {
      valid: false,
      error: "This QR code has expired. The QR code changes every 2 seconds to prevent proxy. Please scan the live QR code directly from the screen.",
    };
  }

  const expectedSignature = computeSignature(masterToken, windowIndex);
  if (signature !== expectedSignature) {
    return { valid: false, error: "Invalid or forged QR code" };
  }

  return { valid: true, masterToken };
}
