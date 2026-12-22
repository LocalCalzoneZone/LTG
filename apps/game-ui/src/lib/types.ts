// Mirrors the server snapshot contract (apps/game-server/.../snapshot.py). The
// client is a pure view over this; it never computes rules.

export type Color = "W" | "U" | "B" | "R" | "G" | "C";
export type Row = "front" | "mid" | "rear";
export type PriorityKind =
  | "main_action"
  | "reaction"
  | "mana_choice"
  | "card_choice"
  | null;

export interface StatBlock {
  current: number;
  base: number;
  modifier: number;
}

export interface CardView {
  id: string;
  name: string;
  cost: string; // pip string like "{2}{U}"
  timing: string; // instant | sorcery | channeled
  rarity: string;
  level: number;
  type: string;
  text: string;
  // Card art, when the card has any (today: a consumable inherits its item's
  // art — §D17-4.4). "" / absent leaves the sigil placeholder.
  image?: string;
  // The in-character flavour line (M2.5); shown only on an enlarged card.
  flavor?: string;
  // Hand cards only: why this card can't be cast right now ("2 short",
  // "your turn only", "no target", "waiting"…), null when it can (M2.7).
  unplayable_reason?: string | null;
}

export interface ManaColor {
  color: Color;
  pool: number;
  capacity: number;
  channel_occupied: number;
}

export interface ManaBlock {
  identity_colors: Color[];
  by_color: ManaColor[];
  pending_capacity_choice: boolean;
  // Capacity a live sap holds dark (M2.13): that many slots don't refresh.
  sapped?: number;
}

// A keyword static, pre-labelled by the server (registry display name + rules
// gloss) so the client renders icon + tooltip without knowing any rules.
export interface KeywordInfo {
  id: string; // registry id, e.g. "first_strike"
  name: string; // display name, e.g. "First Strike"
  gloss: string; // one-line rules explanation for the tooltip
}

export interface ChannelSummary {
  card_id: string;
  card_name: string;
  reserved_pips: string;
  target_id: string | null;
  target_name: string | null;
  text: string;
  // What ending this channel fires (the channel_break trigger), "" when none.
  break_text: string;
  // §D22-4: Upkeeps until the soonest after_turns trigger fires; null when none.
  countdown?: number | null;
}

// A Skill/Ultimate as the client sees it (D8-3). For a seat you don't control
// only `used` arrives; the card fields are present for your own characters.
export interface HeroicView extends Partial<CardView> {
  used: boolean;
}

export interface EvergreenEntry {
  name: string; // flavour name when authored, else the default
  text: string; // the mechanical line
  flavor: string; // the authored one-line flavour text ("" when none)
}

export interface EvergreenBlock {
  offensive: EvergreenEntry;
  defensive_action: EvergreenEntry;
  defensive_reaction: EvergreenEntry;
}

// Panel animations (Update 16): pre-generated clips a character's panel plays
// over its portrait when the matching action resolves. Authored in the
// deckbuilder; the engine reads none of it.
export type AnimTrigger =
  | "attack" | "cast" | "channel" | "defend" | "mitigate"
  | "skill" | "ultimate" | "hit" | "death" | "revive" | "victory";

export interface PanelAnimation {
  id: string;
  title: string;
  file: string; // URL path served by the game server (/anim/<char>/<clip>)
  trigger: AnimTrigger; // the action type it plays for by default
  alternate: boolean; // offered as a per-card / per-stance pick, never a default
  speed: number; // video playback rate (ignored for animated images)
  duration_s: number; // animated images only: how long to show the clip
  impact_s: number; // when the action lands in the clip — the board's effects wait for it
}

export type StanceSlotName = "attack" | "defend" | "mitigate" | "move";

export interface PanelAnimBundle {
  animations: PanelAnimation[];
  cards: Record<string, string>; // card id -> animation id (per-card pick)
  // stance card id -> per-slot animation picks for its replaced abilities
  stances: Record<string, Partial<Record<StanceSlotName, string>>>;
  // card id -> per-TRIGGER animation picks (2026-09): the key is the engine's
  // `trigger_key` ("channel_start", "damage_taken:you", "channel_break", …),
  // so a card's retaliation can look different from its cast.
  triggers?: Record<string, Record<string, string>>;
}

/** One standing damage shield on a combatant — what the ward aura draws.
 *
 * `kind` separates the two verbs: a `prevent` shield is on a clock (`uses` null
 * nullifies every matching hit until it lapses; a number is an N-shot), while a
 * `protection` charge simply waits, one entry per charge, until it is spent.
 * `reach` narrows a combat-lane shield to melee or ranged. The non-damage
 * shields (pacified / silenced) are never sent — they bind a creature rather
 * than guard it. */
