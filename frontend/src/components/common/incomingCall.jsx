
import React from "react";
import { Phone, PhoneOff, Video } from "lucide-react";
import { useCall } from "../context/callContext";
import "./incomingCall.css";

const IncomingCall = () => {
  const {
    incomingCall,
    acceptCall,
    rejectCall,
  } = useCall();

  if (!incomingCall) return null;

  const isVideo = incomingCall.callType === "video";

  return (
    <div className="incoming-call-overlay">
      <div className="incoming-call-card">
        <div className="incoming-call-avatar">
          {incomingCall.callerPicture ? (
            <img
              src={`http://localhost:5000${incomingCall.callerPicture}`}
              alt={incomingCall.callerName}
            />
          ) : (
            incomingCall.callerName?.charAt(0)?.toUpperCase() || "?"
          )}
        </div>

        <h2>{incomingCall.callerName || "Unknown User"}</h2>

        <p>
          {isVideo ? (
            <Video size={17} />
          ) : (
            <Phone size={17} />
          )}
          Incoming {isVideo ? "video" : "audio"} call
        </p>

        <div className="incoming-call-actions">
          <button
            className="incoming-reject-btn"
            onClick={rejectCall}
            title="Reject call"
          >
            <PhoneOff size={23} />
          </button>

          <button
            className="incoming-accept-btn"
            onClick={acceptCall}
            title="Accept call"
          >
            <Phone size={23} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default IncomingCall;
