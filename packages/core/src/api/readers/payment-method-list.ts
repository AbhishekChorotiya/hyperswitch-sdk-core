import type { ClientPaymentMethodsListWire } from "@hyperswitch/wire";
import * as z from "zod";

import type { AvailablePaymentMethod, PaymentKind, PaymentSummary } from "../../domain/payment.js";
import { PAYMENT_STATUSES } from "../../domain/payment-status.js";
import type { ContractReporter } from "./tolerant.js";
import { forWire, issuePath, readEnum } from "./tolerant.js";

// E1 `GET /payments/{payment_id}/client` (doc 10 §E1). Reads only the fields the SDK uses;
// unknown fields are dropped and unknown enum values fall back (doc 28 §3).

const methodSchema = z.object({
  payment_method: z.string(),
  payment_method_type: z.string(),
  card_networks: z.array(z.string()).nullish(),
  bank_names: z.array(z.string()).nullish(),
  payment_experience: z.array(z.string()).nullish(),
  customer_acceptance_support: z.string(),
});

const listSchema = forWire<ClientPaymentMethodsListWire>()(
  z.object({
    payment_methods_enabled: z.array(methodSchema),
    intent_data: z.object({
      payment_id: z.string(),
      status: z.string(),
      amount: z.number(),
      currency: z.string().nullish(),
      merchant_name: z.string().nullish(),
      return_url: z.string().nullish(),
      expires_on: z.string().nullish(),
      setup_future_usage: z.string().nullish(),
      payment_type: z.string().nullish(),
      mandate_payment: z.unknown().optional(),
    }),
  }),
);

export interface PaymentMethodList {
  readonly payment: PaymentSummary;
  readonly paymentMethods: readonly AvailablePaymentMethod[];
}

/** Wire → domain for E1. Returns `undefined` (and reports) when the response is unusable. */
export function readPaymentMethodList(
  body: unknown,
  report: ContractReporter,
): PaymentMethodList | undefined {
  const parsed = listSchema.safeParse(body);
  if (!parsed.success) {
    report({
      kind: "schema_mismatch",
      endpoint: "paymentMethodList",
      path: issuePath(parsed.error),
    });
    return undefined;
  }
  const { intent_data: intent, payment_methods_enabled: methods } = parsed.data;

  const payment: PaymentSummary = {
    id: intent.payment_id,
    status: readEnum(intent.status, PAYMENT_STATUSES, {
      location: "intent_data.status",
      fallback: undefined,
      report,
    }),
    amount: intent.amount,
    currency: intent.currency ?? undefined,
    kind: paymentKind(intent),
    ...(intent.merchant_name && { merchantName: intent.merchant_name }),
    ...(intent.return_url && { returnUrl: intent.return_url }),
    ...(intent.expires_on && { expiresAt: intent.expires_on }),
  };
  return { payment, paymentMethods: mergeCardTypes(methods.map(toAvailableMethod)) };
}

function paymentKind(intent: {
  payment_type?: string | null | undefined;
  setup_future_usage?: string | null | undefined;
  mandate_payment?: unknown;
}): PaymentKind {
  if (intent.payment_type === "setup_mandate") return "setup";
  if (intent.payment_type === "recurring_mandate") return "recurring";
  const isSaving =
    intent.payment_type === "new_mandate" ||
    (intent.mandate_payment !== undefined && intent.mandate_payment !== null) ||
    intent.setup_future_usage === "off_session";
  return isSaving ? "payment-and-save" : "payment";
}

const CAN_SAVE = {
  supported: "yes",
  partially_supported: "some-connectors",
  unsupported: "no",
} as const satisfies Record<string, AvailablePaymentMethod["canSave"]>;

function toAvailableMethod(method: z.output<typeof methodSchema>): AvailablePaymentMethod {
  const isCard = method.payment_method === "card";
  return {
    type: isCard ? "card" : method.payment_method_type,
    category: method.payment_method,
    canSave: Object.hasOwn(CAN_SAVE, method.customer_acceptance_support)
      ? CAN_SAVE[method.customer_acceptance_support as keyof typeof CAN_SAVE]
      : "no",
    experience: method.payment_experience ?? [],
    ...(method.card_networks && { cardNetworks: method.card_networks }),
    ...(method.bank_names && { banks: method.bank_names }),
  };
}

/** `credit` and `debit` become one `card` entry with the networks of both. */
function mergeCardTypes(methods: readonly AvailablePaymentMethod[]): AvailablePaymentMethod[] {
  const cards = methods.filter((method) => method.type === "card");
  const others = methods.filter((method) => method.type !== "card");
  const [first] = cards;
  if (first === undefined) return others;
  const networks = new Set(cards.flatMap((card) => card.cardNetworks ?? []));
  const canSave = cards.every((card) => card.canSave === "yes")
    ? "yes"
    : cards.some((card) => card.canSave !== "no")
      ? "some-connectors"
      : "no";
  return [{ ...first, canSave, cardNetworks: [...networks] }, ...others];
}
