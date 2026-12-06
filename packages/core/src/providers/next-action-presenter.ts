/** Where a 3DS challenge iframe is mounted; owned by SDK code on every platform (doc 25 §4.2). */
export interface ChallengeMount {
  /** ACS URL the challenge form posts to. */
  readonly acsUrl: string;
  /** Base64url `creq`, posted by SDK code only. */
  readonly creq: string;
}

export interface BankTransferInstructions {
  readonly steps: readonly { readonly label: string; readonly value: string }[];
  readonly amountDue?: { readonly amount: number; readonly currency: string };
}

/**
 * A platform-neutral screen for a `next_action` (doc 11 §3, doc 25 §4.2). Resolvers in core
 * produce it; presenters render it.
 */
export type NextActionView =
  | { readonly type: "redirect"; readonly url: string; readonly target: "page" | "frame" }
  | { readonly type: "three_ds_challenge"; readonly mount: ChallengeMount }
  | {
      readonly type: "qr_code";
      readonly imageUrl?: string;
      readonly data?: string;
      readonly expiresAt?: string;
      readonly instructions?: string;
    }
  | {
      readonly type: "voucher";
      readonly reference: string;
      readonly barcode?: string;
      readonly digitableLine?: string;
      readonly downloadUrl?: string;
      readonly expiresAt?: string;
    }
  | { readonly type: "bank_transfer"; readonly instructions: BankTransferInstructions }
  | { readonly type: "wait"; readonly until?: string; readonly message: string }
  | { readonly type: "app_redirect"; readonly uri: string; readonly fallbackQr?: string }
  | { readonly type: "popup"; readonly url: string };

export type PresenterOutcome =
  { readonly type: "shown" } | { readonly type: "dismissed" } | { readonly type: "completed" };

/**
 * Renders next-action views (doc 25 §4.2): the SDK overlay or the merchant on web, native
 * screens on React Native. Polling and reconciliation stay in the engine.
 */
export interface NextActionPresenter {
  present(
    view: NextActionView,
    context: { readonly signal: AbortSignal },
  ): Promise<PresenterOutcome>;
}
