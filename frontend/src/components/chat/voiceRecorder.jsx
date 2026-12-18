
import React, { useRef, useState } from "react";
import { Mic, Square, Trash2, Send } from "lucide-react";

const VoiceRecorder = ({
  onRecordingComplete,
  disabled = false
}) => {
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);

  const [recording, setRecording] = useState(false);
  const [audioFile, setAudioFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [seconds, setSeconds] = useState(0);
  const timerRef = useRef(null);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true
      });

      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm"
        });

        const file = new File(
          [blob],
          `voice-message-${Date.now()}.webm`,
          { type: blob.type }
        );

        const url = URL.createObjectURL(blob);

        setAudioFile(file);
        setAudioUrl(url);

        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };

      recorder.start();
      setRecording(true);
      setSeconds(0);

      timerRef.current = setInterval(() => {
        setSeconds((previous) => previous + 1);
      }, 1000);

    } catch (error) {
      console.error("Microphone error:", error);
      alert("Microphone permission allow karo.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }

    clearInterval(timerRef.current);
    setRecording(false);
  };

  const cancelRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }

    clearInterval(timerRef.current);

    streamRef.current?.getTracks().forEach((track) => track.stop());

    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }

    setRecording(false);
    setAudioFile(null);
    setAudioUrl("");
    setSeconds(0);
  };

  const sendRecording = () => {
    if (!audioFile) return;

    onRecordingComplete(audioFile);

    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }

    setAudioFile(null);
    setAudioUrl("");
    setSeconds(0);
  };

  const formatTime = (value) => {
    const minutes = Math.floor(value / 60);
    const remainingSeconds = value % 60;

    return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
  };

  return (
    <div className="voice-recorder">

      {!recording && !audioFile && (
        <button
          type="button"
          className="voice-record-button"
          onClick={startRecording}
          disabled={disabled}
          title="Record voice message"
        >
          <Mic size={21} />
        </button>
      )}

      {recording && (
        <div className="voice-recording-controls">
          <span className="recording-indicator">●</span>

          <span>{formatTime(seconds)}</span>

          <button
            type="button"
            onClick={stopRecording}
            title="Stop recording"
          >
            <Square size={18} />
          </button>

          <button
            type="button"
            onClick={cancelRecording}
            title="Cancel recording"
          >
            <Trash2 size={18} />
          </button>
        </div>
      )}

      {audioFile && (
        <div className="voice-recording-preview">
          <audio controls src={audioUrl} />

          <button
            type="button"
            onClick={cancelRecording}
            title="Delete recording"
          >
            <Trash2 size={18} />
          </button>

          <button
            type="button"
            onClick={sendRecording}
            title="Send voice message"
          >
            <Send size={19} />
          </button>
        </div>
      )}

    </div>
  );
};

export default VoiceRecorder;
