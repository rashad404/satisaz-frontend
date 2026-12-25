# Integrate a site with Satis live guidance

Satis hosts the inbox, operator authentication, approval controls and browser SDK. The website owns its components, language, account access, model adapter, prices and checkout. The same components run on its customer page and its separate agent route. A second site can use its own property, shop or booking components.

## Register a workspace

Use a dedicated active Satis tenant. Sayt's built-in registration is reserved. Copy [property.json](example/property.json). Replace the name, assistant name, HTTPS frame URL, public component labels, reversible action IDs and target labels. Only use semantic keys. Do not register payment, purchase confirmation, destructive edits, credentials or executable strings. The frame must allow only the exact Satis origin in its frame-ancestors policy. Configure the same origin in agentView.

Provision a private random key of at least 32 bytes encoded as base64 on both servers, mode 0600. Run the following as the Satis service account from the Laravel backend. The tenant ID below is an example. Registration replaces the previous manifest, so retain its original for rollback.

```sh
php artisan workspace:register 12 /private/property.json --key-file=/private/property.key
```

The registration is stored under Laravel private storage. The key is encrypted and stays off the client. Use separate keys across tenants. Changing the key changes the derived conversation identity. Restore the previous registration to restore access. Verify the registered frame URL and remove the registration file to disable the custom integration.

## Server connection

Import createRelay from [server.mjs](server.mjs) on a Node server. Configure api as the Satis API origin, tenant as an integer and key from private storage. Bind your own same-origin POST endpoint to relay(identity, body). Establish identity from the authenticated site session or an opaque anonymous server cookie. Check Origin and CSRF. Never accept identity or a model answer from the request body. The relay checks the allowed browser actions and signs its own requests. The optional answer callback receives the current question and verified identity. Return reviewed text from the website's supported model or leave it unset for staff-only assistance. Supply only the registered product facts to that model.

## Browser and agent views

Serve the matching files from public/sdk on your origin or import them from an allowed Satis origin. Import install from standard.mjs. Pass a mount element, endpoint, components, named element getters in targets, and current returning component, step and optional selection. Use registered IDs only. Map each component to its local navigation function. A standard integration can expose existing pages and point to their controls. Optionally pass onActivity for first-party activity, speech for voice playback and transcribe for an editable microphone transcript. These site adapters own permissions and vendor settings.

Advanced integration passes named reversible actions and uses agentView on the registered iframe route to render the site's components from the same state. Publish only display state. Do not load customer sessions, bearer credentials, raw form or payment fields in the agent route. The SDK checks peer window and origin. Staff must take over before invoking an action. The website acknowledges accepted or rejected commands. Older state, expired commands and release invalidate control. The standard adapter polls only during the active page session. Connect the site's existing conversation archive for cross-device history.

## Local property example

Use an isolated local tenant and register [the example](example/property.json) with the local Satis API. Export SATIS_TENANT and SATIS_KEY_FILE for that same tenant, then run the sample from the Satis frontend.

```sh
node sdk/example/site.mjs
```

Visit http://127.0.0.1:3188/ and open Mina. Send a test message. Open the matching Satis tenant inbox on port 3113, select the chat and take over. Open apartment details, point to the price and select Next property. The illustrated properties are sample data. No model or booking provider is configured in this example. Its cookie store is in memory and its HTTP host is loopback only.

## Checks

Run node --test tests/workspace-sdk.test.mjs from the frontend and the workspace-onboarding.php integration test in the guarded local Laravel test runner. Keep the Sayt SDK bundle byte-identical to public/sdk/v1.mjs. Version breaking changes under a new filename. Update the site and workspace together.

### Direct controls in the embedded screen

Use the same components for visitors and operators. The third argument of the agentView callback provides controls for the current revision. Bind them on every update. See the [property example](example/site.mjs).

- Use `controls.enabled` for editable controls. Call `controls.open(componentId)` for navigation and `controls.invoke(actionId)` for a registered reversible action.
- For a non-sensitive draft, debounce the operator input and call `controls.invoke(actionId, text)`. Text must be nonblank and at most 220 characters. The corresponding customer action receives the text and must validate it for that field. Register a separate clear action if needed. Never publish the customer's input in the panel.
- In target selection mode, `controls.pointing` is true. Call the second callback argument with a visible target ID. The operator can then choose an arrow, a highlight or a tip in the inbox.
- A true return value means the frame requested an action. Wait for the customer acknowledgement before showing success. Refresh controls on each state update and close the bridge when the view unmounts.
