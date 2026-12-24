# BEKA SHOP

Thai game top-up catalog with manual order confirmation through LINE OA. A sign-in identity matching the SHOP_OWNER secret controls prices and order status. All products and prices are samples until an owner publishes offers. Only explicitly enabled games appear once offers are published. Customer payment verification is manual. Fulfilment defaults to manual until the partner API is enabled. New orders require an authenticated Site account. Older device-only orders remain available through the original device history.

Store settings and orders use D1 binding DB with the SQL migration under drizzle. Quick order history shows the 200 most recent records. The dashboard uses paginated search. Catalog data is in app/catalog.ts. The LINE fallback and initial ID are in app/page.tsx and app/catalog.ts.

Run npm run dev for local development after preparing the database. Use npm run build for production. The app uses the Kanit and Nunito fonts and accompanying OFL licenses. Game icons come from the corresponding App Store listings and identify each product. Names and game marks belong to their respective publishers.

## wePAY partner mode

This version intentionally defaults to disabled. Owner pricing is independent of the partner denomination. The imported product snapshot is from the public comp_export.php?json feed. The storefront lists only products available at import plus manual games. Admin availability checks compare reference rules, current service status, servers and original item descriptions against the reviewed snapshot. A changed or unavailable product stops submission before charging. New denominations or reference formats require a reviewed catalog update. Confirm the meaning of the secondary code with the provider for HEARTOPIA before selling it.

1. Keep the site private while reviewing prices, service codes, game references and permissions. Orders created in demo mode cannot trigger a purchase. In owner settings, load the wePAY packages, check availability and assign sale prices before opening each game. Manually entered rows never trigger provider purchases.
2. Configure WEPAY_USERNAME and WEPAY_PASSWORD_HASH as server secrets using the partner's prescribed hash format. Treat both as credentials. Leave WEPAY_LIVE unset during testing. Use the balance check from the owner panel. Confirm with the partner that your account has gtopup permission and supports the hosting network. Response 20005 means the source IP has not been allowed.
3. Private access blocks the partner callback. Arrange public access to the callback before activating real credit. The fixed production callback is https://beka-shop.workspace-713231.chatgpt.site/api/wepay/callback and must be updated when changing the host. Confirm provider reachability and permissions before explicitly setting WEPAY_LIVE to enabled and redeploying. Do not expose shop credentials or hand out owner access.
4. Verify customer funds independently before confirming the order. On the owner order screen check the player, region and service denomination. Confirming spends real partner credit. Acknowledgement is only pending. A notification triggers an authenticated get_output inquiry. Only verified matching references can finish the order. Admin can recheck via transaction number even when callback delivery is delayed.
5. Never resend an uncertain purchase. If the initial response was lost, match the reference in provider history, then use the original transaction number to reconcile. A provider credit reversal is not a refund to the buyer. Handle refunds separately.

Run node tests/wepay.cjs for in-memory tests with a fully mocked provider.

## Approved IPv4 routing

Open /?wepay=1 as the owner. Saving an approved IP selects the relay for authenticated provider requests, even when the hostname is still blank. Direct credential fallback is blocked. For this mode keep the wePAY username and password hash on the PHP host only. The Site secret BEKA_RELAY_SIGNING_KEY contains a base64 PKCS#8 Ed25519 private key matching the public verification key in the BEKA-wePAY-Relay.zip distribution. Rotate the keys together. The HTTPS host must serve /beka-wepay.php and use the approved public IPv4 for outbound requests. Test the IP and balance before enabling anything further. The relay checks IPv4 via api.ipify.org and forwards authenticated requests only to the partner. A successful test is a point-in-time status. Real fulfilment additionally requires a reachable callback, partner permissions, verified products and prices, WEPAY_LIVE set to enabled on the Site, and allow_topup set to true in the private PHP config. Keep both switches off during setup.

## Accounts and administration

Use /account for personal order history, profile, and saved player IDs (one per game). Sign-in and sign-out use the hosted ChatGPT identity. A signed-in visitor gets an automatically created member record on first load. Records are keyed by the Site user ID, never by nickname or the editable form. The email shown on the account comes from the signed-in request. Game IDs can be forgotten without changing orders. A saved ID still needs review when placing an order.

Use /admin for store metrics, all orders, member search and purchase suspension, product settings and wePAY controls. Only the authenticated SHOP_OWNER may administer the store. Purchase suspension blocks new orders, preserves access to old orders and keeps support available. Counts include samples except the fulfilled count and monetary totals, which include only completed non-demo orders. Shop access policy and partner activation are independent of membership. The migration in drizzle/0002_members.sql appends tables and indexes without replacing the order or partner data.

Run node tests/wepay.cjs for isolated multi-user, sales, filtering, member permissions and provider tests.
