<script lang="ts">
  // One image or video, filling its box. Reports `onready` once its first
  // frame is decoded (so a tile can fade it in without showing an empty
  // frame) and `onended` when a video ends for good. A streamed link's
  // separate sound (media.audioUrl) plays in an <audio> that follows the video.
  import type { Media } from "$lib/queue.svelte";
  import { followVideo } from "$lib/audiosync";
  import SeekBar from "./SeekBar.svelte";

  interface Props {
    media: Media;
    fit?: "cover" | "contain";
    /** object-position in percent; centered when absent */
    position?: { x: number; y: number };
    /** zoomed in this far (1: not zoomed), about the same point as `position` */
    zoom?: number;
    /** mirrored left to right, about the middle of the box */
    flip?: boolean;
    muted?: boolean;
    volume?: number;
    rate?: number;
    paused?: boolean;
    /** native loop, no end event (feeds, pinned tiles) */
    loop?: boolean;
    /** keep replaying a short clip until it has played this many seconds */
    loopUntil?: number;
    onready?: () => void;
    onended?: () => void;
    /** it could not be loaded or played; without this, a failure counts as its end */
    onerror?: (why: string) => void;
    /** a video shows a seek bar along its bottom edge */
    seekbar?: boolean;
  }

  let {
    media,
    fit = "cover",
    position,
    zoom = 1,
    flip = false,
    muted = true,
    volume = 0.6,
    rate = 1,
    paused = false,
    loop = false,
    loopUntil = 0,
    onready,
    onended,
    onerror,
    seekbar = false,
  }: Props = $props();

  const objectPosition = $derived(position ? `${position.x}% ${position.y}%` : undefined);
  // Scaling about the point object-position lines up (x% of the item on x%
  // of the box) keeps that point still, so the zoomed item still covers the
  // box for any position from 0 to 100%: the item's edge moves to
  // (T - z*M) * x%, which is <= 0 whenever z*M >= T.
  // Mirrored, the same picture has to come out reversed about the middle of
  // the box: x goes to T - (O + z(x - O)) with O = T * p, which is a scale of
  // -z about T(1 + p(z - 1)) / (1 + z).
  const zoomed = $derived(zoom > 1.001);
  const transform = $derived(flip ? `scale(${-zoom}, ${zoom})` : zoomed ? `scale(${zoom})` : undefined);
  const origin = $derived.by(() => {
    const { x, y } = position ?? { x: 50, y: 50 };
    if (flip) return `${(100 + x * (zoom - 1)) / (1 + zoom)}% ${y}%`;
    return zoomed ? `${x}% ${y}%` : undefined;
  });

  let video = $state<HTMLVideoElement>();
  let image = $state<HTMLImageElement>();
  /** a streamed link's separate sound (media.audioUrl), kept in step with the video */
  let audio = $state<HTMLAudioElement>();

  /** the <video> or <img>, for Stack to draw its panes from */
  export function element(): HTMLVideoElement | HTMLImageElement | undefined {
    return video ?? image;
  }
  let played = 0;
  let lastTime = 0;
  let readyFired = false;

  function ready() {
    if (readyFired) return;
    readyFired = true;
    onready?.();
  }

  /** play a video again from the start (the watched tile holding its item) */
  export function replay() {
    if (!video) return;
    lastTime = 0;
    video.currentTime = 0;
    video.play().catch(() => {});
  }

  $effect(() => {
    if (!video) return;
    // with a separate sound stream the video itself stays silent
    video.muted = muted || !!audio;
    video.volume = Math.max(0, Math.min(1, volume));
    if (audio) {
      audio.muted = muted;
      audio.volume = Math.max(0, Math.min(1, volume));
    }
  });

  $effect(() => {
    if (!video) return;
    video.defaultPlaybackRate = rate;
    video.playbackRate = rate;
    if (audio) {
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
    }
  });

  $effect(() => {
    if (!video) return;
    if (paused) video.pause();
    else video.play().catch(() => {});
  });

  $effect(() => {
    if (video && audio) return followVideo(video, audio);
  });

  $effect(() => {
    const a = audio;
    return () => {
      if (!a) return;
      a.pause();
      a.removeAttribute("src");
      a.load();
    };
  });

  // Release the decoder when the element goes away. Without this, a long
  // session leaks one decoder per video it has ever shown.
  $effect(() => {
    const v = video;
    return () => {
      if (!v) return;
      v.pause();
      v.removeAttribute("src");
      v.load();
    };
  });

  function loaded() {
    const v = video!;
    if ("requestVideoFrameCallback" in v) v.requestVideoFrameCallback(() => ready());
    else ready();
    // a paused or hidden video may never present a frame
    setTimeout(ready, 1200);
  }

  /** a resumed video carries on where it was saved (not at its very end) */
  function meta() {
    const v = video!;
    const at = media.start ?? 0;
    if (at > 0 && Number.isFinite(v.duration) && at < v.duration - 0.25) {
      v.currentTime = at;
      lastTime = at;
    }
  }

  function time() {
    const t = video!.currentTime;
    const d = t - lastTime;
    if (d > 0 && d < 2) played += d;
    lastTime = t;
  }

  function ended() {
    if (played < loopUntil) {
      lastTime = 0;
      video!.currentTime = 0;
      video!.play().catch(() => {});
      return;
    }
    onended?.();
  }

  function failed() {
    ready();
    const why = video?.error ? `${["", "loading was stopped", "a network error", "it could not be decoded", "the format is not supported"][video.error.code] ?? "an error"}${video.error.message ? ` (${video.error.message})` : ""}` : "it could not be loaded";
    if (onerror) onerror(why);
    else onended?.();
  }
</script>

{#if media.kind === "image"}
  <img bind:this={image} src={media.url} alt="" draggable="false" decoding="async" data-key={media.key} style:object-fit={fit} style:object-position={objectPosition} style:transform={transform} style:transform-origin={origin} onload={ready} onerror={failed} />
{:else}
  <video
    bind:this={video}
    src={media.url}
    data-key={media.key}
    muted
    autoplay={!paused}
    playsinline
    disablepictureinpicture
    preload="auto"
    {loop}
    style:object-fit={fit}
    style:object-position={objectPosition}
    style:transform={transform}
    style:transform-origin={origin}
    onloadedmetadata={meta}
    onloadeddata={loaded}
    ontimeupdate={time}
    onended={ended}
    onerror={failed}
  ></video>
  {#if media.audioUrl}
    <audio bind:this={audio} src={media.audioUrl} preload="auto" {loop}></audio>
  {/if}
  {#if seekbar}<SeekBar {video} />{/if}
{/if}

<style>
  img,
  video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
  }
</style>