export interface Ward {
  lane: "all" | "combat" | "spell";
  kind: "prevent" | "protection";
  reach: "all" | "melee" | "ranged";
  uses: number | null;
}

export interface CharacterView {
  // §D21 type line from the sheet.
  types?: string[];
  classes?: string[];
  id: string;
  name: string;
  archetype: string;
  portrait: string; // loadout art (data URL / image URL), "" if none
  description: string; // the loadout's character blurb, "" if none
  anims: PanelAnimBundle | null; // null = no clips; the panel behaves as before
  row: Row;
  power: StatBlock;
  hp: StatBlock;
  incapacitated: boolean;
  is_channeling: boolean;
  channels_summary: ChannelSummary[];
  status_tags: string[];
  // The card's condition chips (M2.8), lockdown first.
  status_chips: StatusChip[];
  keywords: KeywordInfo[];
  wards: Ward[];
  // +1/+1 counters received; their stat change is already inside power/hp.
  counters: number;
  // Typed counters (D8-2) — public information.
  poison_counters: number;
  regen_counters: number;
  poisoned: boolean;
  regenerating: boolean;
  // Charge counters (§D22-1): heroes hold the windup gauge too — a plain
  // resource cards add, spend, and read ("equal to your charge counters").
  charge: number;
  // Heroic actions (D8-3): the public 0–100 gauge; the full card faces ship only
  // to the controlling client (others see just the used flag).
  ultimate_gauge: number;
  skill: HeroicView | null;
  ultimate: HeroicView | null;
  // The evergreen abilities wearing their authored flavour names (D8-3.4).
  evergreen: EvergreenBlock;
  // The active stance (§D9-2), or null: per main-ability slot, "unchanged" |
  // "removed" | {name} for a replacement.
  stance: {
    card_id: string;
    card_name: string;
    slots: Record<string, "unchanged" | "removed" | { name: string; text?: string }>;
  } | null;
  mitigate_value: number;
  acted_mode: string | null;
  // §D23-1: which verbs the TURN still allows. A verb can be open here and
  // still unavailable for its own reason (no mana, the Skill already used, a
  // ranged hero standing in Front) — this answers only "has the turn room?".
  turn_open: Record<string, boolean>;
  // §D23-3: set to "front" when POSITION, not the turn, closed the Attack cell
  // (a ranged attacker cannot fire from the melee line). Null otherwise.
  reach_blocked: string | null;
  turn_ended: boolean;
  mana: ManaBlock;
  is_active_focusable: boolean;
  controlled: boolean;
  is_priority_holder: boolean;
  hand: CardView[] | null;
  hand_count: number;
  library_count: number;
  graveyard: CardView[] | null;
  graveyard_count: number;
  library: CardView[] | null;
}

// A VEILED intent (Design Update 08 §D8-1): the pre-stack contract is a generic
// category plus the locked target — never names, verbs, or magnitudes. The real
// action appears in full on the stack when it executes.
export type IntentCategory =
  | "threat"
  | "spellcraft"
  // Lockdown: stun/taunt/silence/hamstring/sap/discard — it takes away what you
  // can DO rather than your HP, so it never wears the "assault" wording.
  | "interference"
  | "row assault"
  | "party assault"
  | "gathering"
  | "support"
  | "summon"
  | "manoeuvre"
  | "none";

export interface IntentView {
  enemy_id: string;
  creature_id: string; // same as enemy_id (legacy key)
  creature_name: string;
  category: IntentCategory;
  target_id: string | null;
  target_name: string | null;
  line: string; // the template line ("The Spore Husk threatens Soren.")
  status: "declared" | "stripped" | "stunned" | "executed" | "fizzled" | "none";
  reveal: string; // what a stripped intent turned out to be ("" otherwise)
  // §L-5 positional intent: the party row this action will strike, named at
  // declaration (the board marks it). Null for targeted/untargeted intents.
  target_row?: Row | null;
  // §D18-4: the FULL footprint — one row for a row shape, three for a blast.
  // The board lights every row in it, not just the primary.
  target_rows?: Row[] | null;
  // §D23-4: can a body step in front of this? True for a melee basic swing or a
  // melee single-target combat ability from a ground, non-relentless attacker —
  // the intent line reads "swing" (it can be walled) or "pursues".
  redirectable?: boolean;
  // 1, or 2 for an enraged boss's second declared intent (§D9-4 boss fury).
  slot: number;
}

// The encounter objective (§D12-1.5): fully public — the mission, not an
// intent. `line` is the banner text pinned atop the intents window; the
// kind-specific counters back any richer rendering.
export interface ObjectiveView {
  kind: "survive" | "waves" | "race";
  status: "active" | "complete" | "failed";
  line: string;
  rounds_remaining: number | null;
  wave: number | null;
  waves_total: number | null;
  target_id: string | null;
  // Who comes next and when ("next round" / "round 5" / "next wave"), M2.12.
  next_arrival: { when: string; line: string } | null;
}

