import { IntegrationError } from "../errors/integration-error.js";
import { decodeBase64Ascii } from "../lib/base64.js";
import { markSensitive } from "../lib/sensitive.js";
import type { Sensitive } from "../lib/sensitive.js";

/** The session credential, recognized from what the merchant passed (doc 10 §1.1). */
export type Credential =
  | {
      readonly type: "clientSecret";
      readonly paymentId: string;
      readonly clientSecret: Sensitive<string>;
    }
  | {
      readonly type: "sdkAuthorization";
      readonly paymentId: string;
      readonly token: Sensitive<string>;
    };

export interface CredentialInput {
  readonly clientSecret?: string | undefined;
  readonly sdkAuthorization?: string | undefined;
}

// `{payment_id}_secret_{random}`. The greedy group keeps everything before the last `_secret_`,
// like the backend's `rsplit_once("_secret_")` (router/src/core/payments/helpers.rs).
const V1_CLIENT_SECRET = /^([A-Za-z0-9_-]+)_secret_[A-Za-z0-9]+$/;

/**
 * Recognizes the credential and checks it belongs to `publishableKey`.
 * @throws IntegrationError `invalid_credential` or `credential_key_mismatch`
 */
export function parseCredential(
  { clientSecret, sdkAuthorization }: CredentialInput,
  { publishableKey }: { publishableKey: string },
): Credential {
  if (clientSecret !== undefined && sdkAuthorization === undefined) {
    return {
      type: "clientSecret",
      paymentId: paymentIdFromClientSecret(clientSecret),
      clientSecret: markSensitive(clientSecret),
    };
  }
  if (sdkAuthorization !== undefined && clientSecret === undefined) {
    return parseSdkAuthorization(sdkAuthorization, publishableKey);
  }
  throw new IntegrationError(
    "invalid_credential",
    "initPaymentSession(): pass exactly one of `clientSecret` or `sdkAuthorization`.",
  );
}

/** `sdkAuthorization` is base64 of `key=value` pairs joined by `,` (hyperswitch_domain_models/src/sdk_auth.rs). */
function parseSdkAuthorization(token: string, publishableKey: string): Credential {
  const decoded = decodeBase64Ascii(token);
  const fields = new Map<string, string>();
  for (const part of decoded?.split(",") ?? []) {
    const separator = part.indexOf("=");
    if (separator === -1) throw invalidSdkAuthorization();
    fields.set(part.slice(0, separator).trim(), part.slice(separator + 1).trim());
  }

  const tokenPublishableKey = fields.get("publishable_key");
  const clientSecret = fields.get("client_secret");
  // `profile_id` is not used yet (v1), but every valid token has it.
  if (!fields.get("profile_id") || !tokenPublishableKey || !clientSecret) {
    throw invalidSdkAuthorization();
  }
  if (tokenPublishableKey !== publishableKey) {
    throw new IntegrationError(
      "credential_key_mismatch",
      "initPaymentSession(): `sdkAuthorization` was created for a different publishable key than the one passed to Hyper().",
    );
  }

  return {
    type: "sdkAuthorization",
    paymentId: fields.get("payment_id") ?? paymentIdFromClientSecret(clientSecret),
    token: markSensitive(token),
  };
}

function paymentIdFromClientSecret(clientSecret: string): string {
  if (clientSecret.startsWith("cs_")) {
    throw new IntegrationError(
      "invalid_credential",
      "initPaymentSession(): v2 client secrets (`cs_…`) are not supported yet.",
    );
  }
  const paymentId = V1_CLIENT_SECRET.exec(clientSecret)?.[1];
  if (paymentId === undefined) {
    throw new IntegrationError(
      "invalid_credential",
      "initPaymentSession(): `clientSecret` must be the payment's `client_secret` (`<payment_id>_secret_<…>`).",
    );
  }
  return paymentId;
}

function invalidSdkAuthorization(): IntegrationError {
  return new IntegrationError(
    "invalid_credential",
    "initPaymentSession(): `sdkAuthorization` is not a valid SDK authorization token.",
  );
}
