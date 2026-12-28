<script lang="ts">
  // Right-click on a tile, a feed item or the open item: what to do with that
  // file. The wall decides what each action means; this only lays out the
  // menu, keeps it on screen, and closes it on a click elsewhere.
  import { onMount } from "svelte";
  import { isUrl } from "$lib/api";
  import type { Media } from "$lib/queue.svelte";
  import { I } from "$lib/icons";
  import { keyText, type Action } from "$lib/binds";
  import { settings } from "$lib/settings.svelte";
  import CenterIcon from "./CenterIcon.svelte";

  export type MenuAction = "reveal" | "open" | "center" | "uncenter" | "prev" | "next" | "stack" | "remove" | "hide";

  interface Props {
    media: Media;
    x: number;
    y: number;
    /** this item is in the center now */
    centered?: boolean;
    /** it is in a tile of Mosaic, Dynamic or Grid, which can go back and
     * forward; `back`: the tile has an earlier item. Null otherwise. */
    steps?: { back: boolean } | null;
    onaction: (a: MenuAction) => void;
    onclose: () => void;
  }

  let { media, x, y, centered = false, steps = null, onaction, onclose }: Props = $props();

  let el = $state<HTMLDivElement>();
  let w = $state(0);
  let h = $state(0);
  // open toward the room there is, as native menus do
  const left = $derived(x + w > innerWidth - 6 ? Math.max(6, x - w) : x);
  const top = $derived(y + h > innerHeight - 6 ? Math.max(6, y - h) : y);
  const remote = $derived(isUrl(media.path));

  function pick(a: MenuAction) {
    onaction(a);
    onclose();
  }

  /** Eat the click that ends the press which closed the menu. It comes
   * after pointerup; if none comes (the press was a drag), stop waiting
   * shortly after the pointer is released. */
  function swallowClick(pointer: number) {
    const click = (e: MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      done();
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const released = (e: PointerEvent) => {
      if (e.pointerId === pointer) timer = setTimeout(done, 400);
    };
    const done = () => {
      clearTimeout(timer);
      window.removeEventListener("click", click, true);
      window.removeEventListener("pointerup", released, true);
      window.removeEventListener("pointercancel", released, true);
    };
    window.addEventListener("click", click, true);
    window.addEventListener("pointerup", released, true);
    window.addEventListener("pointercancel", released, true);
  }

  onMount(() => {
    // A press outside only closes the menu, as with Windows' own menus:
    // it does not also reach the wall (in the viewer, a click on the
    // background would close the viewer too). A right-click still goes on
    // to open the menu again where it is.
    const away = (e: PointerEvent) => {
      if (!el || el.contains(e.target as Node)) return;
      e.stopPropagation();
      swallowClick(e.pointerId);
      onclose();
    };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("blur", onclose);
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("blur", onclose);
    };
  });
</script>

{#snippet key(a: Action)}
  {@const k = keyText(settings.s.binds, a)}
  {#if k}<kbd>{k}</kbd>{/if}
{/snippet}

<div
  bind:this={el}
  bind:clientWidth={w}
  bind:clientHeight={h}
  class="menu"
  style:left="{left}px"
  style:top="{top}px"
  role="menu"
  tabindex="-1"
  oncontextmenu={(e) => e.preventDefault()}
>
  <div class="head" title={media.path}>
    <span class="name">{media.name}</span>
    <span class="dim">{media.w}×{media.h}</span>
  </div>
  <button role="menuitem" disabled={remote} onclick={() => pick("reveal")}>
    <span class="nf">{I.folderOpen}</span>Show in Explorer{@render key("reveal")}
  </button>
  <button role="menuitem" onclick={() => pick("open")}>
    <span class="nf">{I.external}</span>Open in default app
  </button>
  {#if centered}
    <button role="menuitem" onclick={() => pick("uncenter")}>
      <span class="ci"><CenterIcon /></span>Stop centering it{@render key("center")}
    </button>
  {:else}
    <button role="menuitem" onclick={() => pick("center")}>
      <span class="ci"><CenterIcon /></span>Make it the centered media{@render key("center")}
    </button>
  {/if}
  <button role="menuitem" onclick={() => pick("stack")}>
    <span class="nf">{I.layers}</span>Stack it<span class="note">copies side by side</span>
  </button>
  {#if steps}
    <hr />
    <button role="menuitem" disabled={!steps.back} onclick={() => pick("prev")}>
      <span class="nf">{I.stepBackward}</span>Previous item{@render key("prev")}
    </button>
    <button role="menuitem" onclick={() => pick("next")}>
      <span class="nf">{I.stepForward}</span>Next item{@render key("next")}
    </button>
  {/if}
  <hr />
  <button role="menuitem" onclick={() => pick("remove")}>
    <span class="nf">{I.eyeSlash}</span>Remove from wall<span class="note">until you go back to setup</span>
  </button>
  <button role="menuitem" class="danger" onclick={() => pick("hide")}>
    <span class="nf">{I.ban}</span>Never show again<span class="note">undo in setup</span>
  </button>
</div>

<style>
  .menu {
    position: fixed;
    z-index: 60;
    min-width: 230px;
    max-width: 340px;
    padding: 5px;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--bg-panel);
    box-shadow:
      0 1px 2px rgba(0, 0, 0, 0.4),
      0 10px 28px rgba(0, 0, 0, 0.45);
    font-size: 12.5px;
    color: var(--text-primary);
    animation: in 90ms ease-out both;
    outline: none;
  }
  @keyframes in {
    from { opacity: 0; transform: translateY(-3px); }
  }
  .head {
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding: 5px 8px 7px;
    margin-bottom: 3px;
    border-bottom: 1px solid var(--border-muted);
  }
  .name {
    font-family: var(--mono);
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }
  .dim {
    flex: none;
    color: var(--text-muted);
    font-family: var(--mono);
    font-size: 11px;
  }
  button {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 6px 8px;
    border: 0;
    border-radius: var(--radius-sm);
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  button:hover:not(:disabled) {
    background: var(--bg-selected-active);
  }
  button:disabled {
    color: var(--text-muted);
    cursor: default;
  }
  button .ci {
    display: inline-flex;
    width: 14px;
    justify-content: center;
    color: var(--purple);
    font-size: 12px;
  }
  button .nf {
    width: 14px;
    text-align: center;
    color: var(--text-secondary);
  }
  .danger .nf {
    color: var(--orange);
  }
  kbd,
  .note {
    margin-left: auto;
    padding-left: 12px;
    color: var(--text-muted);
    font-size: 11px;
  }
  hr {
    margin: 4px 2px;
    border: 0;
    border-top: 1px solid var(--border-muted);
  }
</style>