// A corpse marker (§D9-1): the dead stay on the battlefield — an object, not a
// creature. `stirring` > 0 means it revives in that many Upkeeps (rises) unless
// exiled or raised first; such an enemy is NOT yet defeated.
export interface CorpseView {
  id: string;
  name: string;
  row: Row;
  level: number;
  power: number;
  max_hp: number;
  stirring: number;
  is_boss: boolean;
}

export interface CreatureView {
  // §D21: what it is (race) / what it does (class) — up to 2 each.
  types?: string[];
  classes?: string[];
  id: string;
  name: string;
  // The POOL enemy id behind this creature (a layout clone "wolf_2" -> "wolf");
  // art generate/remove calls are keyed by it, and clones share the base's art.
  base_id: string;
  // Generated portrait URL, "" until one exists (the card shows its sigil).
  image: string;
  // The enemy's art-direction prose (physical appearance), "" if none.
  description: string;
  row: Row;
  level: number;
  power: StatBlock;
  hp: StatBlock;
  attack_mode: string;
  keywords: KeywordInfo[];
  wards: Ward[];
  // +1/+1 counters received; their stat change is already inside power/hp.
  counters: number;
  // Typed counters (D8-2) — public on both sides; stat changes already folded in.
  poison_counters: number;
  regen_counters: number;
  poisoned: boolean; // an active (ticking) poison effect
  regenerating: boolean;
  // The charge gauge (D8-2.4): the count/threshold are public; what the charge
  // FEEDS is hidden until it fires. threshold null = no windup on this enemy.
  charge: number;
  charge_threshold: number | null;
  intent: IntentView | null;
  // Every declared line this round — two for an enraged boss (§D9-4).
  intents: IntentView[];
  // The doom-clock badge (§D12-1.5): rounds left on a live race clock, for the
  // marked enemy only — null everywhere else.
  doom_clock: number | null;
  // The rises trait (§D9-1.5) — public: it will stir and revive when killed.
  rises: number | null;
  is_boss: boolean;
  is_channeling: boolean;
  // Held enemy channels (§8): named so the player knows what breaking does.
  channels: { name: string }[];
  // One hit of at least this much breaks the enemy's channel(s).
  break_threshold: number;
  in_execute_window: boolean;
  // Boss state on the card (M2.9): the fury; the neglect swell (+amount at
  // the End Step of a round it goes unhurt — `hurt`: this round is answered);
  // the race guards still shielding it from targeting (names; [] = none).
  enraged: boolean;
  neglect: { amount: number; hurt: boolean } | null;
  guarded_by: string[];
  status_chips: StatusChip[];
}

// A condition a card wears as a chip (M2.8): bane = hostile (blood), boon = vigor.
export interface StatusChip {
  label: string;
  tone: "bane" | "boon";
  tip: string;
  pulse?: boolean; // client-side: a condition still coming due this round
}

export interface TokenView {
  id: string;
  name: string;
  // The token DEFINITION key behind this spawn ("huskling_3" -> "huskling");
  // art calls are keyed by it, and all spawns of one definition share the art.
  base_id: string;
  // Generated portrait URL, "" until one exists.
  image: string;
  // The token definition's art-direction prose, "" if none.
  description: string;
  row: Row;
  power: StatBlock;
  hp: StatBlock;
  keywords: KeywordInfo[];
  wards: Ward[];
  counters: number;
  poison_counters: number;
  regen_counters: number;
  is_channeling: boolean;
  // Control chip (§D9-1.4): set when this party-side combatant is a controlled
  // enemy — "dominated" (a living enemy that snaps back) or "undead" (raised,
  // crumbles). `control_left` counts End Steps remaining; null == the encounter.
  controlled_by: string | null;
  control_left: number | null;
  control_kind: "dominated" | "undead" | null;
}

export interface StackRow {
  label: string;
  kind: string;
  // Engine vocabulary (serialize.py action_mode): "melee attack" | "ranged attack"
  // | "spell" | "ability" | "combat ability" — the damage lane, so what answers it
  // is unambiguous.
  mode: string | null;
  source_id: string;
  source_name: string | null;
  source_side: string;
  // §M-A.7: an ability-class action that DEALS DAMAGE. It sits in the combat
  // lane (combat-damage shields cover it, on-attack effects see it), and a
  // single-target one can be answered by Mitigate.
  combat_ability?: boolean;
  target_id: string | null;
  target_name: string | null;
  reserved_pips: string;
  // The full card behind the action (cast / card-carried trigger), for the
  // hover tooltip; null for basic attacks and enemy components.
  card: CardView | null;
  // The complete mechanical read of a NON-card action (an enemy ability's
  // flavour name means nothing alone) — shown on hover; "" when card is set.
  mechanics?: string;
  // §D18-4: the party rows this action covers (empty for a targeted action) —
  // the board keeps them lit while the blow sits here.
  target_rows?: Row[] | null;
  top: boolean;
  uid: number;
}

