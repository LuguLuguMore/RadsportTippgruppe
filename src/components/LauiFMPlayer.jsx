import React, { useEffect, useRef, useState } from 'react';
import { Radio, SkipForward, Volume2 } from 'lucide-react';

export default function LauiFMPlayer() {
  const [enabled, setEnabled] = useState(false);
  const [trackTitle, setTrackTitle] = useState('LAUI FM');
  const [volume, setVolume] = useState(0.5);

  const audioRef = useRef(null);
  const queueRef = useRef([]);
  const posRef = useRef(0);

  const playCurrentTrack = (randomSeek = true) => {
    const tracks = queueRef.current;
    if (!tracks.length) return;
    const track = tracks[posRef.current % tracks.length];
    if (!audioRef.current) {
      const a = new Audio();
      a.crossOrigin = 'anonymous';
      a.addEventListener('ended', () => nextTrack());
      audioRef.current = a;
    }
    const audio = audioRef.current;
    audio.src = track.url;
    audio.volume = volume;
    setTrackTitle(track.title);

    const onMeta = () => {
      audio.removeEventListener('loadedmetadata', onMeta);
      if (randomSeek && Number.isFinite(audio.duration) && audio.duration > 40) {
        audio.currentTime = audio.duration * (0.12 + Math.random() * 0.5);
      }
      audio.play().catch(() => {});
    };
    audio.addEventListener('loadedmetadata', onMeta);
    audio.load();
    audio.play().catch(() => {});
  };

  const loadAndPlay = async () => {
    if (!queueRef.current.length) {
      try {
        const res = await fetch('./audio/playlist.json', { cache: 'no-store' });
        const data = await res.json();
        const tracks = [...(data.tracks || [])];
        for (let i = tracks.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [tracks[i], tracks[j]] = [tracks[j], tracks[i]];
        }
        queueRef.current = tracks;
        posRef.current = 0;
      } catch {
        setTrackTitle('Playlist nicht gefunden');
        return;
      }
    }
    playCurrentTrack(true);
  };

  const nextTrack = () => {
    if (!queueRef.current.length) return;
    posRef.current = (posRef.current + 1) % queueRef.current.length;
    playCurrentTrack(true);
  };

  const toggleRadio = () => {
    if (enabled) {
      setEnabled(false);
      if (audioRef.current) audioRef.current.pause();
      setTrackTitle('LAUI FM');
    } else {
      setEnabled(true);
      loadAndPlay();
    }
  };

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    return () => {
      if (audioRef.current) audioRef.current.pause();
    };
  }, []);

  return (
    <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
      <button
        type="button"
        onClick={toggleRadio}
        className={`flex items-center gap-1.5 text-xs font-semibold px-2 py-1 rounded-lg transition ${
          enabled
            ? 'bg-amber-500 text-slate-950'
            : 'text-slate-200 hover:bg-slate-800'
        }`}
        title="LAUI FM Musik-Player"
      >
        <Radio className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">
          {enabled ? 'LAUI FM: AN' : 'LAUI FM'}
        </span>
      </button>

      {enabled && (
        <>
          <span className="text-[11px] text-slate-400 max-w-[120px] truncate hidden md:inline">
            {trackTitle}
          </span>
          <button
            type="button"
            onClick={nextTrack}
            className="p-1 text-slate-300 hover:text-white rounded"
            title="Nächster Song"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <div className="hidden xl:flex items-center gap-1 pl-1">
            <Volume2 className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-14 accent-amber-500"
            />
          </div>
        </>
      )}
    </div>
  );
}
