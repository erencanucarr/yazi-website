"""Interactive Yazi UI previews for the feature cards.

Each constant is the inner demo component only: the card grid, backdrop, icon
and copy around it belong to the page. The demos need no JavaScript. Every
fragment is a native radio group, so Tab reaches it, arrow keys move the
selection, and the checked row draws its own state.
"""

__all__ = ("HISTORY", "ENDPOINTS", "ACP")


def _icon(body: str, cls: str = "preview-icon", size: int = 16) -> str:
    """One 16px-grid line icon, drawn the way the Yazi client draws them."""
    return (
        f'<svg class="{cls}" width="{size}" height="{size}" viewBox="0 0 16 16" '
        'fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" '
        f'stroke-linejoin="round" aria-hidden="true">{body}</svg>'
    )


_CHECK = _icon('<path d="M3.5 8.5l3 3 6-7"/>')
_FOLDER = _icon(
    '<path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h3L8 4.5h4.5A1.5 1.5 0 0 1 14 6v5.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5z"/>'
)
_CLOUD = _icon('<path d="M4.5 12.5a3 3 0 0 1-.4-6A4 4 0 0 1 11.8 6a3.25 3.25 0 0 1 .2 6.5z"/>')
_LAPTOP = _icon('<rect x="3" y="3" width="10" height="7" rx="1"/><path d="M1.5 12.5h13"/>')
_FILTER = _icon('<path d="M2.5 4h11M4.5 8h7M6.5 12h3"/>', size=14)
_BACK = _icon('<path d="M13 8H3M7 4 3 8l4 4"/>', size=14)
_GEAR = _icon(
    '<path d="M6.8 1.9h2.4l.35 1.65 1.3.76 1.65-.5 1.2 2.08-1.25 1.16v1.5l1.25 1.16-1.2 2.08-1.65-.5-1.3.76-.35 1.65H6.8l-.35-1.65-1.3-.76-1.65.5-1.2-2.08 1.25-1.16v-1.5L2.3 5.89l1.2-2.08 1.65.5 1.3-.76z"/><circle cx="8" cy="8" r="2"/>'
)

# Agent marks. Yazi is the layered wing; the rest are the simplest marks that
# stay recognisable at 18px without shipping anyone else's artwork.
_AGENT_YAZI = _icon(
    '<path d="M2.2 10.8 9.4 3.2l2.2.4-7.2 7.6z" fill="currentColor" stroke="none"/>'
    '<path d="M4.4 12.8 12 4.9l2.1.4-7.6 7.9z" fill="currentColor" stroke="none"/>'
    '<path d="M7 14.2 13.4 7.3l1.5.3-6.4 6.9z" fill="currentColor" stroke="none"/>',
    cls="preview-agent__mark",
    size=18,
)
_AGENT_CLAUDE = _icon(
    '<path stroke-width="1.6" d="M8 2.1v11.8M2.9 5.1l10.2 5.8M13.1 5.1 2.9 10.9"/>',
    cls="preview-agent__mark",
    size=18,
)
_AGENT_CODEX = _icon(
    '<path d="M8 1.9 13.2 4.9v6.2L8 14.1 2.8 11.1V4.9z"/><path d="M8 4.7l3 1.7v3.2L8 11.3 5 9.6V6.4z"/>',
    cls="preview-agent__mark",
    size=18,
)
_AGENT_OPENCODE = _icon(
    '<rect x="2.2" y="2.4" width="11.6" height="11.2" rx="3"/><path d="m6.5 6-2 2 2 2M9.5 6l2 2-2 2"/>',
    cls="preview-agent__mark",
    size=18,
)


HISTORY = f"""
<div class="preview-panel preview-panel--history" role="radiogroup" aria-label="Conversations">
  <div class="preview-sec">
    <span class="preview-sec__label">Workspaces</span>
    {_FILTER}
  </div>
  <div class="preview-ws">
    {_FOLDER}
    <span class="preview-ws__name">yazi-website</span>
  </div>
  <label class="preview-row preview-row--session">
    <input class="preview-radio" type="radio" name="preview-history" value="landing" checked />
    <span class="preview-row__body">
      <span class="preview-seat" aria-hidden="true"><span class="preview-spin"></span></span>
      <span class="preview-row__name">Landing page polish</span>
      <span class="preview-trail"><span class="preview-time">2m</span></span>
      <span class="preview-check" aria-hidden="true">{_CHECK}</span>
    </span>
  </label>
  <label class="preview-row preview-row--session">
    <input class="preview-radio" type="radio" name="preview-history" value="hero" />
    <span class="preview-row__body">
      <span class="preview-seat" aria-hidden="true"><span class="preview-dot"></span></span>
      <span class="preview-row__name">Hero backdrop tuning</span>
      <span class="preview-trail"><span class="preview-time">18m</span></span>
      <span class="preview-check" aria-hidden="true">{_CHECK}</span>
    </span>
  </label>
  <label class="preview-row preview-row--session">
    <input class="preview-radio" type="radio" name="preview-history" value="install" />
    <span class="preview-row__body">
      <span class="preview-seat" aria-hidden="true"><span class="preview-dot"></span></span>
      <span class="preview-row__name">Install page copy</span>
      <span class="preview-trail"><span class="preview-time">1h</span></span>
      <span class="preview-check" aria-hidden="true">{_CHECK}</span>
    </span>
  </label>
  <div class="preview-ws">
    {_FOLDER}
    <span class="preview-ws__name">yazi</span>
  </div>
  <label class="preview-row preview-row--session">
    <input class="preview-radio" type="radio" name="preview-history" value="endpoint" />
    <span class="preview-row__body">
      <span class="preview-seat" aria-hidden="true"><span class="preview-wait"></span></span>
      <span class="preview-row__name">Endpoint menu states</span>
      <span class="preview-sdot" aria-hidden="true"></span>
      <span class="preview-tray" aria-hidden="true"><i class="preview-tray__dot"></i><i class="preview-tray__dot preview-tray__run"></i></span>
      <span class="preview-trail"><span class="preview-time">3h</span></span>
      <span class="preview-check" aria-hidden="true">{_CHECK}</span>
    </span>
  </label>
  <label class="preview-row preview-row--session">
    <input class="preview-radio" type="radio" name="preview-history" value="acp" />
    <span class="preview-row__body">
      <span class="preview-seat" aria-hidden="true"><span class="preview-dot"></span></span>
      <span class="preview-row__name">ACP adapter options</span>
      <span class="preview-trail">{_CLOUD}<span class="preview-time">5h</span></span>
      <span class="preview-check" aria-hidden="true">{_CHECK}</span>
    </span>
  </label>
</div>
"""


