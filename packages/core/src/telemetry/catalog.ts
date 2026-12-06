/** OpenTelemetry severity text of a record (doc 08 §4). */
export type TelemetrySeverity = "DEBUG" | "INFO" | "WARN" | "ERROR";

/** OpenTelemetry `SeverityNumber` for each {@link TelemetrySeverity}. */
export type TelemetrySeverityNumber = 5 | 9 | 13 | 17;

/** Maps severity text to the OpenTelemetry severity number, which also orders the levels. */
export const SEVERITY_NUMBERS: Readonly<Record<TelemetrySeverity, TelemetrySeverityNumber>> = {
  DEBUG: 5,
  INFO: 9,
  WARN: 13,
  ERROR: 17,
};

/**
 * Element types as named in doc 07 §6.
 *
 * @remarks Replace with the public `ElementType` once it is authored in `public/`.
 */
export type TelemetryElementType =
  | "payment"
  | "expressCheckout"
  | "card"
  | "cardNumber"
  | "cardExpiry"
  | "cardCvc"
  | "cardholderName"
  | "address";

interface WalletAttributes {
  "hyperswitch.wallet.type": string;
}

/** A rule id, form kind or rejected target root. */
interface FormsIdAttributes {
  id: string;
}

/**
 * Every telemetry event and its attributes (doc 08 §5). Unknown events and wrong attributes
 * do not compile. Attribute values are enum-like strings, counts or durations, never data.
 */
export interface TelemetryCatalog {
  "sdk.initialized": { "hyperswitch.options.keys": string[] };
  "session.state.changed": { "hyperswitch.session.from": string; "hyperswitch.session.to": string };
  "session.expired": { reason: "timer" | "backend" };
  "session.ready": {
    "hyperswitch.payment_method.count": number;
    "hyperswitch.saved_method.count": number;
    duration_ms: number;
  };
  "element.mounted": { "hyperswitch.element.type": TelemetryElementType };
  "element.ready": { "hyperswitch.element.type": TelemetryElementType; duration_ms: number };
  "element.load_failed": { "hyperswitch.element.type": TelemetryElementType; "error.type": string };
  "frame.handshake_failed": { "hyperswitch.runtime": string; reason: string };
  "http.client.request": {
    "http.request.method": string;
    /** Route template such as `/payments/{payment_id}/confirm`, never the concrete URL. */
    "url.template": string;
    "http.response.status_code"?: number;
    duration_ms: number;
    "error.type"?: string;
    "hyperswitch.backend.code"?: string;
  };
  "user.payment_method.selected": {
    "hyperswitch.payment_method.type": string;
    source: "list" | "saved" | "wallet";
  };
  "user.form.first_interaction": { "hyperswitch.element.type": TelemetryElementType };
  "payment.confirm.started": {
    "hyperswitch.payment_method.type": string;
    trigger: "merchant" | "wallet" | "headless";
  };
  "payment.flow.transition": { from: string; to: string };
  "payment.confirm.completed": {
    "hyperswitch.payment.status": string;
    duration_ms: number;
    "hyperswitch.next_actions": string[];
  };
  "payment.confirm.failed": { "error.type": string; duration_ms: number };
  "next_action.received": { "hyperswitch.next_action.type": string };
  "next_action.presented": {
    "hyperswitch.next_action.type": string;
    presenter: "overlay" | "merchant" | "native" | "navigation";
  };
  "next_action.completed": {
    "hyperswitch.next_action.type": string;
    outcome: string;
    duration_ms: number;
  };
  "next_action.unsupported": { "hyperswitch.next_action.type": string };
  "three_ds.method.completed": { indicator: "Y" | "N" | "U"; duration_ms: number };
  "three_ds.authentication.completed": { trans_status: string; challenged: boolean };
  "three_ds.challenge.completed": { duration_ms: number };
  "poll.completed": { kind: string; attempts: number; outcome: string };
  "wallet.availability": { "hyperswitch.wallet.type": string; available: boolean; reason?: string };
  "wallet.sheet.opened": WalletAttributes;
  "wallet.sheet.cancelled": WalletAttributes;
  "wallet.sheet.authorized": WalletAttributes;
  "wallet.script.load_failed": WalletAttributes;
  "forms.schema_compiled": {
    "hyperswitch.payment_method.type": string;
    field_count: number;
    duration_ms: number;
    sources: string[];
  };
  "forms.config_unavailable": { "error.type": string };
  "forms.rule_unknown": FormsIdAttributes;
  "forms.kind_unknown": FormsIdAttributes;
  "forms.target_rejected": FormsIdAttributes;
  /** Sampled. Never the field value. */
  "forms.field_error_shown": { "hyperswitch.field.id": string; "error.type": string };
  "navigation.redirect": { reason: string };
  "security.message_rejected": { channel: string; type: string; reason: string };
  "security.host_origin_mismatch": { "hyperswitch.runtime": string };
  /** Never the URL itself. */
  "security.url_rejected": { context: string; reason: string };
  "integration.option_invalid": { option: string; reason: string };
  "integration.deprecated_used": { api: string };
  "workaround.applied": { name: string };
  /** Enum values only, never data (doc 28 §3). */
  "contract.unknown_value": { location: string; value: string };
  /** Same fields as the API readers' `ContractIssue` (`endpoint` is the route template). */
  "contract.schema_mismatch": { endpoint: string; path: string };
  "contract.request_conflict": { contributors: string[]; key: string };
  "contract.capability_fallback": { name: string; "hyperswitch.backend.version"?: string };
  /** Records dropped by the limits, by event name (doc 08 §7). */
  "telemetry.dropped": { counts: Record<string, number> };
  exception: {
    "exception.type": string;
    "exception.message_hash": string;
    "exception.stacktrace_top"?: string;
  };
}

/** Name of a catalog event, `<domain>.<object>.<action>` (doc 04 §8). */
export type TelemetryEventName = keyof TelemetryCatalog;

/** Attributes declared for event `Name`. */
export type TelemetryEventAttributes<Name extends TelemetryEventName> = TelemetryCatalog[Name];
