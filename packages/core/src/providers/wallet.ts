import type { Result } from "../lib/result.js";

/** Wallets the SDK supports or plans to (doc 12). */
export type WalletType =
  "apple_pay" | "google_pay" | "paypal" | "samsung_pay" | "paze" | "klarna" | "amazon_pay";

export type WalletAvailability =
  | { readonly isAvailable: true }
  | {
      readonly isAvailable: false;
      readonly reason: "not_enabled" | "no_session_token" | "device_cannot_pay" | "script_failed";
    };

/** Amounts, networks and contact requirements for a wallet sheet, built from server data. */
export interface SheetRequest {
  readonly walletType: WalletType;
  readonly amount: number;
  readonly currency: string;
  readonly countryCode?: string;
  readonly lineItems?: readonly { readonly label: string; readonly amount: number }[];
  readonly requiredContacts?: readonly ("email" | "phone" | "name" | "billing" | "shipping")[];
  /** Wallet-specific configuration from the session token, already parsed by the provider. */
  readonly walletConfig: unknown;
}

/** Recipient fields a wallet sheet may change. Only coarse address parts (doc 05 §6). */
export interface PartialAddress {
  readonly country?: string;
  readonly region?: string;
  readonly city?: string;
  readonly postalCode?: string;
}

export interface SheetUpdate {
  readonly amount: number;
  readonly lineItems?: readonly { readonly label: string; readonly amount: number }[];
  readonly error?: "invalid_address" | "shipping_unavailable";
}

export interface SheetHooks {
  onShippingAddressChange(address: PartialAddress): Promise<SheetUpdate>;
  onShippingOptionChange(id: string): Promise<SheetUpdate>;
  /** Apple Pay merchant validation. */
  onMerchantValidation?(validationUrl: string): Promise<unknown>;
}

export type SheetOutcome<Authorization> =
  | { readonly type: "authorized"; readonly authorization: Authorization }
  | { readonly type: "cancelled" }
  | { readonly type: "failed"; readonly reason: string };

/** Contact details a wallet returned, mapped to the confirm request. */
export interface WalletContacts {
  readonly email?: string;
  readonly phone?: string;
  readonly billing?: unknown;
  readonly shipping?: unknown;
}

/**
 * The pure, shared part of a wallet (doc 12 §2): parsing session tokens, building the sheet
 * request and mapping the authorization. Shared by web and React Native.
 * `SessionToken` and `PaymentMethodData` are the wire types, fixed by each implementation.
 */
export interface WalletProvider<
  Token,
  Authorization,
  SessionToken = unknown,
  PaymentMethodData = unknown,
> {
  readonly type: WalletType;
  /** PayPal, Klarna and Paze render their own button (doc 12 §1). */
  readonly needsSdkButton: boolean;
  parseSessionToken(wire: SessionToken): Result<Token, { readonly reason: string }>;
  buildSheetRequest(
    context: { readonly amount: number; readonly currency: string },
    token: Token,
  ): SheetRequest;
  toPaymentMethodData(authorization: Authorization): PaymentMethodData;
  extractContacts(authorization: Authorization): WalletContacts;
}

/**
 * The platform part of a wallet (doc 12 §2): the web element, the web bridge, or native code.
 * `open` must be called within user activation.
 */
export interface WalletRuntime<Authorization> {
  checkAvailability(request: SheetRequest): Promise<WalletAvailability>;
  open(request: SheetRequest, hooks: SheetHooks): Promise<SheetOutcome<Authorization>>;
}
