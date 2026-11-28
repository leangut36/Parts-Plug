# Stripe sandbox checkout

This function accepts only Stripe test keys and serves one explicitly allowlisted test listing per checkout. The price and recipient come from the database. A Stripe Connect destination charge applies a 10% fee rounded to the nearest cent. A transfer into the connected Stripe balance is separate from a bank payout.

Apply the repository migrations in a test environment and configure the function secrets MARKETPLACE_STRIPE_TEST_KEY, MARKETPLACE_STRIPE_TEST_WEBHOOK_SECRET and MARKETPLACE_STRIPE_TEST_RETURN_URL. The return URL must be the exact HTTPS storefront page without a query or fragment. Deploy with gateway JWT verification disabled. Browser requests are authenticated inside the function. Stripe webhooks require a valid Stripe signature.

Subscribe the sandbox Stripe endpoint to checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.expired and charge.refunded. Add an explicitly test-only listing to sandbox_checkout_listings and map it to a test seller account with active recipient transfers. As a different signed-in user, open the storefront with ?sandboxCheckout=1 and check out that listing using Stripe test card details. Look in Orders for webhook-confirmed fulfillment.

An open reservation blocks competing buyers. Stripe can confirm expiration or successful payment through the webhook. If session creation fails before Stripe creates a session, verify the absence of a payable session before releasing the reservation. Sandbox fulfillment leaves the marketplace sold flag unchanged. Sandbox orders cannot publish verified reviews.

For a full sandbox refund issued in Stripe, confirm the transfer reversal and application fee refund settings there. The webhook reflects a fully refunded charge in Orders. Partial refunds and bank payouts are outside this flow.