export interface LogEntry {
  // Absolute position in the engine log — lets the client tell NEW entries
  // from history (the combat-FX layer fires one-shot effects off exactly that).
  seq?: number;
  type: string;
  msg: string;
  data: Record<string, unknown>;
  // The full card this line references (cast / draw / channel events), for the
  // hover tooltip; null when the line names no known card.
  card?: CardView | null;
}

export interface LegalAction {
  index: number;
  kind: string; // attack|cast|defend|move|mitigate|pass|end_turn|choose_mana|choose_card|choose_scry|drop_channels
  actor_id: string;
  card_id: string | null;
  target_id: string | null;
  // Per-site targets for an independent multi-target cast (e.g. Agony Warp),
  // ordered by site; targets[0] mirrors target_id. Empty for single-target actions.
  // A stack-targeting counter uses target_id "#<uid>" (referencing StackRow.uid).
  targets: (string | null)[];
  // Per-site effect label (aligned with `targets`, or a single entry for a
  // single-target cast): what each pick is for, e.g. "weaken −0/−3". Null = no
  // label; the UI falls back to a generic "select a target".
  target_labels?: (string | null)[];
  color: Color | null;
  mode: number | null;
  // X chosen for an {X}-cost cast (one legal action per affordable X); null
  // for non-X actions.
  x?: number | null;
  // Candidate handle for a choose_card / choose_scry pick — indexes into
  // GameSnapshot.pending_choice.candidates.
  choice?: number | null;
  label: string;
  // A basic attack's aiming preview (M2.17), server-computed: "→ 4 · kills".
  preview?: string | null;
}

export interface Priority {
  holder_character_id: string | null;
  kind: PriorityKind;
}

// ---- Adventures (Design Update 10) ----------------------------------------- //
// The points-buy price curve (server-sent; the client renders costs, never rules).
// Update 17 §D17-2.2 (T-79): `curve[stat][n-1]` is the price of the nth purchase
// of that stat counted from the free baseline (an hp_step is one +2 pair).
export type PriceStat = "hp_step" | "mana" | "card" | "power";
export interface BuildPrices {
  curve: Record<PriceStat, number[]>;
  baseline: { hp: number; mana: number; cards: number };
  power_cap_per_level: number; // bought Power ≤ this × level (T-60)
  level_thresholds: number[]; // T-78: cumulative points to reach index-level
  max_level: number;
}

// A character's points-buy build as the level-up screen edits it.
export interface BuildView {
  hp: number;
  starting_mana: Color[];
  starting_cards: number;
  power_bought: number;
  keyword: string | null;
  attack_mode: "melee" | "ranged";
  colors: Color[];
  level: number;
  portrait: string;
}

// One character's row in the level-up gate. `build`/points ship only for the
// seats this client controls; everyone else is a confirmed/waiting light.
export interface LevelUpRow {
  id: string;
  name: string;
  confirmed: boolean;
  build?: BuildView;
  locked?: number; // the entering build's spend
  banked?: number; // carried remainder
  available?: number; // the spendable pool (phases already paid into it)
  earned_points?: number; // cumulative points won so far
  spent_points?: number; // cumulative points SPENT — the level derives from this (T-78)
  level?: number; // the level those spent points derive to
  points_to_next_level?: number | null; // null at max level
  level_floor?: number; // points this level cost to reach (progress bar)
  level_ceiling?: number | null; // points the next one costs; null at max level
}

export interface LevelUpBlock {
  // The act-end screen, queued behind the spoils: confirming it ends the act
  // rather than composing another phase (§D17-2.3).
  final: boolean;
  level: number; // the party's first character's current level
  points_per_level: number;
  phase_grant: number; // what the phase just won paid (+10 / +20 / +30)
  prices: BuildPrices;
  characters: LevelUpRow[];
}

// The adventure block riding the snapshot (absent for plain encounters).
export interface AdventureBlock {
  id: string;
  name: string;
  flavor: string;
  phase: number; // 1-based
  phases_total: number;
  phase_name: string;
  narration: string;
  character_ids: string[]; // roster ids — Restart from Phase I re-picks these
  complete: boolean;
  level_up: LevelUpBlock | null;
  // §D25-3: an adventure written a phase at a time — how many phases exist
  // yet, whether the party is waiting at the boundary for the next one, and
  // why the writer stopped (a Retry resumes it).
  phases_ready?: number;
  awaiting_phase?: boolean;
  phase_error?: string | null;
}

