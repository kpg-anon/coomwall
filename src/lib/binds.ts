// What each key and mouse button does on the wall. ACTIONS lists every action
// with its default keys; `settings.binds` holds the lists the user changed
// (Preferences, Keyboard). Esc is fixed.
//
// A bind is written "Ctrl+Alt+Shift+Name". Name is a KeyboardEvent.key
// (letters in upper case, " " as Space), or Mouse3 (middle), Mouse4 (back),
// Mouse5 (forward), WheelUp, WheelDown. For a character such as "?" or "{"
// Shift is part of the character and is not written.

export const ACTIONS = [
  { id: "next", name: "Next item", keys: ["N"] },
  { id: "prev", name: "Previous item", keys: ["B"] },
  { id: "pin", name: "Pin the item", keys: ["P"] },
  { id: "flip", name: "Mirror the item", keys: ["H"] },
  { id: "view", name: "View the item whole", keys: ["F"] },
  { id: "center", name: "Centered media", keys: ["C"] },
  { id: "sound", name: "Sound on or off for the item", keys: ["M"] },
  { id: "silence", name: "All sound off", keys: ["Shift+M"] },
  { id: "reveal", name: "Show in Explorer", keys: ["O"] },
  { id: "pause", name: "Pause this wall", keys: ["Space"] },
  { id: "pauseAll", name: "Pause every wall", keys: ["Shift+Space"] },
  { id: "mosaic", name: "Mosaic", keys: ["1"] },
  { id: "ribbon", name: "Ribbon", keys: ["2"] },
  { id: "cascade", name: "Cascade", keys: ["3"] },
  { id: "dynamic", name: "Dynamic", keys: ["4"] },
  { id: "grid", name: "Grid", keys: ["5"] },
  { id: "stack", name: "Stack", keys: ["6"] },
  { id: "more", name: "One more tile, row, column or pane", keys: ["+", "="] },
  { id: "fewer", name: "One fewer tile, row, column or pane", keys: ["-", "_"] },
  { id: "up", name: "Feed faster, more Grid rows", keys: ["ArrowUp"] },
  { id: "down", name: "Feed slower, fewer Grid rows", keys: ["ArrowDown"] },
  { id: "larger", name: "Pinned or centered item larger", keys: ["Shift+ArrowUp"] },
  { id: "smaller", name: "Pinned or centered item smaller", keys: ["Shift+ArrowDown"] },
  { id: "direction", name: "Reverse the direction", keys: ["D"] },
  { id: "slower", name: "Playback slower", keys: ["["] },
  { id: "faster", name: "Playback faster", keys: ["]"] },
  { id: "slowerStep", name: "Playback slower, by a fixed step", keys: ["{"] },
  { id: "fasterStep", name: "Playback faster, by a fixed step", keys: ["}"] },
  { id: "retile", name: "Lay the wall out again", keys: ["R"] },
  { id: "save", name: "Save the wall", keys: ["Ctrl+S"] },
  { id: "onTop", name: "Keep above other windows", keys: ["T"] },
  { id: "window", name: "Window or fullscreen", keys: ["F11"] },
  { id: "moveLeft", name: "Move to the display on the left", keys: ["Ctrl+Shift+ArrowLeft"] },
  { id: "moveRight", name: "Move to the display on the right", keys: ["Ctrl+Shift+ArrowRight"] },
  { id: "moveUp", name: "Move to the display above", keys: ["Ctrl+Shift+ArrowUp"] },
  { id: "moveDown", name: "Move to the display below", keys: ["Ctrl+Shift+ArrowDown"] },
  { id: "changes", name: "Show where changes happen", keys: ["G"] },
  { id: "help", name: "The list of keys", keys: ["?", "Shift+H"] },
] as const satisfies readonly { id: string; name: string; keys: readonly string[] }[];

export type Action = (typeof ACTIONS)[number]["id"];
/** the actions whose keys differ from the default; [] leaves an action without any */
export type Binds = Partial<Record<Action, string[]>>;

const DEFAULT_KEYS = Object.fromEntries(ACTIONS.map((a) => [a.id, [...a.keys]])) as Record<Action, string[]>;

export function actionName(a: Action): string {
  return ACTIONS.find((x) => x.id === a)!.name;
}

