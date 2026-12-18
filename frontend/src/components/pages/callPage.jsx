
import React, { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

import {
  PhoneOff,
  Mic,
  MicOff,
  Video,
  VideoOff,
  ArrowLeft,
  User,
} from "lucide-react";

import { useCall } from "../context/callContext";
import "./callPage.css";

const CallPage = () => {
  const navigate = useNavigate();

  const {
    call,
    localStream,
    remoteStream,
    callStatus,
    isMuted,
    isCameraOff,
    toggleMute,
    toggleCamera,
    endCall,
  } = useCall();

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  const isVideoCall = call?.callType === "video";
  const isIncoming = call?.direction === "incoming";

  const contactName = isIncoming
    ? call?.callerName || call?.receiverName
    : call?.receiverName || call?.callerName;

  const contactPicture = isIncoming
    ? call?.callerPicture || call?.receiverPicture
    : call?.receiverPicture || call?.callerPicture;

  const displayName =
    contactName ||
    call?.user?.name ||
    call?.otherUser?.name ||
    call?.name ||
    "Unknown User";

  console.log("CALL PAGE DATA:", call);
  console.log("DISPLAY CONTACT NAME:", displayName);

  const statusText = {
    connecting: "Connecting...",
    ringing: "Ringing...",
    connected: "Connected",
    ended: "Call ended",
    idle: "Waiting...",
  };

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const handleEndCall = () => {
    endCall();
    navigate("/");
  };

  return (
    <div className="call-page">

      <button
        className="call-back-button"
        onClick={() => navigate("/")}
      >
        <ArrowLeft size={19} />
        Back to Chat
      </button>

      <div className="call-screen">

        <div className="call-user-info">

          <div className="call-user-avatar">
            {contactPicture ? (
              <img
                src={`http://localhost:5000${contactPicture}`}
                alt={displayName}
              />
            ) : (
              displayName !== "Unknown User"
                ? displayName.charAt(0).toUpperCase()
                : <User size={42} />
            )}
          </div>

          <h2
            style={{
              display: "block",
              visibility: "visible",
              opacity: 1,
              color: "#ffffff",
              fontSize: "28px",
              fontWeight: "700",
              textAlign: "center",
              margin: "15px 0 8px",
              width: "100%",
              position: "relative",
              zIndex: 10,
            }}
          >
            {displayName}
          </h2>

          <p>
            {isVideoCall ? "Video call" : "Audio call"}
            {" · "}
            {statusText[callStatus] || callStatus}
          </p>

        </div>

        {isVideoCall && (
          <div className="call-video-container">

            <video
              ref={remoteVideoRef}
              className="remote-video"
              autoPlay
              playsInline
            />

            {!remoteStream && (
              <div className="remote-video-placeholder">
                <User size={55} />
                <p>Waiting for other user...</p>
              </div>
            )}

            {localStream && (
              <video
                ref={localVideoRef}
                className="local-video"
                autoPlay
                muted
                playsInline
              />
            )}

          </div>
        )}

        {!isVideoCall && (
          <div className="audio-call-avatar">
            {contactPicture ? (
              <img
                src={`http://localhost:5000${contactPicture}`}
                alt={displayName}
              />
            ) : (
              displayName !== "Unknown User"
                ? displayName.charAt(0).toUpperCase()
                : <User size={75} />
            )}
          </div>
        )}

        <div className="call-controls">

          <button
            className={`call-control-button ${isMuted ? "active" : ""}`}
            onClick={toggleMute}
            title={isMuted ? "Unmute microphone" : "Mute microphone"}
          >
            {isMuted ? <MicOff size={23} /> : <Mic size={23} />}
          </button>

          {isVideoCall && (
            <button
              className={`call-control-button ${isCameraOff ? "active" : ""}`}
              onClick={toggleCamera}
              title={isCameraOff ? "Turn camera on" : "Turn camera off"}
            >
              {isCameraOff ? (
                <VideoOff size={23} />
              ) : (
                <Video size={23} />
              )}
            </button>
          )}

          <button
            className="call-end-button"
            onClick={handleEndCall}
            title="End call"
          >
            <PhoneOff size={24} />
          </button>

        </div>

      </div>
    </div>
  );
};

export default CallPage;