export interface GameSnapshot {
  turn: number;
  phase: string;
  phase_label: string;
  // §D23-8: the turn-tracker step ("Upkeep" | "Players" | "Allies" | "Enemies" |
  // "End") — the span a Pass-All covers, named by the server so the client never
  // keeps a second copy of the phase vocabulary.
  phase_step: string;
  // Generated battle backdrop URL ("" until one exists) and the encounter this
  // game was built from — in-game art generate/remove calls aim at it.
  scene_image: string;
  encounter_id: string;
  priority: Priority;
  characters: CharacterView[];
  creatures: CreatureView[];
  tokens: TokenView[];
  // Corpse markers (§D9-1.7): the dead on their rows; a stirring one pulses.
  corpses: CorpseView[];
  stack: StackRow[];
  // The objective banner (§D12-1.5): fully public, pinned as the first line of
  // the intents window. Null for a standard encounter.
  objective: ObjectiveView | null;
  // The veiled intents window (D8-1.5): one line per living enemy this round.
  intents: IntentView[];
  // A pending card pick's candidates as full cards (only sent to the chooser's
  // client — hidden information, gated like hands). Null when no pick is open.
  pending_choice: { kind: string; chooser_id: string; candidates: CardView[] } | null;
  log: LogEntry[];
  legal_actions: LegalAction[];
  result: string | null;
  game_over: { result: string; objective_line?: string | null } | null;
  // Present only when this session runs an adventure (Update 10): phase sequence,
  // narration, and the between-phases level-up gate. A non-final phase victory
  // arrives with result/game_over suppressed and `level_up` set instead.
  adventure?: AdventureBlock;
  // Present when this session plays inside a run (Update 17 §D17-3): the run
  // id and the most recent auto-save row (or an error).
  run?: { run_id: string; last_save: { save_id?: string; label?: string; kind?: string; error?: string } | null };
  // Scenario Mode (Update 17): present in adventure mode inside a scenario.
  mode?: "adventure";
  scenario?: ScenarioInfo;
  quest_log?: QuestLogView;
  party_sheet?: PartySheetRow[];
  confirm?: ConfirmView | null;
  rewards?: RewardsView | null;
  gear_editable?: boolean;
  defeat_pending?: boolean;
  adventure_name?: string;
  // Autopilot (roadmap M3.2, a playtest tool): `available` while the playtest
  // profile is on; `note` says why it last handed the fight back.
  autopilot?: { on: boolean; available: boolean; note: string | null };
}

export interface SeatsMsg {
  seats: Record<string, string | null>;
  you: string[];
}

// Setup-options (New Game modal).
export interface CharacterOption {
  id: string;
  name: string;
  archetype: string;
  colors: Color[];
  identity: Color[];
  description: string;
  portrait: string; // data URL / image URL, "" if none
  card_count: number;
  deletable: boolean; // true for imported loadouts; false for bundled examples
  // Build spend on the T-79 curve (Update 17 §D17-2.2). `points_over` > 0 flags
  // a loadout that over-spends its budget — advisory, like deck status.
  points_spent?: number;
  points_budget?: number;
  points_over?: number;
}
export interface EncounterOption {
  id: string;
  name: string;
  // The difficulty it was generated at ("" / absent for hand-authored).
  difficulty?: string;
  enemy_names: string[];
  enemy_count: number;
  // Party sizes with a dedicated layout (e.g. [1,2,3,4]); [] == fixed roster.
  scales: number[];
  deletable: boolean;
  editable: boolean;
}

