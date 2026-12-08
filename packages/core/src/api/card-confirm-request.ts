import type { CardDetails } from "../domain/index.js";
import { revealSensitive, type Sensitive } from "../lib/index.js";
import type { BrowserInfo } from "../ports/index.js";
import type { PaymentsConfirmRequestWire } from "./wire/index.js";

export interface CardConfirmInput {
  readonly card: Sensitive<CardDetails>;
  readonly returnUrl: string | undefined;
  readonly browserInfo: BrowserInfo;
}

/** The only `browserColorDepth` values EMV 3DS accepts. */
const COLOR_DEPTHS = [1, 4, 8, 15, 16, 24, 32, 48];

/**
 * E4 body for a new card (doc 10 §E4, §4.1, §4.2). Server-owned fields (amount, currency,
 * customer, setup_future_usage, …) are never sent (ADR-006).
 */
export function buildCardConfirmRequest(
  { card, returnUrl, browserInfo }: CardConfirmInput,
  locale: string,
): PaymentsConfirmRequestWire {
  // SECURITY: card data leaves the SDK here, in the confirm body sent to the API.
  const { number, expiryMonth, expiryYear, cvc, holderName } = revealSensitive(card);
  return {
    // No `payment_method_type`: the backend derives credit or debit from the card (doc 10 §E4).
    payment_method: "card",
    payment_method_data: {
      card: {
        card_number: number,
        card_exp_month: expiryMonth,
        card_exp_year: expiryYear,
        card_cvc: cvc,
        ...(holderName && { card_holder_name: holderName }),
      },
    },
    ...(returnUrl !== undefined && { return_url: returnUrl }),
    browser_info: {
      user_agent: browserInfo.userAgent,
      accept_header: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      language: browserInfo.language,
      color_depth: COLOR_DEPTHS.includes(browserInfo.colorDepth) ? browserInfo.colorDepth : 24,
      screen_height: browserInfo.screenHeight,
      screen_width: browserInfo.screenWidth,
      time_zone: browserInfo.timeZone,
      java_enabled: false,
      java_script_enabled: true,
      accept_language: locale,
    },
  };
}
