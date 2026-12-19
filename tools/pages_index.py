from pages_install import INSTALL_CMD, snippet
from previews import ACP, ENDPOINTS, HISTORY


# The links and previews share IDs, including the original #cache deep link.
TOOLS = (
    ("code-index", "Code index", "M8 5 2 12l6 7m8-14 6 7-6 7m-2-16-4 18"),
    ("gates", "Completion gates", "M21 12a9 9 0 1 1-6-8.5M8 11l4 4L22 4"),
    ("sandbox", "Sandbox", "M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM9 11l2 2 4-4"),
    ("cache", "Prompt cache", "M4 7a8.5 8.5 0 0 1 15-1l2 3m0-6v6h-6M20 17a8.5 8.5 0 0 1-15 1l-2-3m0 6v-6h6"),
    ("surfaces-qr", "Phone pairing", "M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2ZM10 18h4"),
    ("nix", "Nix packages", "M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5"),
    ("plugins", "Plugins", "M8 3v5m8-5v5m-11 0h14v4a7 7 0 0 1-14 0ZM12 19v3"),
)
TOOL_TABS = "\n".join(
    f'''          <button class="tool-tab" id="tab-{key}" type="button" data-tool-tab aria-controls="{key}">
            <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="{path}"/></svg>
            {label}
          </button>'''
    for key, label, path in TOOLS
)

