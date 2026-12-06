import type { ClientPaymentMethodsListWire } from "@hyperswitch/wire";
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
import { forWire, issuePath, readEnum } from "./tolerant.js";

// E1 `GET /payments/{payment_id}/client` (doc 10 §E1). Reads only the fields the SDK uses;
// unknown fields are dropped and unknown enum values fall back (doc 28 §3).

/** The E1 fields the SDK reads (doc 10 §E1). Everything else in the response is ignored. */
export interface PaymentMethodListWireSubset {
  readonly payment_methods_enabled: readonly {
    readonly payment_method: string;
    readonly payment_method_type: string;
    readonly card_networks?: readonly string[] | null | undefined;
    readonly bank_names?: readonly string[] | null | undefined;
    readonly payment_experience?: readonly string[] | null | undefined;
    readonly customer_acceptance_support: string;
  }[];
  readonly intent_data: {
    readonly payment_id: string;
    readonly status: string;
    readonly amount: number;
    readonly currency?: string | null | undefined;
    readonly merchant_name?: string | null | undefined;
    readonly return_url?: string | null | undefined;
    readonly expires_on?: string | null | undefined;
    readonly setup_future_usage?: string | null | undefined;
    readonly payment_type?: string | null | undefined;
    readonly mandate_payment?: unknown;
  };
}

const methodSchema = z.object({
  payment_method: z.string(),
  payment_method_type: z.string(),
  card_networks: z.array(z.string()).nullish(),
  bank_names: z.array(z.string()).nullish(),
  payment_experience: z.array(z.string()).nullish(),
  customer_acceptance_support: z.string(),
});

/** E1 reader schema; also exported into `contract-manifest.json`. */
export const paymentMethodListSchema: z.ZodType<PaymentMethodListWireSubset> =
  forWire<ClientPaymentMethodsListWire>()(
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
  ) satisfies z.ZodType<PaymentMethodListWireSubset>;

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

function toAvailableMethod(
  method: PaymentMethodListWireSubset["payment_methods_enabled"][number],
  report: ContractReporter,
): AvailablePaymentMethod {
  const isCard = method.payment_method === "card";
  const canSave = readEnum(method.customer_acceptance_support, objectKeys(CAN_SAVE), {
    location: "payment_methods_enabled.customer_acceptance_support",
    fallback: undefined,
    report,
  });
  const experience = (method.payment_experience ?? []).flatMap((value) => {
    const known = readEnum(value, objectKeys(EXPERIENCES), {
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
    canSave: canSave === undefined ? "no" : CAN_SAVE[canSave],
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
  const canSave = cards.every((card) => card.canSave === "yes")
    ? "yes"
    : cards.some((card) => card.canSave !== "no")
      ? "some-connectors"
      : "no";
  return [{ ...first, canSave, cardNetworks: [...networks] }, ...others];
}

function objectKeys<Key extends string>(record: Readonly<Record<Key, unknown>>): Key[] {
  return Object.keys(record) as Key[];
}
