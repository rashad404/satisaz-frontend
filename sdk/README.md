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

## One Aysel React experience

Edit the source in sdk/aysel here. Sayt and Ureb use separate React versions, so each app compiles the same source with its own React. Run npm run aysel:sync here to update both apps, including already running dev servers. Run npm run aysel:check to catch drift. Each app also refreshes its copy on npm run dev in this workspace. Include the generated files and aysel-sdk.json with each consumer release. Independent checkouts verify their saved hashes before building. Live sites receive changes on their next deployment.

For another React app, import install from sdk/aysel/install.mjs in its build tooling and call install(absoluteAppRoot, 'src/aysel'). This writes the React files, CSS module, public audio worklet, portrait and manifest. Use a dedicated component directory. Pass true as the third argument to check without writing. Register the app in the install script's workspace list for coordinated updates.

- Use one useAyselAssistant session per conversation and pass it to AyselAssistant, AyselConversation and useAyselVoice. The SDK owns draft, keyboard and microphone modes, message rendering, pending turns, privacy masking, recording, playback, cancellation and the listening, waiting and speaking indicators.
- Put AyselAssistant inside AyselDock with a localized drag label. Use a data-living ancestor for keyboard handling. Supply product menu actions, labels, theme classes and onSend(text, spoken). Render AyselConversation in the workspace or above the composer. Add product-specific links and actions with afterTurn. Use session.run, history and complete for bounded editor exchanges. A host with its own persisted transcript and live team updates can supply the same session state through its setters.
- Supply transcribe(body, signal) returning text and speech(id, locale, signal) returning a Blob through the transport. The SDK handles the worklet, silence, auto-send, aborts and audio cleanup. Use voice.playWithView before applying a spoken action. For a standalone field, use useAyselRecorder. Never implement another recorder, player or message list in the host.
- Keep authentication, knowledge scope, action validation, confirmation and persistence in the product adapter. The SDK has no network credentials. The Satis relay and standard browser adapter remain separate from React rendering.

Wrap the voice signal, conversation and dock in AyselPanel for opt-in minimization. Keep session and voice hooks in the parent. Pass voice, portrait, localized minimizeLabel and restoreLabel, and a stable preference name. defaultExpanded applies until the first explicit choice. Position with --aysel-launcher-right and --aysel-launcher-bottom. Check the panel is still visible before playing delayed replies.

For a draggable composer without a separate voice area, pass a panel object to AyselDock instead. Supply preference, voice, minimizeLabel and restoreLabel. Use enabled to keep dedicated chat and landing views open without resetting the saved preference. onMinimize can dismiss an expanded transcript. The shared player suppresses late speech while minimized. Keep the session above the dock.

AyselSupport is the shared floating UI for secondary pages. It starts minimized and uses AyselPanel, AyselDock, session history and voice. Supply the product help transport, localized labels, locale, language index and preference key. Use openRequest to open from page buttons. Only render approved product destinations in afterTurn. Do not include private paths or account IDs in the request.
