/* DLA-Meet framework-agnostic embed SDK — MIT License */
(() => {
  class DlaMeetRoom extends HTMLElement {
    static get observedAttributes() { return ["server-url", "token", "theme"]; }
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      this.shadowRoot.innerHTML = `<style>:host{display:block;width:100%;height:100%;min-height:480px;position:relative}iframe{width:100%;height:100%;border:0;border-radius:16px;background:#11130f;color-scheme:dark}</style><iframe title="DLA-Meet room" allow="camera; microphone; display-capture; fullscreen; autoplay"></iframe>`;
      this.iframe = this.shadowRoot.querySelector("iframe");
      this.targetOrigin = window.location.origin;
      this.onMessage = this.onMessage.bind(this);
    }
    connectedCallback() {
      this.load(); window.addEventListener("message", this.onMessage);
      this.dispatchEvent(new CustomEvent("dla:ready", { bubbles: true, composed: true }));
    }
    disconnectedCallback() { window.removeEventListener("message", this.onMessage); }
    attributeChangedCallback() { if (this.isConnected) this.load(); }
    load() {
      const server = (this.getAttribute("server-url") || window.location.origin).replace(/\/$/, "");
      this.targetOrigin = new URL(server, window.location.href).origin;
      const token = this.getAttribute("token") || "";
      this.iframe.src = `${server}/embed${token ? `#token=${encodeURIComponent(token)}` : ""}`;
      this.iframe.onload = () => this.iframe.contentWindow?.postMessage({ type: "dla:join", token: this.getAttribute("token"), theme: this.getAttribute("theme") || "dark" }, this.targetOrigin);
    }
    onMessage(event) {
      if (event.source !== this.iframe.contentWindow || event.origin !== this.targetOrigin) return;
      if (["dla:session-ended", "dla:material-uploaded", "dla:participant-joined"].includes(event.data?.type)) {
        this.dispatchEvent(new CustomEvent(event.data.type, { detail: event.data.detail, bubbles: true, composed: true }));
      }
    }
    get token() { return this.getAttribute("token") || ""; }
    set token(value) { this.setAttribute("token", value); }
    leave() { this.iframe.contentWindow?.postMessage({ type: "dla:leave" }, this.targetOrigin); }
  }
  if (!customElements.get("dla-meet-room")) customElements.define("dla-meet-room", DlaMeetRoom);
})();
