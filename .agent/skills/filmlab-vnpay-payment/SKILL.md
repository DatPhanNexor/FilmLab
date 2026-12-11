---
name: filmlab-vnpay-payment
description: Implement VNPay Sandbox v2.1.0 payment gateway in FilmLab Payment Service with HMAC-SHA512 signatures, idempotent IPN webhook, Return URL verification, Kafka event emission, and Sandbox labeling.
---
# FilmLab VNPay Sandbox v2.1.0 Standard
1. **Signed Checkout URL**: Sort ASCII query parameters (np_Version=2.1.0, np_Command=pay, np_TmnCode, np_Amount = VND * 100, np_CurrCode=VND, np_TxnRef, np_OrderInfo, np_OrderType, np_Locale, np_ReturnUrl, np_IpAddr, np_CreateDate in GMT+7) and sign with HMAC-SHA512 using VNP_HASH_SECRET from env.
2. **IPN Webhook & Idempotency**:
   - GET /payments/vnpay/ipn: Timing-safe HMAC-SHA512 verification, verify np_TxnRef & exact amount, return RspCode: '02' if already paid, mark PAID atomically + publish payment.completed to **Kafka**, return RspCode: '00'.
   - Return URL is for UI display only; never settle orders without IPN or querydr verification.
3. **Reconciliation & Honesty**: Track gross amount, platform commission fee, lab net payout, and refund state. Never hardcode secrets; always label UI/API explicitly as VNPay Sandbox / Mock Mode.