// Authored enemy + encounter shape (Options → encounter editor). Mirrors the
// scenario dict the engine consumes; the editor is a pure form over it.
export interface EnemyIntentSpec {
  name: string;
  amount: number;
  mode?: "melee" | "ranged";
  targeting?: string; // lowest_hp | front_lowest_hp | lowest_hp_party | <char id>
  action_type?: string;
  intent_type?: string;
}
// One enemy component (Design Update 04 §F-3) as authored JSON. The editor edits
// the common scalars directly; `verbs`/`condition` are edited as JSON blobs and
// validated server-side (the engine gate rejects anything malformed on save).
export interface ComponentSpec {
  id?: string;
  archetype?: string;
  timing?: "proactive" | "reactive";
  trigger?: string;
  condition?: unknown;
  cooldown?: number;
  once_per_encounter?: boolean;
  priority?: number;
  target_rule?: string;
  action_type?: string; // "spell" for magic (counterable by spell counters)
  channel?: boolean;    // held ongoing effect (broken by a ≥25% hit / removal)
  phase?: string;       // boss: "pre_enrage" | "post_enrage"
  move_home?: boolean;
  telegraph?: string;
  verbs?: unknown[];
}
export interface EnemySpec {
  id?: string;
  name: string;
  hp: number;
  level: number;
  power?: number;
  row?: Row;
  home_row?: Row;
  attack_mode?: "melee" | "ranged";
  is_boss?: boolean;
  keywords?: string[];
  flavor?: string;
  description?: string; // physical appearance (art/narration)
  image?: string; // generated portrait URL (art.py), rides the encounter JSON
  // Legacy enemies carry a flat `intent`; framework enemies carry `components`
  // (their basic attack is synthesized from `power` by the engine).
  intent?: EnemyIntentSpec;
  ranged_intent?: EnemyIntentSpec | null;
  components?: ComponentSpec[];
}
export interface EncounterDetail {
  id: string;
  name: string;
  // LLM-generated battle backdrop ("" for hand-authored). Rides the encounter
  // for the image-generation / narration systems; the editor round-trips it.
  // (Per-enemy physical `description`s travel inside the enemy dicts.)
  scene?: string;
  // Generated battle-backdrop URL (art.py); per-enemy images ride the enemy dicts.
  scene_image?: string;
  // The difficulty it was generated at ("" / absent for hand-authored).
  difficulty?: string;
  enemies: EnemySpec[];
  tokens: Record<string, unknown>;
  // Per-party-size rosters: {"1": [enemy ids...], ..., "4": [...]} (repeats clone).
  // The editor round-trips them, pruning ids that no longer exist.
  layouts?: Record<string, string[]>;
}
// An adventure in the New Game / Options lists (Update 10).
export interface AdventureOption {
  id: string;
  name: string;
  flavor: string;
  // The difficulty it was generated at ("" / absent for hand-authored).
  difficulty?: string;
  phase_names: string[];
  deletable: boolean;
  editable: boolean;
}
// The full adventure: wrapper fields + each phase's embedded encounter detail.
export interface AdventurePhaseDetail extends EncounterDetail {
  narration: string;
  encounter_id: string;
}
export interface AdventureDetail {
  id: string;
  name: string;
  flavor: string;
  // The difficulty it was generated at ("" / absent for hand-authored).
  difficulty?: string;
  phases: AdventurePhaseDetail[];
}
// "Generate all art" queue progress (polled).
export interface ArtQueueStatus {
  total: number;
  done: number;
  failed: number;
  running: boolean;
  current: string | null;
  errors: string[];
}

export interface ScenarioOption {
  id: string;
  title: string;
  town_id: string;
  town_name: string;
  villain: string;
  stakes: string;
  act_titles: string[];
  act1_adventure_id: string;
  difficulty: string;
}
export interface TownOption {
  id: string;
  name: string;
  region_flavor: string;
  art_url: string;
  location_count: number;
  npc_count: number;
  art_missing: number;
  topics_missing: number;   // residents with no standing flavour topics yet
}
export interface SetupOptions {
  characters: CharacterOption[];
  encounters: EncounterOption[];
  adventures: AdventureOption[];
  scenarios: ScenarioOption[];
  towns: TownOption[];
  // Roadmap M3.1 (playtest profile only): Town + New may start at a
  // fabricated campaign state ("act", "ready", "defeat", "between", …).
  playtest?: boolean;
  jump_states?: string[];
}

// LLM / encounter generation (Options → LLM).
export interface LlmModel {
  id: string;
  label: string;
}
export interface LlmSettings {
  model: string;
  task_models: Record<string, string>; // per generation task; "" = the default model
  model_tasks: LlmModel[];             // {id,label}: encounters / adventures / towns / scenarios
  instructions: string;
  art_style: string; // the aesthetic wrapper for image generation
  scenario_tone: string; // the tone brief for towns / arcs / acts (Update 17)
  art_backend: string; // "openrouter" | "comfyui"
  art_backends: LlmModel[]; // {id,label} options for the backend picker
  art_model: string; // the fixed OpenRouter image-model slug (display only)
  comfyui_url: string; // e.g. http://192.168.1.50:8188
  comfyui_workflow: string; // API-format workflow JSON with %prompt% placeholder
  models: LlmModel[];
  has_key: boolean; // OpenRouter. Neither stored key is sent to the client.
  has_google_key: boolean;
  difficulties: string[]; // e.g. ["easy","standard","hard"]
  // Playtest tools (roadmap M3.2–M3.4). `*_forced`: set by the server's
  // environment (LTG_PLAYTEST / LTG_LLM_TAPE), so the control is read-only.
  playtest: boolean;
  playtest_model: string;
  playtest_forced: boolean;
  tape: string; // off | record | replay | replay_only
  tape_forced: boolean;
  tape_modes: LlmModel[];
  tape_counts: Record<string, number>; // recordings per writer kind
}
// Omit either key (or send "") to keep it. Send null to clear it.
// `instructions: null` / `art_style: null` reset that prompt to the server's
// built-in default.
export interface LlmSettingsPatch {
  api_key?: string | null;
  google_api_key?: string | null;
  model?: string;
  task_models?: Record<string, string>;
  instructions?: string | null;
  art_style?: string | null;
  scenario_tone?: string | null;
  art_backend?: string;
  comfyui_url?: string;
  comfyui_workflow?: string;
  playtest?: boolean;
  playtest_model?: string;
  tape?: string;
}