/** the keys of an action: the user's, or the defaults no other action took */
export function keysOf(binds: Binds, a: Action): string[] {
  if (Array.isArray(binds[a])) return binds[a];
  const taken = new Set(Object.values(binds).flat());
  return DEFAULT_KEYS[a].filter((k) => !taken.has(k));
}

export function isCustom(binds: Binds, a: Action): boolean {
  return Array.isArray(binds[a]);
}

/** `binds` with `keys` as the keys of `a`, taken away from any other action */
function assign(binds: Binds, a: Action, keys: string[]): Binds {
  const out: Binds = {};
  for (const { id } of ACTIONS) {
    const list = id === a ? keys : binds[id]?.filter((k) => !keys.includes(k));
    if (list && list.join("\n") !== DEFAULT_KEYS[id].join("\n")) out[id] = [...list];
  }
  return out;
}

export const addKey = (binds: Binds, a: Action, key: string) => assign(binds, a, [...keysOf(binds, a).filter((k) => k !== key), key]);
export const removeKey = (binds: Binds, a: Action, key: string) => assign(binds, a, keysOf(binds, a).filter((k) => k !== key));
export const resetKeys = (binds: Binds, a: Action) => assign(binds, a, DEFAULT_KEYS[a]);

/** key to action, for the wall */
export function keymap(binds: Binds): Map<string, Action> {
  return new Map(ACTIONS.flatMap(({ id }) => keysOf(binds, id).map((k) => [k, id] as [string, Action])));
}

/** The action for a pressed key or button. Shift with a key that has no
 * action of its own does what the key does alone. */
export function actionFor(map: Map<string, Action>, key: string): Action | undefined {
  return map.get(key) ?? (key.startsWith("Shift+") ? map.get(key.slice(6)) : undefined);
}

type Mods = { ctrlKey: boolean; altKey: boolean; shiftKey: boolean };
const withMods = (e: Mods, name: string, shift = e.shiftKey) => `${e.ctrlKey ? "Ctrl+" : ""}${e.altKey ? "Alt+" : ""}${shift ? "Shift+" : ""}${name}`;

/** keys that are only pressed along with others, or name no key */
const NO_KEY = new Set(["Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock", "NumLock", "ScrollLock", "Fn", "Dead", "Process", "Unidentified"]);

export function keyBind(e: KeyboardEvent): string | null {
  const k = e.key;
  if (e.metaKey || NO_KEY.has(k)) return null;
  // AltGr types a character, and Windows reports it as Ctrl+Alt
  if (k.length === 1 && e.getModifierState("AltGraph")) return k;
  if (k === " ") return withMods(e, "Space");
  if (k.length > 1) return withMods(e, k);
  const letter = k.toLowerCase() !== k.toUpperCase();
  return withMods(e, letter ? k.toUpperCase() : k, letter && e.shiftKey);
}

/** the middle, back and forward buttons; the left and right ones keep their use */
export function mouseBind(e: PointerEvent): string | null {
  if (e.pointerType !== "mouse") return null;
  const name = { 1: "Mouse3", 3: "Mouse4", 4: "Mouse5" }[e.button];
  return name ? withMods(e, name) : null;
}

/** Shift+wheel stays the zoom of pinned and centered tiles */
export function wheelBind(e: WheelEvent): string | null {
  if (e.shiftKey || !e.deltaY) return null;
  return withMods(e, e.deltaY < 0 ? "WheelUp" : "WheelDown");
}

const CAPS: Record<string, string> = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  "-": "−",
  Mouse3: "Middle click",
  Mouse4: "Mouse 4",
  Mouse5: "Mouse 5",
  WheelUp: "Wheel ↑",
  WheelDown: "Wheel ↓",
  PageUp: "PgUp",
  PageDown: "PgDn",
};

/** a bind as the keys to draw: "Ctrl+Shift+ArrowUp" is Ctrl, Shift, ↑ */
export function caps(key: string): string[] {
  const m = /^(Ctrl\+)?(Alt\+)?(Shift\+)?(.+)$/.exec(key);
  if (!m) return [key];
  return [m[1] && "Ctrl", m[2] && "Alt", m[3] && "Shift", CAPS[m[4]] ?? m[4]].filter((c): c is string => !!c);
}

/** the first key of an action in a sentence: "Shift+M"; "" when it has none */
export function keyText(binds: Binds, a: Action): string {
  const k = keysOf(binds, a)[0];
  return k ? caps(k).join("+") : "";
}
