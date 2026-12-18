
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback
} from "react";

import { useNavigate } from "react-router-dom";
import { useSocket } from "./socketContext";

const CallContext = createContext(null);

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" }
  ]
};

export const CallProvider = ({ children }) => {
  const { socket } = useSocket();
  const navigate = useNavigate();

  const peerRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const pendingLocalCandidatesRef = useRef([]);
  const activeCallIdRef = useRef(null);

  const [call, setCall] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [callStatus, setCallStatus] = useState("idle");
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);

  const cleanup = useCallback(() => {
    if (peerRef.current) {
      peerRef.current.ontrack = null;
      peerRef.current.onicecandidate = null;
      peerRef.current.onconnectionstatechange = null;
      peerRef.current.close();
      peerRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        track.stop();
      });

      localStreamRef.current = null;
    }

    activeCallIdRef.current = null;
    pendingCandidatesRef.current = [];
    pendingLocalCandidatesRef.current = [];

    setCall(null);
    setIncomingCall(null);
    setLocalStream(null);
    setRemoteStream(null);
    setCallStatus("idle");
    setIsMuted(false);
    setIsCameraOff(false);
  }, []);

  const getMedia = async (type) => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: type === "video"
    });

    localStreamRef.current = stream;
    setLocalStream(stream);

    return stream;
  };

  const flushLocalCandidates = useCallback(() => {
    const callId = activeCallIdRef.current;

    if (!socket || !callId) return;

    const candidates = [...pendingLocalCandidatesRef.current];
    pendingLocalCandidatesRef.current = [];

    candidates.forEach(candidate => {
      socket.emit("iceCandidate", {
        callId,
        candidate
      });
    });
  }, [socket]);

  const flushRemoteCandidates = useCallback(async () => {
    const peer = peerRef.current;

    if (!peer || !peer.remoteDescription) return;

    const candidates = [...pendingCandidatesRef.current];
    pendingCandidatesRef.current = [];

    for (const candidate of candidates) {
      try {
        await peer.addIceCandidate(
          new RTCIceCandidate(candidate)
        );
      } catch (error) {
        console.error("Remote ICE Candidate Error:", error);
      }
    }
  }, []);

  const createPeer = useCallback(() => {
    const peer = new RTCPeerConnection(ICE_SERVERS);

    peerRef.current = peer;

    peer.ontrack = (event) => {
      const stream = event.streams[0];

      if (stream) {
        setRemoteStream(stream);
      }
    };

    peer.onicecandidate = (event) => {
      if (!event.candidate) return;

      const callId = activeCallIdRef.current;

      if (!callId) {
        pendingLocalCandidatesRef.current.push(
          event.candidate.toJSON()
        );
        return;
      }

      socket?.emit("iceCandidate", {
        callId,
        candidate: event.candidate
      });
    };

    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "connected") {
        setCallStatus("connected");
      }

      if (
        peer.connectionState === "failed" ||
        peer.connectionState === "closed"
      ) {
        setCallStatus("ended");
      }
    };

    return peer;
  }, [socket]);

  // Start outgoing audio/video call
  const startCall = useCallback(async ({
    receiverId,
    receiverName,
    receiverPicture,
    conversationId,
    callType
  }) => {

    // Check contact data immediately
    console.log("START CALL RECEIVED DATA:", {
      receiverId,
      receiverName,
      receiverPicture,
      conversationId,
      callType
    });

    if (!socket || !receiverId || !conversationId) {
      console.error("Missing call details:", {
        socket: !!socket,
        receiverId,
        conversationId
      });
      return;
    }

    if (callType !== "audio" && callType !== "video") {
      console.error("Invalid call type");
      return;
    }

    // Save contact details before media starts
    setCall({
      receiverId,
      receiverName: receiverName || "Unknown User",
      receiverPicture: receiverPicture || "",
      conversationId,
      callType,
      direction: "outgoing"
    });

    try {
      setCallStatus("connecting");

      const stream = await getMedia(callType);
      const peer = createPeer();

      stream.getTracks().forEach(track => {
        peer.addTrack(track, stream);
      });

      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);

      console.log("OUTGOING CALL CONTACT:", {
        receiverId,
        receiverName,
        receiverPicture,
        conversationId,
        callType
      });

      navigate(`/call/${conversationId}`);

      socket.emit("callUser", {
        receiverId,
        conversationId,
        callType,
        offer: peer.localDescription
      });

    } catch (error) {
      console.error("Start Call Error:", error);
      cleanup();
      alert(error.message || "Unable to start call");
    }
  }, [socket, createPeer, cleanup, navigate]);

  // Accept incoming call
  const acceptCall = useCallback(async () => {
    if (!socket || !incomingCall) return;

    try {
      activeCallIdRef.current = incomingCall.callId;

      const stream = await getMedia(incomingCall.callType);
      const peer = createPeer();

      stream.getTracks().forEach(track => {
        peer.addTrack(track, stream);
      });

      await peer.setRemoteDescription(
        new RTCSessionDescription(incomingCall.offer)
      );

      await flushRemoteCandidates();

      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);

      setCall({
        ...incomingCall,
        direction: "incoming"
      });

      navigate(`/call/${incomingCall.conversationId}`);

      socket.emit("acceptCall", {
        callId: incomingCall.callId,
        answer: peer.localDescription
      });

      setIncomingCall(null);
      setCallStatus("connecting");

    } catch (error) {
      console.error("Accept Call Error:", error);
      cleanup();
      alert(error.message || "Unable to accept call");
    }
  }, [
    socket,
    incomingCall,
    createPeer,
    cleanup,
    flushRemoteCandidates,
    navigate
  ]);

  // Reject incoming call
  const rejectCall = useCallback(() => {
    if (!socket || !incomingCall) return;

    socket.emit("rejectCall", {
      callId: incomingCall.callId
    });

    activeCallIdRef.current = null;
    pendingCandidatesRef.current = [];
    pendingLocalCandidatesRef.current = [];

    setIncomingCall(null);
    setCallStatus("idle");
  }, [socket, incomingCall]);

  // End active call
  const endCall = useCallback(() => {
    const callId = activeCallIdRef.current || call?.callId;

    if (socket && callId) {
      socket.emit("endCall", { callId });
    }

    cleanup();
  }, [socket, call, cleanup]);

  // Mute / unmute microphone
  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;

    if (!stream) return;

    const audioTrack = stream.getAudioTracks()[0];

    if (!audioTrack) return;

    audioTrack.enabled = !audioTrack.enabled;
    setIsMuted(!audioTrack.enabled);
  }, []);

  // Camera on / off
  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;

    if (!stream) return;

    const videoTrack = stream.getVideoTracks()[0];

    if (!videoTrack) return;

    videoTrack.enabled = !videoTrack.enabled;
    setIsCameraOff(!videoTrack.enabled);
  }, []);

  // Socket events
  useEffect(() => {
    if (!socket) return;

    const handleIncomingCall = (data) => {
      activeCallIdRef.current = data.callId;
      setIncomingCall(data);
      setCallStatus("ringing");
    };

    const handleCallInitiated = (data) => {
      activeCallIdRef.current = data.callId;

      setCall(previous => ({
        ...previous,
        ...data,
        receiverName: previous?.receiverName || "Unknown User",
        receiverPicture: previous?.receiverPicture || ""
      }));

      setCallStatus("ringing");

      flushLocalCandidates();
    };

    const handleCallAccepted = async (data) => {
      const peer = peerRef.current;

      if (!peer) return;

      try {
        await peer.setRemoteDescription(
          new RTCSessionDescription(data.answer)
        );

        await flushRemoteCandidates();

        setCallStatus("connecting");
      } catch (error) {
        console.error("Call Accepted Error:", error);
      }
    };

    const handleIceCandidate = async (data) => {
      if (
        activeCallIdRef.current &&
        String(data.callId) !== String(activeCallIdRef.current)
      ) {
        return;
      }

      if (!data.candidate) return;

      const peer = peerRef.current;

      if (!peer || !peer.remoteDescription) {
        pendingCandidatesRef.current.push(data.candidate);
        return;
      }

      try {
        await peer.addIceCandidate(
          new RTCIceCandidate(data.candidate)
        );
      } catch (error) {
        console.error("ICE Candidate Error:", error);
      }
    };

    const handleCallEnded = () => {
      cleanup();
      navigate("/");
    };

    const handleCallRejected = () => {
      cleanup();
      navigate("/");
      alert("Call was rejected");
    };

    const handleCallMissed = () => {
      cleanup();
      navigate("/");
      alert("Call was not answered");
    };

    socket.on("incomingCall", handleIncomingCall);
    socket.on("callInitiated", handleCallInitiated);
    socket.on("callAccepted", handleCallAccepted);
    socket.on("iceCandidate", handleIceCandidate);
    socket.on("callEnded", handleCallEnded);
    socket.on("callRejected", handleCallRejected);
    socket.on("callMissed", handleCallMissed);

    return () => {
      socket.off("incomingCall", handleIncomingCall);
      socket.off("callInitiated", handleCallInitiated);
      socket.off("callAccepted", handleCallAccepted);
      socket.off("iceCandidate", handleIceCandidate);
      socket.off("callEnded", handleCallEnded);
      socket.off("callRejected", handleCallRejected);
      socket.off("callMissed", handleCallMissed);
    };
  }, [
    socket,
    cleanup,
    flushLocalCandidates,
    flushRemoteCandidates,
    navigate
  ]);

  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  const value = {
    call,
    incomingCall,
    localStream,
    remoteStream,
    callStatus,
    isMuted,
    isCameraOff,
    startCall,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera
  };

  return (
    <CallContext.Provider value={value}>
      {children}
    </CallContext.Provider>
  );
};

export const useCall = () => {
  const context = useContext(CallContext);

  if (!context) {
    throw new Error("useCall must be used inside CallProvider");
  }

  return context;
};