// ---- Scenario Mode (Design Update 17) --------------------------------------- //
// The town-mode state message: no engine state — the town screen, the
// conversation, the quest log, the party sheet. `mode` "complete" is the run's
// end (Standard finished, or a Hardcore death).
export interface TownLocationView {
  id: string;
  name: string;
  function: string;
  description: string;
  art_url: string;          // the EXTERIOR (map card)
  interior_art_url: string; // the backdrop once inside
  scene: string;
  npc_count: number;
}
export interface TownNpcView {
  id: string;
  name: string;
  role: string;
  persona: string;
  art_url: string;
  merchant: boolean;   // the one NPC who keeps this shop's counter
  flavor: string;
}
export interface ConversationView {
  npc_id: string;
  node_id: string | null;
  // "narration" is an unvoiced beat — stage direction / what the party notices.
  speaker: "npc" | "party" | "narration" | null;
  text: string;
  attributed: string | null;
  choices: { index: number; label: string; party_wide: boolean; ends: boolean }[];
  over: boolean;
  // The full transcript, chat-style: every node shown so far plus each choice
  // the party took (speaker "choice") — so every client sees the whole
  // exchange, not just the current reply.
  lines: { speaker: "npc" | "party" | "narration" | "choice"; text: string; attributed: string | null }[];
}
export interface JournalEntry {
  act: number; scenario: number; kind: "intro" | "heard" | "met" | "quest" | "quest_offered" | "event"; text: string; speaker: string; where: string;
}
export interface QuestLogView {
  arc_title: string;
  journal: JournalEntry[];
  act_number: number;
  acts_total: number;
  act_title: string;
  quest: { status: string; title: string; text: string; direct_to: unknown };
  direct_to: { npc: string | null; location: string | null } | null;
  completed: { act: number; title: string; quest: string; adventure: string }[];
  scenario_number: number;
  day?: number;
}
export interface PartySheetRow {
  id: string;
  name: string;
  portrait: string;
  level: number;
  earned_points: number;
  spent_points?: number; // the level derives from this (§D17-2.3)
  points_to_next_level: number | null;
  // The band the level progress bar fills (around SPENT points): what this
  // level cost to reach and what the next one costs (null at max level).
  level_floor?: number;
  level_ceiling?: number | null;
  banked: number;
  gold: number;
  hp: number | null;
  max_hp: number | null;
  build: {
    hp: number; starting_mana: Color[]; starting_cards: number; power_bought: number;
    keyword: string | null; attack_mode: "melee" | "ranged"; colors: Color[]; description: string;
  };
  gear: GearView;
  worn_points?: number;
  effective_level?: number;
  // Update 24 §D24-7: the character layers the player owns — the brief (on
  // the character file), this campaign's situation, the full chronicle.
  brief?: CharacterBrief | null;
  situation?: string;
  chronicle?: ChronicleEntry[];
}
export interface CharacterBrief {
  concept?: string; appearance?: string;
  voice?: { register?: string; samples?: string[] };
  wants?: string; wont?: string; tell?: string; ties?: string[];
}
export interface ChronicleEntry {
  scenario: number; act: number; day: number; kind: string; text: string;
}
// Items (Update 17 §D17-4)
export interface ItemView {
  id: string;
  name: string;
  slot: "weapon" | "accessory" | "consumable";
  rarity: "common" | "uncommon" | "rare" | "mythic";
  level_min: number;
  points_price: number;
  flavor: string;
  art_desc: string;
  art_url: string;
  summary?: string;
  // The complete mechanics, one clause per line (server items.describe) —
  // rendered whitespace-pre-line in the item detail view.
  description?: string;
  sell_price?: number;
  buy_price?: number;
  statics?: unknown[];
  effects?: unknown[];
  consumable?: { timing: "instant" | "sorcery" } | null;
  template?: string | null;
  affixes?: string[];
}
export interface GearView {
  primary: ItemView | null;
  secondary: ItemView | null;
  accessory: ItemView | null;
  belt: ItemView[];
  inventory: { gear: ItemView[]; consumables: ItemView[] };
}
export interface ShopView {
  location_id: string;
  name: string;
  function: string;
  stock: ItemView[];
  sell_mult: number;
  buy_mult: number;
}
export interface RewardsView {
  items: ItemView[];
  assign: Record<string, string>;            // index → character id | "discard"
  room: Record<string, Record<string, boolean>>;
  all_assigned: boolean;
  characters: { id: string; name: string }[];
}
export interface TradeView {
  from: string; to: string; item_id: string | null; gold: number; offered_by: string; to_owner: string;
}
export interface ItemMeta {
  id: string; name: string; slot: string; rarity: string; level_min: number; points_price: number;
  flavor: string; art_url: string; source: string; summary: string;
}
export interface ScenarioInfo {
  title: string;
  villain: string;
  act_number: number;
  acts_total: number;
  act_title: string;
  scenario_number: number;
  options: { difficulty: string; hardcore: boolean };
  mode: "town" | "adventure" | "complete" | "interlude";
  dead: boolean;
  scenario_id: string;
  // Update 24: the campaign's clock and the interlude planner's state (the
  // scenario-end menu spins until the planner is done).
  day?: number;
  interlude_ready?: boolean;
  interlude_state?: "idle" | "pending" | "ready" | "failed";
  interlude_error?: string | null;
}
// Update 24 §D24-5.3: the interlude block — the rest screen's hooks (their
// narrations), the day, each hero's situation, the road in transit.
export interface HookView {
  index: number; id: string; kind: "stay" | "neighbour" | "new";
  town_id: string | null; town_name: string; narration: string; days: number;
}
export interface InterludeView {
  rest_screen: boolean;
  hooks: HookView[];
  day: number;
  chosen: number | null;
  transit: { title: string; narration: string; kind: string } | null;
  town_name: string;
  town_id: string;
  situations: Record<string, string>;
}
export interface ConfirmView {
  id: number;
  kind: string;
  label: string;
  initiator: string;
  you_are_initiator: boolean;
  answered: boolean;
  yes_count: number;
  player_count: number;
  seconds_left: number;
}
export interface AdventureJobView {
  state: "idle" | "pending" | "generated" | "art_queued" | "ready" | "failed";
  progress: [number, number];
  adventure_ref: string | null;
  error: string | null;
  // §D25-3: ready at Phase I; the rest keeps writing.
  phases_ready?: number;
  phases_total?: number;
  writing?: boolean;
  phase_error?: string | null;
}
export interface TownSnapshot {
  mode: "town" | "complete";
  session_id: string;
  town: {
    id: string; name: string; region_flavor: string; scene: string; art_url: string;
    locations: TownLocationView[];
  };
  location: {
    id: string; name: string; function: string; scene: string; art_url: string;
    description: string; npcs: TownNpcView[];
  } | null;
  conversation: ConversationView | null;
  splash: { kind: "town" | "location"; title: string; subtitle: string; text: string } | null;
  defeat_pending: boolean;
  materializing: boolean;
  materialize_error: string | null;
  quest_log: QuestLogView;
  scenario: ScenarioInfo;
  adventure_job: AdventureJobView;
  adventure_unlocked: boolean;
  adventure_ready: boolean;
  adventure_name: string;
  party_sheet: PartySheetRow[];
  flags: Record<string, boolean>;
  run: { run_id: string | null; last_save: { label?: string; kind?: string; error?: string } | null };
  confirm: ConfirmView | null;
  shop: ShopView | null;
  trade: TradeView | null;
  gear_editable: boolean;
  interlude?: InterludeView | null;
  notices?: string[];
}

