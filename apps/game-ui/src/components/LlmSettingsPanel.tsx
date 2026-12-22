import { useEffect, useState } from "react";
import { fetchLlmSettings, saveLlmSettings } from "../lib/api";
import type { LlmSettings, LlmSettingsPatch } from "../lib/types";

const field =
  "border border-line bg-ink-0 px-2 py-1.5 text-sm font-light focus:border-brass/60 focus:outline-none";
const label = "caps-label text-[9px] tracking-[0.2em] text-mist";

// Options → LLM. Provider keys, model choices and generation prompts.
export function LlmSettingsPanel() {
  const [settings, setSettings] = useState<LlmSettings | null>(null);
  const [model, setModel] = useState("");
  const [taskModels, setTaskModels] = useState<Record<string, string>>({});
  const [instructions, setInstructions] = useState("");
  const [artStyle, setArtStyle] = useState("");
  const [tone, setTone] = useState("");
  const [artBackend, setArtBackend] = useState("openrouter");
  const [comfyUrl, setComfyUrl] = useState("");
  const [comfyWorkflow, setComfyWorkflow] = useState("");
  const [playtest, setPlaytest] = useState(false);
  const [playtestModel, setPlaytestModel] = useState("");
  const [tapeMode, setTapeMode] = useState("off");
  const [apiKey, setApiKey] = useState(""); // "" == leave stored key untouched
  const [googleKey, setGoogleKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = (s: LlmSettings) => {
    setSettings(s);
    setModel(s.model);
    setTaskModels({ ...s.task_models });
    setInstructions(s.instructions);
    setArtStyle(s.art_style);
    setTone(s.scenario_tone);
    setArtBackend(s.art_backend);
    setComfyUrl(s.comfyui_url);
    setComfyWorkflow(s.comfyui_workflow);
    // The playtest fields arrived in M3; a server still running older code
    // omits them, so default rather than crash the whole panel.
    setPlaytest(s.playtest ?? false);
    setPlaytestModel(s.playtest_model ?? "");
    setTapeMode(s.tape ?? "off");
  };

  useEffect(() => {
    fetchLlmSettings()
      .then(load)
      .catch((e) => setErr(String(e)));
  }, []);

  const save = async () => {
    setBusy(true);
    setErr(null);
    setNote(null);
    try {
      const patch: LlmSettingsPatch = {
        model,
        task_models: taskModels,
        instructions,
        art_style: artStyle,
        scenario_tone: tone,
        art_backend: artBackend,
        comfyui_url: comfyUrl,
        comfyui_workflow: comfyWorkflow,
        playtest,
        playtest_model: playtestModel,
        tape: tapeMode,
      };
      if (apiKey.trim()) patch.api_key = apiKey.trim();
      if (googleKey.trim()) patch.google_api_key = googleKey.trim();
      const s = await saveLlmSettings(patch);
      load(s);
      setApiKey("");
      setGoogleKey("");
      setNote("Saved");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  // Reset a prompt to the server's built-in default (also picks up upgrades to
  // the default that a previously saved copy would otherwise shadow).
  const reset = async (patch: { instructions: null } | { art_style: null } | { scenario_tone: null }, what: string) => {
    setBusy(true);
    setErr(null);
    setNote(null);
    try {
      const s = await saveLlmSettings(patch);
      load(s);
      setNote(`${what} reset to default`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!settings && !err) return <div className="font-light text-mist">Loading…</div>;

  return (
    <div className="scroll-thin -mx-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1">
      {/* Provider keys */}
      <section className="border border-line bg-black/25 p-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { name: "OpenRouter", value: apiKey, set: setApiKey, saved: settings?.has_key, url: "openrouter.ai/keys" },
            { name: "Google", value: googleKey, set: setGoogleKey, saved: settings?.has_google_key, url: "aistudio.google.com/apikey" },
          ].map(({ name, value, set, saved, url }) => (
            <div key={name}>
              <label className="flex flex-col gap-1.5">
                <span className={label}>{name} API key</span>
                <input
                  type="password"
                  className={`${field} w-full`}
                  value={value}
                  onChange={(e) => set(e.target.value)}
                  placeholder={saved ? "Key saved — type to replace" : "No key set"}
                  autoComplete="off"
                />
              </label>
              <a className="text-[11px] font-light text-brass hover:underline"
                 href={`https://${url}`} target="_blank" rel="noreferrer">
                Get a key at {url}
              </a>
            </div>
          ))}
        </div>
        <div className="mt-1.5 text-[11px] font-light text-dimmed">
          Each model uses the provider shown in parentheses. Keys stay on the game server.
          Leave a field blank to keep its saved key.
        </div>
      </section>

      {/* Playtest tools (roadmap M3.2–M3.4): cheap flow testing */}
      <section className="border border-line bg-black/25 p-3">
        <div className="caps-label mb-3 text-[10px] tracking-[0.25em] text-brass">
          Playtest
        </div>
        <label className="mb-3 flex items-start gap-2.5">
          <input
            type="checkbox"
            className="mt-0.5 accent-[#c9b37e]"
            checked={playtest}
            disabled={settings?.playtest_forced}
            onChange={(e) => setPlaytest(e.target.checked)}
          />
          <span className="flex flex-col gap-0.5">
            <span className={label}>Playtest profile</span>
            <span className="text-[11px] font-light text-dimmed">
              Every text task uses the playtest model below instead of the picks under Encounter
              Generation, the automatic art queues stay idle, and fights offer Autopilot. For
              testing the flow, not for judging generated quality.
              {settings?.playtest_forced ? " Set for this server by LTG_PLAYTEST." : ""}
            </span>
          </span>
        </label>
        <div className="grid grid-cols-2 gap-x-4">
          <label className="flex flex-col gap-1">
            <span className={label}>Playtest model</span>
            <select className={field} value={playtestModel} onChange={(e) => setPlaytestModel(e.target.value)}>
              {settings?.models.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={label}>Response tape</span>
            <select
              className={field}
              value={tapeMode}
              disabled={settings?.tape_forced}
              onChange={(e) => setTapeMode(e.target.value)}
            >
              {settings?.tape_modes?.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-1.5 text-[11px] font-light text-dimmed">
          The tape keeps generated replies on this machine and answers a repeated request from them,
          so replaying a flow costs nothing. Replay works without an API key.
          {settings?.tape_forced ? " Set for this server by LTG_LLM_TAPE." : ""}{" "}
          {settings?.tape_counts && Object.keys(settings.tape_counts).length > 0
            ? `Recorded: ${Object.entries(settings.tape_counts).map(([k, n]) => `${n} ${k}`).join(", ")}.`
            : "Nothing recorded yet."}
        </div>
      </section>

      {/* Encounter generation */}
      <section className="border border-line bg-black/25 p-3">
        <div className="caps-label mb-3 text-[10px] tracking-[0.25em] text-brass">
          Encounter Generation
        </div>

        <label className="mb-3 flex flex-col gap-1.5">
          <span className={label}>Default model</span>
          <select className={field} value={model} onChange={(e) => setModel(e.target.value)}>
            {settings?.models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>

        {/* Per-task models (Update 17): each generation task may pick its own
            model; "Default" follows the choice above. */}
        <div className="mb-3 grid grid-cols-2 gap-x-4 gap-y-2">
          {settings?.model_tasks.map((t) => (
            <label key={t.id} className="flex flex-col gap-1">
              <span className={label}>{t.label}</span>
              <select
                className={field}
                value={taskModels[t.id] ?? ""}
                onChange={(e) => setTaskModels({ ...taskModels, [t.id]: e.target.value })}
              >
                <option value="">Default ({settings.models.find((m) => m.id === model)?.label ?? model})</option>
                {settings.models.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </label>
          ))}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="flex items-center justify-between">
            <span className={label}>Instructions (system prompt)</span>
            <button
              type="button"
              onClick={() => reset({ instructions: null }, "Instructions")}
              disabled={busy}
              className="caps-label border border-line px-2 py-0.5 text-[9px] tracking-[0.14em] text-mist transition hover:border-line2 hover:text-parch disabled:opacity-50"
              title="Discard edits and restore the built-in default prompt"
            >
              Reset to default
            </button>
          </span>
          <textarea
            className={`${field} min-h-[320px] w-full font-mono text-[12px] leading-relaxed`}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            spellCheck={false}
          />
        </label>
        <div className="mt-1.5 text-[11px] font-light text-dimmed">
          How the model builds enemies and scopes difficulty. The party, difficulty, and target
          budget are appended automatically at generation time.
        </div>
      </section>

      {/* Scenario tone (Update 17): the brief every town / arc / act prompt opens with */}
      <section className="border border-line bg-black/25 p-3">
        <div className="caps-label mb-3 text-[10px] tracking-[0.25em] text-brass">
          Scenario Tone
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="flex items-center justify-between">
            <span className={label}>Tone brief — towns, arcs, acts</span>
            <button
              type="button"
              onClick={() => reset({ scenario_tone: null }, "Scenario tone")}
              disabled={busy}
              className="caps-label border border-line px-2 py-0.5 text-[9px] tracking-[0.14em] text-mist transition hover:border-line2 hover:text-parch disabled:opacity-50"
              title="Restore the built-in classic high fantasy brief"
            >
              Reset to default
            </button>
          </span>
          <textarea
            className={`${field} min-h-[120px] w-full font-mono text-[12px] leading-relaxed`}
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            spellCheck={false}
          />
        </label>
        <div className="mt-1.5 text-[11px] font-light text-dimmed">
          Injected verbatim into the town, arc, and act writers. Change it to steer the whole
          campaign world — grimdark, fairy tale, sword-and-sorcery.
        </div>
      </section>

      {/* Art generation */}
      <section className="border border-line bg-black/25 p-3">
        <div className="caps-label mb-3 text-[10px] tracking-[0.25em] text-brass">
          Art Generation
        </div>

        <label className="mb-3 flex flex-col gap-1.5">
          <span className={label}>Backend</span>
          <select className={field} value={artBackend} onChange={(e) => setArtBackend(e.target.value)}>
            {settings?.art_backends.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
          <span className="text-[11px] font-light text-dimmed">
            {artBackend === "comfyui"
              ? "Images render on your own ComfyUI server using the workflow below."
              : `Images render in the cloud via OpenRouter (${settings?.art_model}) using the OpenRouter key.`}
          </span>
        </label>

        {artBackend === "comfyui" && (
          <>
            <label className="mb-3 flex flex-col gap-1.5">
              <span className={label}>ComfyUI server address</span>
              <input
                className={`${field} w-full`}
                value={comfyUrl}
                onChange={(e) => setComfyUrl(e.target.value)}
                placeholder="http://192.168.1.50:8188"
                autoComplete="off"
                spellCheck={false}
              />
              <span className="text-[11px] font-light text-dimmed">
                The machine running ComfyUI (default port 8188). Start it with{" "}
                <code className="text-mist">--listen</code> so other machines on your network can
                reach it; use http://127.0.0.1:8188 if it runs on this machine.
              </span>
            </label>
            <label className="mb-3 flex flex-col gap-1.5">
              <span className={label}>Workflow (API format JSON)</span>
              <textarea
                className={`${field} min-h-[160px] w-full font-mono text-[11px] leading-relaxed`}
                value={comfyWorkflow}
                onChange={(e) => setComfyWorkflow(e.target.value)}
                placeholder='Paste the export from Workflow → Export (API)…'
                spellCheck={false}
              />
              <span className="text-[11px] font-light text-dimmed">
                Export your workflow with Workflow → Export (API) (enable dev mode in older
                versions), then put <code className="text-mist">%prompt%</code> inside the
                positive-prompt text — it is replaced with the art-style + description prompt.
                Optionally set width/height inputs to the strings{" "}
                <code className="text-mist">"%width%"</code> /{" "}
                <code className="text-mist">"%height%"</code> (no extra quotes inside the value)
                to get 1792×1024 backdrops, 1024×1024 NPC portraits, 768×768 enemy
                portraits and 960×640 item art, and a seed input to{" "}
                <code className="text-mist">"%seed%"</code> so every repaint rolls a fresh seed.
                The workflow must end in a SaveImage node.
              </span>
            </label>
          </>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="flex items-center justify-between">
            <span className={label}>Art style (aesthetic prompt)</span>
            <button
              type="button"
              onClick={() => reset({ art_style: null }, "Art style")}
              disabled={busy}
              className="caps-label border border-line px-2 py-0.5 text-[9px] tracking-[0.14em] text-mist transition hover:border-line2 hover:text-parch disabled:opacity-50"
              title="Discard edits and restore the built-in default style"
            >
              Reset to default
            </button>
          </span>
          <textarea
            className={`${field} min-h-[120px] w-full font-mono text-[12px] leading-relaxed`}
            value={artStyle}
            onChange={(e) => setArtStyle(e.target.value)}
            spellCheck={false}
          />
        </label>
        <div className="mt-1.5 text-[11px] font-light text-dimmed">
          The look every generated image is prompted into. The encounter&apos;s scene text (for
          backdrops) or the enemy&apos;s physical description (for portraits) is appended
          automatically.
        </div>
      </section>

      <div className="flex items-center gap-3">
        <button
          onClick={save}
          disabled={busy}
          className="caps-label border border-brass/60 bg-brass/10 px-4 py-2 text-[10px] tracking-[0.2em] text-brass transition hover:bg-brass hover:text-ink-0 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save LLM Settings"}
        </button>
        {note && <span className="text-xs text-vigor">{note}</span>}
        {err && <span className="text-xs text-blood">{err}</span>}
      </div>
    </div>
  );
}
