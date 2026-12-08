/**
 * E4 confirm and E5 retrieve response (`PaymentsResponse`): the fields the SDK reads (doc 10 §6).
 * Hand-written; `@hyperswitch/wire` checks it against the spec's E5 response. Enum fields are
 * `string`: readers map unknown values with `readEnum`.
 */
export interface PaymentsResponseWire {
  readonly payment_id: string;
  readonly status: string;
  readonly amount: number;
  readonly currency: string;
  readonly unified_code?: string | null | undefined;
  /** Translated with the request's `Accept-Language`. */
  readonly unified_message?: string | null | undefined;
}

/** Fields above that the pinned spec does not list (see `ClientPaymentMethodsListNotInSpec`). */
export type PaymentsResponseNotInSpec = never;

/**
 * E4 request body for a new card (doc 10 §E4). The API client adds `client_secret`.
 * Not checked against the spec yet: the spec marks fields the server fills (for example
 * `card_holder_name`) as required.
 */
export interface PaymentsConfirmRequestWire {
  readonly payment_method: "card";
  readonly payment_method_data: { readonly card: CardWire };
  readonly return_url?: string;
  readonly browser_info: BrowserInformationWire;
}

interface CardWire {
  readonly card_number: string;
  readonly card_exp_month: string;
  readonly card_exp_year: string;
  readonly card_cvc: string;
  readonly card_holder_name?: string;
}

interface BrowserInformationWire {
  readonly user_agent: string;
  readonly accept_header: string;
  readonly language: string;
  readonly color_depth: number;
  readonly screen_height: number;
  readonly screen_width: number;
  readonly time_zone: number;
  readonly java_enabled: boolean;
  readonly java_script_enabled: boolean;
  readonly accept_language: string;
}
