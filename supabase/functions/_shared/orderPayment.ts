// Completes a one-off Razorpay payment. The checkout page and the webhook both
// call this; the database makes sure the payment only counts once.
// Throws when nothing was saved, so the webhook can ask Razorpay to retry.
// deno-lint-ignore no-explicit-any
export async function completeOrderPayment(admin: any, orderId: string, paymentId: string): Promise<{ known: boolean }> {
  const { data, error } = await admin.rpc("complete_order_payment", { _order_id: orderId, _payment_id: paymentId });
  if (error) throw new Error(`complete_order_payment: ${error.message}`);

  if (data.duplicate) {
    console.error("Offer was already paid by another order; this payment needs a refund", { orderId, paymentId });
  }

  if (data.fulfilled) {
    const offer = data.offer;
    const grant = Number(offer.scans ?? 0);
    const bonusAfter: number | null = data.bonus_scans ?? null;
    const rupees = (Number(offer.amount_paise) || 0) / 100;
    const { error: notifyErr } = await admin.from("user_notifications").insert({
      user_id: offer.user_id,
      type: "custom_offer_paid",
      severity: "success",
      title: grant > 0 ? "Payment received — extra resume checks added" : "Payment received",
      body: `Your payment of ₹${rupees.toLocaleString("en-IN")} for "${offer.title}" was successful.${grant > 0 ? ` ${grant} extra resume check${grant === 1 ? "" : "s"} added.` : ""}${bonusAfter !== null ? ` You now have ${bonusAfter} extra resume check${bonusAfter === 1 ? "" : "s"}.` : ""}`,
      cta_label: "Go to dashboard",
      cta_url: "/dashboard",
      metadata: { offer_id: offer.id, payment_id: paymentId, scans: grant, bonus_scans: bonusAfter },
    });
    if (notifyErr) console.error("payment notification failed", notifyErr);
  }

  return { known: data.known };
}