ENDPOINTS = f"""
<div class="preview-panel preview-panel--endpoints" role="radiogroup" aria-label="Endpoint">
  <div class="preview-ph">Run on</div>
  <div class="preview-ph preview-ph--folder">yazi-website · ~/Sources/yazi-website</div>
  <label class="preview-row preview-row--menu">
    <input class="preview-radio" type="radio" name="preview-endpoint" value="local" checked />
    <span class="preview-row__body">
      {_LAPTOP}
      <span class="preview-row__name">This computer</span>
      <span class="preview-row__meta">local</span>
      <span class="preview-check" aria-hidden="true">{_CHECK}</span>
    </span>
  </label>
  <label class="preview-row preview-row--menu">
    <input class="preview-radio" type="radio" name="preview-endpoint" value="staging" />
    <span class="preview-row__body">
      {_CLOUD}
      <span class="preview-row__name">staging</span>
      <span class="preview-tag">default</span>
      <span class="preview-row__meta">ssh · dev@staging</span>
      <span class="preview-check" aria-hidden="true">{_CHECK}</span>
    </span>
  </label>
  <label class="preview-row preview-row--menu">
    <input class="preview-radio" type="radio" name="preview-endpoint" value="mac-studio" />
    <span class="preview-row__body">
      {_CLOUD}
      <span class="preview-row__name">mac-studio</span>
      <span class="preview-progress">
        <span class="preview-bar" aria-hidden="true"><span class="preview-bar__fill" style="width: 64%"></span></span>
        <span>64%</span>
      </span>
      <span class="preview-check" aria-hidden="true">{_CHECK}</span>
    </span>
  </label>
  <label class="preview-row preview-row--menu">
    <input class="preview-radio" type="radio" name="preview-endpoint" value="buildbox" />
    <span class="preview-row__body">
      {_CLOUD}
      <span class="preview-row__name">buildbox</span>
      <span class="preview-row__meta preview-row__meta--bad">ssh · offline</span>
      <span class="preview-check" aria-hidden="true">{_CHECK}</span>
    </span>
  </label>
  <div class="preview-sep" aria-hidden="true"></div>
  <div class="preview-action" aria-hidden="true">
    {_GEAR}
    <span class="preview-action__label">Manage endpoints…</span>
  </div>
</div>
"""


ACP = f"""
<div class="preview-panel preview-panel--acp" role="radiogroup" aria-label="Agent">
  <div class="preview-ph preview-ph--head" aria-hidden="true">
    {_BACK}
    <span>Agent</span>
  </div>
  <label class="preview-row preview-row--agent">
    <input class="preview-radio" type="radio" name="preview-acp" value="yazi" checked />
    <span class="preview-row__body">
      <span class="preview-agent">{_AGENT_YAZI}</span>
      <span class="preview-agent__text">
        <span class="preview-agent__name">Yazi</span>
        <span class="preview-agent__sub">Turns run on yazi models</span>
      </span>
      <span class="preview-check" aria-hidden="true">{_CHECK}</span>
    </span>
  </label>
  <label class="preview-row preview-row--agent">
    <input class="preview-radio" type="radio" name="preview-acp" value="claude" />
    <span class="preview-row__body">
      <span class="preview-agent">{_AGENT_CLAUDE}</span>
      <span class="preview-agent__text">
        <span class="preview-agent__name">Claude Code</span>
        <span class="preview-agent__sub">Claude permissions · Sonnet 4.5</span>
      </span>
      <span class="preview-check" aria-hidden="true">{_CHECK}</span>
    </span>
  </label>
  <label class="preview-row preview-row--agent">
    <input class="preview-radio" type="radio" name="preview-acp" value="codex" />
    <span class="preview-row__body">
      <span class="preview-agent">{_AGENT_CODEX}</span>
      <span class="preview-agent__text">
        <span class="preview-agent__name">Codex</span>
        <span class="preview-agent__sub">Codex permissions · GPT-5.1 Codex</span>
      </span>
      <span class="preview-check" aria-hidden="true">{_CHECK}</span>
    </span>
  </label>
  <label class="preview-row preview-row--agent">
    <input class="preview-radio" type="radio" name="preview-acp" value="opencode" />
    <span class="preview-row__body">
      <span class="preview-agent">{_AGENT_OPENCODE}</span>
      <span class="preview-agent__text">
        <span class="preview-agent__name">OpenCode</span>
        <span class="preview-agent__sub">OpenCode permissions · Grok Code Fast</span>
      </span>
      <span class="preview-check" aria-hidden="true">{_CHECK}</span>
    </span>
  </label>
</div>
"""
