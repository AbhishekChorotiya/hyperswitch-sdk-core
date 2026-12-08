/** Card details from the secure fields (doc 13). Always wrapped in `Sensitive`. */
export interface CardDetails {
  readonly number: string;
  /** `MM` */
  readonly expiryMonth: string;
  /** `YYYY` */
  readonly expiryYear: string;
  readonly cvc: string;
  readonly holderName?: string;
}