INDEX = rf"""
  <section class="hero" id="top">
    <div class="sky" aria-hidden="true"></div>
    <div class="wrap hero__frame">
      <div class="orbit" data-orbit aria-hidden="true"></div>
      <div class="hero__copy">
        <h1 class="hero__title" data-split>
          <span class="line">Beyond the</span>
          <span class="line">context window.</span>
        </h1>
        <p class="hero__lede">Yazi is an AI coding agent built for long-running projects that outgrow a single context window.</p>
        <div class="hero__cta">
          <a class="btn btn--primary" href="install.html" data-magnetic>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2v10m-4-4 4 4 4-4M3 13v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/></svg>
            Install Yazi
          </a>
        </div>
      </div>
      <div class="hero__rail">
        <a href="#features" class="explore">
          <svg width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="M10 3v14m-5-5 5 5 5-5"/></svg>Explore features
        </a>
        <button type="button" hidden data-orbit-toggle aria-label="Pause orbit">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path class="pause" d="M4 3h2.5v10H4zm5.5 0H12v10H9.5z"/><path class="play" d="M4 2.5 13 8l-9 5.5Z"/></svg>
        </button>
      </div>
    </div>
  </section>

  <section class="section" id="features">
    <div class="wrap">
      <header class="section__head" data-reveal>
        <h2 class="h2">Inside Yazi.</h2>
        <p class="lede">Try the controls below to explore a sample workspace.</p>
      </header>
      <div class="showcases">
        <article class="showcase" id="history" data-reveal>
          <h3 class="h3">Resume a session</h3>
          <p>Reopen a task with its full transcript and running processes, or use <code>yazi --continue</code> from the terminal.</p>
          <div class="showcase__stage">{HISTORY}</div>
        </article>
        <article class="showcase" id="acp" data-reveal>
          <h3 class="h3">Bring your own agent</h3>
          <p>Switch to Claude Code, Codex or OpenCode. Keep your existing login and use Yazi’s tools, sandbox and history.</p>
          <div class="showcase__stage">{ACP}</div>
        </article>
        <article class="showcase" id="fleet" data-reveal>
          <h3 class="h3" id="rlm">Run subagents in parallel</h3>
          <p>Each subagent has its own context, model settings and Python runtime. In the web app, every working agent puts a drone in orbit.</p>
          <div class="showcase__stage">
            <div class="fleet" data-fleet aria-hidden="true"><div class="fleet__drones"></div></div>
            <div class="fleet__controls" hidden>
              <button type="button" data-remove aria-label="Remove a subagent">−</button>
              <output aria-live="polite">4 subagents</output>
              <button type="button" data-add aria-label="Add a subagent">+</button>
            </div>
          </div>
        </article>
        <article class="showcase" id="endpoints" data-reveal>
          <h3 class="h3">Work over SSH</h3>
          <p>Move the shell, files and processes to another machine. Your credentials and history stay on your laptop.</p>
          <div class="showcase__stage">{ENDPOINTS}</div>
        </article>
      </div>
    </div>
  </section>

  <section class="section section--rule" id="mechanisms">
    <div class="wrap">
      <header class="section__head" data-reveal>
        <h2 class="h2">How it works.</h2>
        <p class="lede">Follow one task through a context reset, a conflicting save and a session review.</p>
      </header>
      <div class="showcases">
        <article class="showcase showcase--wide" id="bounded-episodes" data-reveal>
          <div>
            <h3 class="h3">Keep the original spec</h3>
            <p>Track a task with <code>/spec</code>. When the context fills up, Yazi reads your original requirements, the latest checkpoint and its evidence instead of relying on a chat summary.</p>
          </div>
          <div class="showcase__stage">
            <figure class="proof" aria-label="Example task record carried into a fresh context">
              <figcaption class="proof__title"><code class="proof__command">/spec</code> Add CSV export</figcaption>
              <dl class="proof__fields">
                <dt>Constraint</dt><dd class="proof__value">“Keep the JSON response unchanged.”</dd>
                <dt>Checkpoint</dt><dd>CSV writer implemented</dd>
                <dt>Evidence</dt><dd><code>TestJSONExport</code> <span class="proof__pass">passed</span></dd>
                <dt>Next</dt><dd>Test fields containing commas</dd>
              </dl>
            </figure>
          </div>
        </article>
        <article class="showcase" id="revisioned-state" data-reveal>
          <h3 class="h3">Protect newer work</h3>
          <p>Each save names the revision it started from. If another agent has already updated the checkpoint, Yazi rejects the stale save.</p>
          <div class="showcase__stage">
            <figure class="proof race" data-race>
              <figcaption class="proof__title">CSV export <span class="proof__revision mono">rev <b data-race-rev>7</b></span></figcaption>
              <div class="race__rows">
                <div class="race__row" data-race-row="a">
                  <span class="race__who">Agent A</span>
                  <span class="race__what">Saves from rev 7</span>
                  <span class="race__verdict" data-race-verdict>accepted</span>
                </div>
                <div class="race__row" data-race-row="b">
                  <span class="race__who">Agent B</span>
                  <span class="race__what">Still on rev 7</span>
                  <span class="race__verdict" data-race-verdict>stale</span>
                </div>
                <div class="race__row" data-race-row="b2">
                  <span class="race__who">Agent B</span>
                  <span class="race__what">Saves from rev 7</span>
                  <span class="race__verdict" data-race-verdict>rejected</span>
                </div>
              </div>
              <div class="race__foot">Agent B reloads revision 8 before retrying.</div>
            </figure>
          </div>
        </article>
        <article class="showcase" id="continual-harness" data-reveal>
          <h3 class="h3">Turn a fix into a skill</h3>
          <p>Run <code>/refine</code> to review the session. Yazi proposes edits to its skills and notes. You choose which changes to apply and can undo them later.</p>
          <div class="showcase__stage">
            <figure class="proof harness">
              <figcaption class="proof__title"><code class="proof__command">/refine</code> Proposed skill update</figcaption>
              <div class="harness__stage">
                <span class="harness__node">CSV export</span>
                <span class="harness__flow" aria-hidden="true"></span>
                <span class="harness__target mono">SKILL.md</span>
              </div>
              <div class="proof__diff">Test CSV fields with commas, double quotes and line breaks.</div>
              <div class="harness__foot"><code>/refine apply</code><code>/refine undo</code></div>
            </figure>
          </div>
        </article>
      </div>
    </div>
  </section>

  <section class="section section--rule" id="tools">
    <div class="wrap">
      <header class="section__head" data-reveal>
        <h2 class="h2">Yazi’s toolkit.</h2>
        <p class="lede">Choose a tool to see how it works on a sample project.</p>
      </header>
      <div class="toolbox" data-toolbox>
        <div class="tool-tabs" data-tool-tabs aria-label="Yazi tools" hidden>
{TOOL_TABS}
        </div>

        <article class="tool-panel" data-tool-panel id="code-index">
          <h3 class="h3">Find the right lines first</h3>
          <p class="tool-description">Yazi maps the types and functions in a file before reading the code. Only the lines it needs take up space in the context window.</p>
          <figure class="tool-screen">
            <figcaption class="tool-screen__head"><code>index</code> export/csv.go</figcaption>
            <div class="tool-row"><code><b>type</b> Options</code><span>12–18</span></div>
            <div class="tool-row"><code><b>func</b> NewWriter</code><span>20–31</span></div>
            <div class="tool-row tool-row--focus"><code><b>func</b> WriteRecord</code><span>33–57</span></div>
            <div class="tool-row"><code><b>func</b> Flush</code><span>59–66</span></div>
          </figure>
        </article>

        <article class="tool-panel" data-tool-panel id="gates">
          <h3 class="h3">Decide what counts as done</h3>
          <p class="tool-description">Set the commands that must pass before Yazi can finish. If a check fails, Yazi reads the error and tries again.</p>
          <figure class="tool-screen">
            <figcaption class="tool-screen__head">Completion checks</figcaption>
            <div class="tool-row"><code>go test ./...</code><span class="tool-ok">Passed</span></div>
            <div class="tool-row"><code>git diff --check</code><span class="tool-warn">Retry</span></div>
            <div class="tool-row"><code>git diff --check</code><span class="tool-ok">Passed</span></div>
          </figure>
        </article>

        <article class="tool-panel" data-tool-panel id="sandbox">
          <h3 class="h3">Choose what Yazi can access</h3>
          <p class="tool-description">Yazi works inside a sandbox by default. When it needs access outside the workspace, it asks for permission and remembers your choice.</p>
          <figure class="tool-screen">
            <figcaption class="tool-screen__head">Workspace permissions</figcaption>
            <div class="tool-row"><code>~/src/export</code><span class="tool-ok">Read &amp; write</span></div>
            <div class="tool-row"><code>~/</code><span>Private</span></div>
            <div class="tool-row"><code>~/.ssh</code><span class="tool-warn">Denied</span></div>
          </figure>
        </article>

        <article class="tool-panel" data-tool-panel id="cache">
          <h3 class="h3">Reuse more of the prompt</h3>
          <p class="tool-description">When project instructions change, Yazi appends an update instead of rewriting the start of the prompt. That lets the provider reuse cached work.</p>
          <figure class="tool-screen">
            <figcaption class="tool-screen__head"><code>AGENTS.md</code> Project instructions</figcaption>
            <div class="tool-row">Original instructions <span>Unchanged</span></div>
            <div class="tool-row">Conversation so far <span>Unchanged</span></div>
            <div class="tool-row tool-row--focus">New instruction <span>Appended</span></div>
            <div class="tool-note">“Run the CSV export tests before submitting.”</div>
          </figure>
        </article>

        <article class="tool-panel" data-tool-panel id="surfaces-qr">
          <h3 class="h3">Take the session with you</h3>
          <p class="tool-description">Run <code>/remote pair</code> and scan the code in your terminal. Open the same session on your phone over your local network or tailnet.</p>
          <figure class="tool-screen">
            <figcaption class="tool-screen__head"><code>/remote pair</code> Phone pairing</figcaption>
            <div class="tool-pair">
              <div class="qr" data-qr aria-hidden="true"></div>
              <div>CSV export<br /><span>Example pairing screen</span></div>
            </div>
          </figure>
        </article>

        <article class="tool-panel" data-tool-panel id="nix">
          <h3 class="h3">Use a package for one command</h3>
          <p class="tool-description">When Nix is available in the local sandbox, Yazi can run a tool in a temporary shell without installing it globally.</p>
          <figure class="tool-screen">
            <figcaption class="tool-screen__head">Find unfinished work</figcaption>
            <div class="tool-row"><code><b>$</b> nix shell nixpkgs#ripgrep -c rg TODO</code></div>
            <div class="tool-row"><code>export/csv.go:41</code></div>
            <div class="tool-row"><code>// TODO: Handle embedded quotes</code></div>
          </figure>
        </article>

        <article class="tool-panel" data-tool-panel id="plugins">
          <h3 class="h3">Build your own tools</h3>
          <p class="tool-description">Add commands, hooks and model providers with plugins. Each plugin runs in a separate process, so you can extend Yazi without rebuilding it.</p>
          <figure class="tool-screen">
            <figcaption class="tool-screen__head">Example plugin · CSV inspector</figcaption>
            <div class="tool-row">Language <code>Python</code></div>
            <div class="tool-row">Command <code>/inspect-csv</code></div>
            <div class="tool-row">Tool <code>validate_rows</code></div>
          </figure>
        </article>
      </div>
    </div>
  </section>

  <!-- ══ INSTALL ═══════════════════════════════════════════════════════ -->
  <section class="section section--rule" id="install">
    <div class="wrap">
      <div class="cta" data-reveal>
        <h2 class="cta__title">Run your first task.</h2>
        <p class="cta__note">One command on Linux or macOS. Then start <code>yazi</code> and type <code>/login</code>.</p>
        {snippet(INSTALL_CMD, "Copy install command")}
        <div class="cta__actions">
          <a class="btn btn--primary" href="install.html">Install guide</a>
          <a class="btn btn--ghost" href="https://src.krea.to/kreato/yazi">Read the source</a>
        </div>
      </div>
    </div>
  </section>
"""
