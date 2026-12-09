// Plays a stored audio file (Materialpool, „Hörverstehen“ on the sheet, audio on a slide): a play button, and with
// room the title, a bar to jump and the time. Only one plays at a time.
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { Pause, Play } from 'lucide-react';
import { Icon } from '../icons';
import { timeLabel } from '../library/material';
import { useImageUrl } from '../storage/images';
import './audio.css';

/** The audio that plays now: starting another one stops it. */
let current: HTMLAudioElement | null = null;

const ICON = { button: 18, bar: 16, stage: 64 } as const;

interface AudioPlayerProps {
  /** The stored file. */
  id: string;
  title?: string;
  /** "button": only the button (on the sheet); "bar": a row (pool, panel); "stage": large, on a slide. */
  size?: keyof typeof ICON;
  className?: string;
}

export function AudioPlayer({ id, title = '', size = 'bar', className = '' }: AudioPlayerProps) {
  const state = useImageUrl(id);
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  // Leaving the page (another slide, another lesson) stops it.
  useEffect(
    () => () => {
      const a = ref.current;
      if (!a) return;
      a.pause();
      if (current === a) current = null;
    },
    [],
  );
  const url = state.status === 'ready' ? state.url : '';
  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (!a.paused) return a.pause();
    if (current && current !== a) current.pause();
    current = a;
    a.play().catch(() => setPlaying(false));
  };
  // Its clicks stay here: they do not select the block, turn the slide or start a drag.
  const keep = (e: SyntheticEvent) => e.stopPropagation();
  const cls = `audio is-${size}${playing ? ' is-playing' : ''}${className ? ' ' + className : ''}`;
  if (state.status === 'missing' && size === 'button') return null;
  if (state.status === 'missing')
    return (
      <span className={cls + ' is-missing'} data-noprint="1">
        Die Audiodatei ist nicht auf diesem Gerät.
      </span>
    );
  const label = playing ? 'Anhalten' : title ? `„${title}“ abspielen` : 'Abspielen';
  const at = Math.min(time, length || 0);
  return (
    <div className={cls} data-noprint="1" onPointerDown={keep} onMouseDown={keep} onClick={keep} onDoubleClick={keep} onTouchStart={keep} onTouchEnd={keep}>
      {url && (
        <audio
          ref={ref}
          src={url}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={(e) => {
            e.currentTarget.currentTime = 0;
            setTime(0);
          }}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setLength(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
        />
      )}
      <button type="button" className="audio-play" disabled={!url} onClick={toggle} aria-label={label} title={label}>
        <Icon icon={playing ? Pause : Play} size={ICON[size]} />
      </button>
      {size !== 'button' && (
        <div className="audio-track">
          {title && <span className="audio-title">{title}</span>}
          <div className="audio-line">
            <input
              type="range"
              className="audio-seek"
              min={0}
              max={length || 1}
              step={0.1}
              value={at}
              disabled={!length}
              aria-label="Stelle im Audio"
              aria-valuetext={`${timeLabel(at)} von ${timeLabel(length)}`}
              style={{ ['--p' as string]: `${length ? (at / length) * 100 : 0}%` }}
              onChange={(e) => {
                const a = ref.current;
                if (!a) return;
                a.currentTime = Number(e.target.value);
                setTime(a.currentTime);
              }}
            />
            <span className="audio-time">
              {timeLabel(at)} / {timeLabel(length)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
