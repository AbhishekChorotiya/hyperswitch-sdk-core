import * as z from "zod";

import type {
  AvailablePaymentMethod,
  PaymentExperience,
  PaymentKind,
  PaymentSummary,
} from "../../domain/payment.js";
import { PAYMENT_STATUSES } from "../../domain/payment-status.js";
import { readTimestamp } from "./timestamp.js";
import type { ContractReporter } from "./tolerant.js";
import { issuePath, readEnum } from "./tolerant.js";
import type {
  ClientPaymentMethodsListWire,
  PaymentMethodListIntentDataWire,
  ResponsePaymentMethodsEnabledForClientWire,
} from "../wire/index.js";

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

/** E1 reader schema; also exported into `contract-manifest.json`. */
export const paymentMethodListSchema: z.ZodType<ClientPaymentMethodsListWire> = z.object({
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
});

export interface PaymentMethodList {
  readonly payment: PaymentSummary;
  readonly paymentMethods: readonly AvailablePaymentMethod[];
}

/** Wire → domain for E1. Returns `undefined` (and reports) when the response is unusable. */
export function readPaymentMethodList(
  body: unknown,
  report: ContractReporter,
): PaymentMethodList | undefined {
  const parsed = paymentMethodListSchema.safeParse(body);
  if (!parsed.success) {
    report({
      kind: "schema_mismatch",
      endpoint: "paymentMethodList",
      path: issuePath(parsed.error),
    });
    return undefined;
  }
  const { intent_data: intent, payment_methods_enabled: methods } = parsed.data;
  const expiresAt = intent.expires_on ? readTimestamp(intent.expires_on) : undefined;

  const payment: PaymentSummary = {
    id: intent.payment_id,
    status: readEnum(intent.status, PAYMENT_STATUSES, {
      location: "intent_data.status",
      fallback: "processing",
      report,
    }),
    amount: intent.amount,
    kind: paymentKind(intent),
    ...(intent.currency && { currency: intent.currency }),
    ...(intent.merchant_name && { merchantName: intent.merchant_name }),
    ...(intent.return_url && { returnUrl: intent.return_url }),
    ...(expiresAt && { expiresAt }),
  };
  const available = methods.map((method) => toAvailableMethod(method, report));
  return { payment, paymentMethods: mergeCardTypes(available) };
}

function paymentKind(intent: PaymentMethodListIntentDataWire): PaymentKind {
  if (intent.payment_type === "setup_mandate") return "setup";
  if (intent.payment_type === "recurring_mandate") return "recurring";
  const isSaving =
    intent.payment_type === "new_mandate" ||
    (intent.mandate_payment !== undefined && intent.mandate_payment !== null) ||
    intent.setup_future_usage === "off_session";
  return isSaving ? "payment-and-save" : "payment";
}

const SAVE_SUPPORT = {
  supported: "yes",
  partially_supported: "some-connectors",
  unsupported: "no",
} as const satisfies Record<string, AvailablePaymentMethod["saveSupport"]>;
const SAVE_SUPPORT_VALUES = Object.keys(SAVE_SUPPORT) as (keyof typeof SAVE_SUPPORT)[];

// `link_wallet` and `collect_otp` have no SDK flow yet (doc 23); they are left out on purpose.
const EXPERIENCES = {
  redirect_to_url: "redirect",
  invoke_sdk_client: "sdk",
  display_qr_code: "qr",
  one_click: "one-click",
  display_wait_screen: "wait-screen",
  invoke_payment_app: "payment-app",
  link_wallet: undefined,
  collect_otp: undefined,
} as const satisfies Record<string, PaymentExperience | undefined>;
const EXPERIENCE_VALUES = Object.keys(EXPERIENCES) as (keyof typeof EXPERIENCES)[];

function toAvailableMethod(
  method: ResponsePaymentMethodsEnabledForClientWire,
  report: ContractReporter,
): AvailablePaymentMethod {
  const isCard = method.payment_method === "card";
  const saveSupport = readEnum(method.customer_acceptance_support, SAVE_SUPPORT_VALUES, {
    location: "payment_methods_enabled.customer_acceptance_support",
    fallback: undefined,
    report,
  });
  const experience = (method.payment_experience ?? []).flatMap((value) => {
    const known = readEnum(value, EXPERIENCE_VALUES, {
      location: "payment_methods_enabled.payment_experience",
      fallback: undefined,
      report,
    });
    const mapped = known === undefined ? undefined : EXPERIENCES[known];
    return mapped === undefined ? [] : [mapped];
  });
  return {
    type: isCard ? "card" : method.payment_method_type,
    category: method.payment_method,
    saveSupport: saveSupport === undefined ? "no" : SAVE_SUPPORT[saveSupport],
    experience,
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
  const experience = new Set(cards.flatMap((card) => card.experience));
  const saveSupport = cards.every((card) => card.saveSupport === "yes")
    ? "yes"
    : cards.some((card) => card.saveSupport !== "no")
      ? "some-connectors"
      : "no";
  return [
    { ...first, saveSupport, experience: [...experience], cardNetworks: [...networks] },
    ...others,
  ];
}
