
import React, { useRef, useState } from "react";
import { Play, Pause } from "lucide-react";

const SERVER_URL = "http://localhost:5000";

const waveformBars = [
  12, 20, 15, 28, 18, 34, 22, 15, 30, 40,
  24, 17, 32, 22, 38, 18, 27, 42, 20, 30,
  15, 35, 24, 18, 32, 22, 40, 16, 28, 20
];

const playbackSpeeds = [1, 1.5, 2];

const VoiceMessagePlayer = ({ src }) => {
  const audioRef = useRef(null);

  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);

  const audioUrl = src?.startsWith("http")
    ? src
    : `${SERVER_URL}${src?.startsWith("/") ? "" : "/"}${src}`;

  const togglePlayback = async () => {
    const audio = audioRef.current;

    if (!audio) return;

    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      try {
        await audio.play();
        setPlaying(true);
      } catch (error) {
        console.error("Audio playback error:", error);
      }
    }
  };

  const changeSpeed = () => {
    const nextIndex = (speedIndex + 1) % playbackSpeeds.length;
    const nextSpeed = playbackSpeeds[nextIndex];

    setSpeedIndex(nextIndex);

    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }
  };

  const formatTime = (time) => {
    if (!Number.isFinite(time)) return "0:00";

    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);

    return `${minutes}:${String(seconds).padStart(2, "0")}`;
  };

  const progress = duration
    ? (currentTime / duration) * 100
    : 0;

  return (
    <div className="voice-message-player">
      <audio
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        onLoadedMetadata={(e) =>
          setDuration(e.currentTarget.duration)
        }
        onTimeUpdate={(e) =>
          setCurrentTime(e.currentTarget.currentTime)
        }
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
      />

      <button
        type="button"
        className="voice-play-button"
        onClick={togglePlayback}
        title={playing ? "Pause voice message" : "Play voice message"}
      >
        {playing ? <Pause size={20} /> : <Play size={20} />}
      </button>

      <div className="voice-waveform-section">
        <div className="voice-waveform">
          {waveformBars.map((height, index) => (
            <span
              key={index}
              className={
                (index / waveformBars.length) * 100 <= progress
                  ? "wave-bar played"
                  : "wave-bar"
              }
              style={{ height: `${height}px` }}
            />
          ))}
        </div>

        <div className="voice-time">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      <button
        type="button"
        className="voice-speed-button"
        onClick={changeSpeed}
        title="Change playback speed"
      >
        {playbackSpeeds[speedIndex]}×
      </button>
    </div>
  );
};

export default VoiceMessagePlayer;
