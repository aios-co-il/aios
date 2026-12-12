import { HttpError } from "./http.ts";
import type { PaymentClient, SumitCredentials } from "./lookups.ts";

/** What the payment page charges and how long it stays open. */
export type PaymentDetails = {
  description: string;
  amount: number;
  sendEmail: boolean;
  expirationDays: number;
};

/** The created page's address and Sumit's id for it. */
export type PaymentPage = { paymentUrl: string; sumitPaymentId: string | null };

/** Asks Sumit for a payment page; 400 with Sumit's message when it refuses. */
export async function createPaymentPage(
  credentials: SumitCredentials,
  client: PaymentClient,
  details: PaymentDetails,
): Promise<PaymentPage> {
  const sumitResponse = await fetch(
    "https://api.sumit.co.il/billing/payments/paymentpage/",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(paymentPagePayload(credentials, client, details)),
    },
  );

  const sumitResult = await sumitResponse.json();

  if (
    !sumitResponse.ok ||
    sumitResult.Status === "Error" ||
    !sumitResult.Data?.PaymentPageUrl
  ) {
    const errorMessage =
      sumitResult.UserErrorMessage ||
      sumitResult.TechnicalErrorDetails ||
      "Unknown Sumit API error";
    console.error("Sumit API error:", errorMessage);
    throw new HttpError(400, `Sumit API error: ${errorMessage}`);
  }

  return {
    paymentUrl: sumitResult.Data.PaymentPageUrl,
    sumitPaymentId: sumitResult.Data.PaymentPageID?.toString() || null,
  };
}

/** Sumit's payment-page request: one item, up to 12 payments, in Hebrew and shekels. */
function paymentPagePayload(
  { apiKey, companyId }: SumitCredentials,
  client: PaymentClient,
  details: PaymentDetails,
) {
  return {
    CompanyID: companyId,
    APIKey: apiKey,
    Credentials: {
      CompanyID: parseInt(companyId),
      APIKey: apiKey,
    },
    Customer: {
      Name: client.contact_name || client.name,
      EmailAddress: client.email || "",
      Phone: client.phone || "",
    },
    Items: [
      {
        Description: details.description,
        UnitPrice: details.amount,
        Quantity: 1,
      },
    ],
    SendEmail: details.sendEmail,
    MaxNumberOfPayments: 12,
    ExpirationDays: details.expirationDays,
    Language: "he",
    Currency: "ILS",
  };
}
