
import { useEffect, useRef, useState } from "react";
import useSocket from "./useSocket";

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" }
  ]
};

const useCall = () => {
  const { socket } = useSocket();

  const peerConnection = useRef(null);
  const localStream = useRef(null);
  const remoteAudio = useRef(null);
  const currentCallId = useRef(null);

  const [call, setCall] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [localMedia, setLocalMedia] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [callStatus, setCallStatus] = useState("idle");
  const [callError, setCallError] = useState("");

  const createPeerConnection = () => {
    const peer = new RTCPeerConnection(ICE_SERVERS);

    peer.ontrack = (event) => {
      setRemoteStream(event.streams[0]);

      if (remoteAudio.current) {
        remoteAudio.current.srcObject = event.streams[0];
      }
    };

    peer.onicecandidate = (event) => {
      if (event.candidate && currentCallId.current) {
        socket?.emit("iceCandidate", {
          callId: currentCallId.current,
          candidate: event.candidate
        });
      }
    };

    peerConnection.current = peer;
    return peer;
  };

  const getMedia = async (callType) => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: callType === "video"
    });

    localStream.current = stream;
    setLocalMedia(stream);

    return stream;
  };

  const startCall = async ({
    receiverId,
    conversationId,
    callType = "audio"
  }) => {
    try {
      if (!socket) throw new Error("Socket is not connected");

      setCallError("");
      setCallStatus("calling");

      const stream = await getMedia(callType);
      const peer = createPeerConnection();

      stream.getTracks().forEach((track) => {
        peer.addTrack(track, stream);
      });

      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);

      socket.emit("callUser", {
        receiverId,
        conversationId,
        callType,
        offer
      });

      setCall({
        receiverId,
        conversationId,
        callType
      });
    } catch (error) {
      console.log("Start Call Error:", error);
      setCallError(error.message);
      setCallStatus("idle");
      cleanupCall();
    }
  };

  const acceptCall = async () => {
    try {
      if (!socket || !incomingCall) return;

      const stream = await getMedia(incomingCall.callType);
      const peer = createPeerConnection();

      stream.getTracks().forEach((track) => {
        peer.addTrack(track, stream);
      });

      await peer.setRemoteDescription(
        new RTCSessionDescription(incomingCall.offer)
      );

      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);

      currentCallId.current = incomingCall.callId;

      socket.emit("acceptCall", {
        callId: incomingCall.callId,
        answer
      });

      setCall(incomingCall);
      setIncomingCall(null);
      setCallStatus("connected");
    } catch (error) {
      console.log("Accept Call Error:", error);
      setCallError(error.message);
      cleanupCall();
    }
  };

  const rejectCall = () => {
    if (!socket || !incomingCall) return;

    socket.emit("rejectCall", {
      callId: incomingCall.callId
    });

    setIncomingCall(null);
    setCallStatus("idle");
  };

  const endCall = () => {
    if (socket && currentCallId.current) {
      socket.emit("endCall", {
        callId: currentCallId.current
      });
    }

    cleanupCall();
  };

  const cleanupCall = () => {
    localStream.current?.getTracks().forEach((track) => track.stop());
    peerConnection.current?.close();

    localStream.current = null;
    peerConnection.current = null;
    currentCallId.current = null;

    setLocalMedia(null);
    setRemoteStream(null);
    setCall(null);
    setIncomingCall(null);
    setCallStatus("idle");
  };

  useEffect(() => {
    if (!socket) return;

    const handleIncomingCall = (data) => {
      currentCallId.current = data.callId;
      setIncomingCall(data);
      setCallStatus("ringing");
    };

    const handleCallInitiated = (data) => {
      currentCallId.current = data.callId;
      setCallStatus("ringing");
    };

    const handleCallAccepted = async (data) => {
      try {
        if (!peerConnection.current) return;

        await peerConnection.current.setRemoteDescription(
          new RTCSessionDescription(data.answer)
        );

        setCallStatus("connected");
      } catch (error) {
        console.log("Call Accepted Error:", error);
        setCallError(error.message);
      }
    };

    const handleIceCandidate = async (data) => {
      if (
        data.senderId === undefined ||
        data.callId !== currentCallId.current ||
        !peerConnection.current ||
        !data.candidate
      ) return;

      try {
        await peerConnection.current.addIceCandidate(
          new RTCIceCandidate(data.candidate)
        );
      } catch (error) {
        console.log("ICE Candidate Error:", error);
      }
    };

    const handleCallEnded = () => cleanupCall();

    const handleCallError = (data) => {
      setCallError(data.message || "Call failed");
      cleanupCall();
    };

    socket.on("incomingCall", handleIncomingCall);
    socket.on("callInitiated", handleCallInitiated);
    socket.on("callAccepted", handleCallAccepted);
    socket.on("iceCandidate", handleIceCandidate);
    socket.on("callEnded", handleCallEnded);
    socket.on("callError", handleCallError);
    socket.on("callRejected", handleCallEnded);
    socket.on("callMissed", handleCallEnded);
    socket.on("missedCall", handleCallEnded);

    return () => {
      socket.off("incomingCall", handleIncomingCall);
      socket.off("callInitiated", handleCallInitiated);
      socket.off("callAccepted", handleCallAccepted);
      socket.off("iceCandidate", handleIceCandidate);
      socket.off("callEnded", handleCallEnded);
      socket.off("callError", handleCallError);
      socket.off("callRejected", handleCallEnded);
      socket.off("callMissed", handleCallEnded);
      socket.off("missedCall", handleCallEnded);
    };
  }, [socket]);

  return {
    call,
    incomingCall,
    localMedia,
    remoteStream,
    remoteAudio,
    callStatus,
    callError,
    startCall,
    acceptCall,
    rejectCall,
    endCall
  };
};

export default useCall;
