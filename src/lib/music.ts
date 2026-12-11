"use client";

import { useSyncExternalStore } from "react";

/**
 * Background music.
 *
 * The loop is decoded into an AudioBuffer and played by a looping buffer source, so it
 * repeats with no gap (an <audio loop> would click at the seam), through a gain for
 * volume and fades.
 *
 * Off by default: it only ever starts from the music button, never by itself.
 * The track is downloaded and decoded quietly in the background once the page has
 * settled (`preloadMusic`), so the first press starts it almost instantly.
 */
const SRC = "/media/audio/trap-loop-v2.flac";
const VOLUME = 1; // the track's own loudness
const FADE = 0.4; // seconds

let ctx: AudioContext | null = null;
let gain: GainNode | null = null;
let loading: Promise<void> | null = null;
let decoded: Promise<AudioBuffer> | null = null;

// decoded with an OfflineAudioContext: needs no click and plays in the real context later
function loadBuffer() {
  return (decoded ??= fetch(SRC)
    .then((r) => r.arrayBuffer())
    .then((data) => new OfflineAudioContext(1, 1, 44100).decodeAudioData(data))
    .catch((e) => {
      decoded = null; // let the next attempt (e.g. the click) try again
      throw e;
    }));
}

/** Fetch and decode the track in the background once the page is idle. Skipped on data saver. */
export function preloadMusic() {
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (decoded || conn?.saveData) return () => {};
  const run = () => loadBuffer().catch(() => {});
  const t = window.setTimeout(() => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 3000 });
    else run();
  }, 3000);
  return () => window.clearTimeout(t);
}

let playing = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function setup() {
  // iPhone: play like media, so the silent switch doesn't mute it (iOS 17+)
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "playback";
  ctx = new AudioContext();
  gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);

  const buffer = await loadBuffer();
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(gain);
  source.start();
}

async function start() {
  try {
    if (!ctx) loading = setup();
    await ctx!.resume();
    await loading;
    if (!playing || !ctx || !gain) return; // turned off again while loading
    gain.gain.cancelScheduledValues(ctx.currentTime);
    // quick fade in, so the first press is heard right away; the fade out stays gentle
    gain.gain.setTargetAtTime(VOLUME, ctx.currentTime, 0.04);
  } catch (e) {
    console.warn("Music unavailable:", e);
    playing = false;
    emit();
  }
}

function stop() {
  if (!ctx || !gain) return;
  gain.gain.cancelScheduledValues(ctx.currentTime);
  gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 3);
  // suspend once faded, so the loop keeps its place and costs nothing while paused
  setTimeout(() => !playing && ctx?.suspend(), FADE * 1000 + 50);
}

/** The music button. Runs inside the click, which is what lets the browser start audio. */
export function toggleMusic() {
  playing = !playing;
  emit();
  if (playing) start();
  else stop();
}

export function useMusicPlaying() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => playing,
    () => false,
  );
}
