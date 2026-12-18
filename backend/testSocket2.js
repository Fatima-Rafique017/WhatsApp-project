const { io } = require("socket.io-client");

const TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZiMDk3YzBiNWZhYWFmMjgyM2E1ZWQ2NSIsImlhdCI6MTc5NjcyNjAwNSwiZXhwIjoxNzk3MzMwODA1fQ.v1PwRojP1cfctwpftrW9144TL6DNXx03uy5ObYZXjQA";


// Automatically accept incoming calls
const AUTO_ACCEPT = true;

// Connect Socket
const socket = io("http://localhost:5000", {
    auth: {
        token: TOKEN,
    },
});

// SOCKET CONNECTED
socket.on("connect", () => {
    console.log("User B (FatimaRafique) connected:", socket.id);
});

// TYPING
socket.on("userTyping", (data) => {
    console.log("User A is typing:", data);
});

socket.on("userStoppedTyping", (data) => {
    console.log("User A stopped typing:", data);
});

// RECEIVE NEW MESSAGE
socket.on("newMessage", (message) => {
    console.log("New message received:", message);

    socket.emit("messageReceived", {
        messageId: message._id,
    });

    console.log("Delivery acknowledgement sent!");
});

// MESSAGE DELIVERED
socket.on("messageDelivered", (data) => {
    console.log("Message delivered:", data);
});

// PENDING MESSAGES
socket.on("pendingMessages", (messages) => {
    console.log("Pending messages:", messages);

    messages.forEach((message) => {
        socket.emit("messageReceived", {
            messageId: message._id,
        });
    });
});

// INCOMING AUDIO / VIDEO CALL
socket.on("incomingCall", (data) => {
    console.log("INCOMING CALL RECEIVED!");
    console.log("Caller ID:", data.callerId);
    console.log("Caller Name:", data.callerName);
    console.log("Call Type:", data.callType);
    console.log("Call ID:", data.callId);
    console.log("Offer:", data.offer);

    const callId = data.callId;

    if (AUTO_ACCEPT) {
        console.log("Accepting call...");

        socket.emit("acceptCall", {
            callId,
            answer: {
                type: "answer",
                sdp: "test-answer-sdp"
            }
        });
    } else {
        console.log("Rejecting call...");

        socket.emit("rejectCall", {
            callId
        });
    }
});

// CALL CONNECTED
socket.on("callConnected", (data) => {
    console.log("Call connected:", data);
});

// RECEIVE ICE CANDIDATE
socket.on("iceCandidate", (data) => {
    console.log("ICE candidate received from User A:", data);

    socket.emit("iceCandidate", {
        callId: data.callId,
        candidate: {
            candidate: "test-ice-candidate-B",
            sdpMid: "0",
            sdpMLineIndex: 0
        }
    });

    console.log("ICE candidate sent from User B!");
});

// CALL REJECTED
socket.on("callRejected", (data) => {
    console.log("Call rejected:", data);
});

// CALL ENDED
socket.on("callEnded", (data) => {
    console.log("Call ended:", data);
});

// CALL ERRORS
socket.on("callError", (data) => {
    console.log("Call error:", data);
});

// CONNECTION ERROR
socket.on("connect_error", (error) => {
    console.log("Connection error:", error.message);
});

// DISCONNECT
socket.on("disconnect", (reason) => {
    console.log("User B disconnected:", reason);
});
