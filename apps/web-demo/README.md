# DLA-Meet host app demo

This small Node host application shows the link-free embed flow inside an existing course page. It uses only Node.js built-ins and serves the custom element from the DLA-Meet app.

## Run locally

1. Start the DLA-Meet app in the repository root with `npm run dev` and confirm `http://localhost:3000` is available. The local development demo API is enabled by default.
2. In another terminal, run `npm --prefix apps/web-demo run dev`.
3. Open `http://localhost:4173`, enter a display name, and join the class. The host server requests the short-lived demo room token and mounts `<dla-meet-room>` in the page.

Set `DLA_MEET_SERVER_URL` when DLA-Meet runs at a different address. The host server keeps token creation server-side; organization API keys are never sent to the browser. The local demo route is for development only. For production integrations, the LMS backend should call `POST /v1/rooms/token` with its organization API key, then pass the short-lived `join_token` to the browser.

The embedded room relays `dla:participant-joined`, `dla:material-uploaded`, and `dla:session-ended` as DOM events and only accepts iframe messages from its configured DLA-Meet origin.
