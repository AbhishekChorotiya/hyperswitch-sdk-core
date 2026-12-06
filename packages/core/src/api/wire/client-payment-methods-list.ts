/**
 * E1 `GET /payments/{payment_id}/client` response: the fields the SDK reads (doc 10 §E1).
 * Hand-written; `@hyperswitch/wire` checks it against the pinned backend spec (doc 28 §3).
 * Enum fields are `string`: readers map unknown values with `readEnum`.
 */
export interface ClientPaymentMethodsListWire {
  readonly payment_methods_enabled: readonly ResponsePaymentMethodsEnabledForClientWire[];
  readonly intent_data: PaymentMethodListIntentDataWire;
}

export interface ResponsePaymentMethodsEnabledForClientWire {
  readonly payment_method: string;
  readonly payment_method_type: string;
  readonly card_networks?: readonly string[] | null | undefined;
  readonly bank_names?: readonly string[] | null | undefined;
  readonly payment_experience?: readonly string[] | null | undefined;
  readonly customer_acceptance_support: string;
}

export interface PaymentMethodListIntentDataWire {
  readonly payment_id: string;
  readonly status: string;
  readonly amount: number;
  readonly currency?: string | null | undefined;
  readonly merchant_name?: string | null | undefined;
  readonly return_url?: string | null | undefined;
  /** `YYYY-MM-DD HH:MM:SS.f`, UTC without a zone (doc 10 §E1). */
  readonly expires_on?: string | null | undefined;
  readonly setup_future_usage?: string | null | undefined;
  readonly payment_type?: string | null | undefined;
  readonly mandate_payment?: unknown;
}

/**
 * Fields above that the pinned spec does not list: a backend change that is not released yet,
 * or a gap in the spec. One line per field, with the backend PR, for example
 * `| "intent_data.routed_connector" // juspay/hyperswitch#9876`. Such fields must be optional.
 * The check fails once the spec has the field, so the line is removed then.
 */
export type ClientPaymentMethodsListNotInSpec = never;
