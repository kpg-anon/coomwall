// The wall's keys, for the help overlay (?) and the preferences dialog, as
// they are bound now (binds.ts). Wall.svelte does what each action says; keep
// the two in step.
import { caps, keysOf, type Action, type Binds } from "./binds";

/** a key drawn as a key, or plain text between keys */
export type KeyPart = { key: string } | { text: string };

export interface KeyRow {
  keys: KeyPart[];
  /** plain words after the keys: "double-click", "right-click" */
  also?: string;
  does: string;
}

const MODES: Action[] = ["mosaic", "ribbon", "cascade", "dynamic", "grid", "stack"];
/** the same physical key as + and −: not shown beside it */
const SAME_KEY: Record<string, string> = { "=": "+", _: "-" };

/** The keys of one or more actions. Actions with one key each and the same
 * modifiers share those: Shift ↑ ↓. */
function parts(binds: Binds, acts: Action[]): KeyPart[] {
  const lists = acts.map((a) => {
    const all = keysOf(binds, a);
    return all.filter((k) => !all.includes(SAME_KEY[k])).map(caps);
  });
  if (acts === MODES && lists.every((l, i) => l.length === 1 && l[0].join() === String(i + 1))) return [{ key: "1" }, { text: "–" }, { key: "6" }];
  const mods = (l: string[][]) => l[0].slice(0, -1);
  if (lists.every((l) => l.length === 1 && mods(l).join() === mods(lists[0]).join())) {
    return [...mods(lists[0]), ...lists.map((l) => l[0][l[0].length - 1])].map((key) => ({ key }));
  }
  const out: KeyPart[] = [];
  lists.forEach((l, i) => {
    if (i) out.push({ text: "·" });
    if (!l.length) out.push({ text: "no key" });
    l.forEach((bind, j) => {
      if (j) out.push({ text: "/" });
      out.push(...bind.map((key) => ({ key })));
    });
  });
  return out;
}

export function wallKeys(rateKeys: "list" | "fine", rateList: number[], binds: Binds): KeyRow[] {
  const list = rateKeys === "list" && rateList.length > 0;
  const row = (acts: Action | Action[], does: string, also?: string): KeyRow => ({ keys: parts(binds, Array.isArray(acts) ? acts : [acts]), does, also });
  return [
    row("pause", "pause or resume this wall"),
    row("pauseAll", "pause or resume every wall"),
    row(MODES, "Mosaic · Ribbon · Cascade · Dynamic · Grid · Stack, without leaving the wall"),
    row(["more", "fewer"], "one more or one fewer tile, row, column or Stack pane"),
    row(["up", "down"], "feed speed · Dynamic: how often · Grid: rows · Mosaic: the centered media's size"),
    row(["larger", "smaller"], "the size of the pinned tile under the pointer, or of the centered media, in any mode"),
    row("direction", "reverse the feed's direction · Stack: row or column"),
    row(["slower", "faster"], list ? `playback speed, slower or faster through ${rateList.map((r) => `${r}×`).join(" ")}` : "playback speed by 0.05"),
    row(["slowerStep", "fasterStep"], `playback speed by ${list ? "0.05" : "0.25"}`),
    row("next", "next item in the tile under the pointer · after going back, forward again to where it was · Stack: the next item"),
    row("prev", "the item that tile showed before; each tile remembers its last 20 · Stack: the item before"),
    row("pin", "pin it: it keeps playing and nothing moves it · Stack: the item loops instead of moving on"),
    { keys: [], also: "Shift+drag", does: "move the picture inside a pinned or centered tile that crops it · Shift+double-click centers it again" },
    { keys: [], also: "Shift+wheel", does: "zoom into a pinned or centered tile, toward the pointer (up to 8×) · Shift+drag then moves around in it" },
    row("flip", "mirror the item under the pointer, left to right · again: back"),
    row("sound", "sound on or off for the item under the pointer; other items keep theirs"),
    row("silence", "sound off for every item, on every wall"),
    row("view", "view it whole: wheel to zoom, drag to pan, R to turn", "double-click"),
    row("center", "make it the centered media, in any mode · on the centered media, or with nothing under the pointer: centering off or on"),
    row("reveal", "show the file in Explorer"),
    { keys: [], also: "right-click", does: "show in Explorer, open in the default app, make it the centered media, stack it, previous or next item in its tile, remove from the wall, never show again" },
    row("onTop", "keep the walls above every other window, or stop"),
    row("window", "this wall in a window, or fullscreen again"),
    row(["moveLeft", "moveRight", "moveUp", "moveDown"], "move this wall to the display on that side; a wall there swaps with it"),
    row("save", "save the wall under a name, to load again from setup · with a wall on each display, every wall"),
    row("retile", "lay the wall out again · Grid: new items · feeds: refill · Stack: turn the panes"),
    row("changes", "show where each change happens"),
    row("help", "these keys"),
    { keys: [{ key: "Esc" }], does: "back to setup" },
  ];
}