// The worldbook (Update 24 §D24-8.3): Options → World.
export interface WorldEntry {
  town_id: string; name: string; region_id: string; gist: string;
  notable: string[]; neighbours: { town_id: string; how: string }[]; added_by?: string;
}
export interface WorldRegion { id: string; name: string; gist: string; }
export interface WorldOverview {
  regions: (WorldRegion & { towns: WorldEntry[] })[];
  missing: { id: string; name: string }[];
  towns: { town_id: string; name: string }[];
}

export interface TownDetail {
  id: string; name: string; region_flavor: string; scene: string; art_url: string;
  locations: { id: string; name: string; function: string; description: string;
               exterior_scene: string; exterior_art_url: string;
               interior_scene: string; interior_art_url: string;
               scene?: string; art_url?: string; // legacy aliases of the interior
               npcs: { id: string; name: string; role: string; persona: string; portrait_desc: string;
                       art_url: string; vendor?: boolean;
                       topics?: { ask: string; reply: string }[] }[] }[];
}
export interface ScenarioDetail {
  id: string; title: string; town_id: string; town_name: string; difficulty: string;
  arc: { title: string; villain: string; stakes: string;
         acts: { title: string; hook: string; questgiver_location: string; questgiver_npc: string;
                 handoff: string | null; adventure_theme: string; tone_notes: string }[] };
  act1: { adventure_id: string;
          materialization: { quest?: { title: string; text: string };
                             quests?: { id: string; title: string; text: string }[];
                             arrival: string } };
}
