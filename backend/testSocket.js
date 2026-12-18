
const { io } = require("socket.io-client");


const TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZiMDk1ZmJjNzJhZDVmZjFlZjAwYTUzYyIsImlhdCI6MTc5NjM5Mjk1OSwiZXhwIjoxNzk2OTk3NzU5fQ.e1HKGKOm3FYOyjkm8myigS6zAJcDE0zApbYeS0lhxWE";

// User B: FatimaRafique ki ID
const RECEIVER_ID = "6b097c0b5faaaf2823a5ed65";

// Conversation ID
const CONVERSATION_ID = "6b097d6a7c03c3280021f6ee";

// Connect Socket
const socket = io("http://localhost:5000", {
    auth: {
        token: TOKEN,
    },
});

// SOCKET CONNECTED
socket.on("connect", () => {
    console.log("User A (Fatima) connected:", socket.id);

    // TYPING TEST
    console.log("ABOUT TO SEND TYPING:", CONVERSATION_ID);

    socket.emit("typing", {
        conversationId: CONVERSATION_ID
    });

    console.log("TYPING EVENT SENT");

    // STOP TYPING AFTER 5 SECONDS
    setTimeout(() => {
        console.log("ABOUT TO SEND STOP TYPING:", CONVERSATION_ID);

        socket.emit("stopTyping", {
            conversationId: CONVERSATION_ID
        });

        console.log("STOP TYPING EVENT SENT");
    }, 5000);

    // START VIDEO CALL AFTER 2 SECONDS
    setTimeout(() => {
        startCall("video");
    }, 2000);
});

// START AUDIO / VIDEO CALL
function startCall(callType = "video") {
    socket.emit("callUser", {
        receiverId: RECEIVER_ID,
        conversationId: CONVERSATION_ID,
        callType: callType,
        offer: {
            type: "offer",
            sdp: "test-offer-sdp"
        }
    });

    console.log(`${callType} call request sent!`);
}

// TYPING EVENTS
socket.on("userTyping", (data) => {
    console.log("User is typing:", data);
});

socket.on("userStoppedTyping", (data) => {
    console.log("User stopped typing:", data);
});

// CALL EVENTS
socket.on("callInitiated", (data) => {
    console.log("Call initiated:", data);
});

socket.on("callError", (data) => {
    console.log("Call error:", data);
});

socket.on("callAccepted", (data) => {
    console.log("Call accepted by User B:", data);

    const callId = data.callId;

    socket.emit("iceCandidate", {
        callId,
        candidate: {
            candidate: "test-ice-candidate-A",
            sdpMid: "0",
            sdpMLineIndex: 0
        }
    });

    console.log("ICE candidate sent from User A!");

    setTimeout(() => {
        socket.emit("endCall", {
            callId
        });

        console.log("Call ended by User A!");
    }, 10000);
});

socket.on("callRejected", (data) => {
    console.log("User B rejected call:", data);
});

socket.on("iceCandidate", (data) => {
    console.log("ICE candidate received:", data);
});

socket.on("callEnded", (data) => {
    console.log("Call ended notification:", data);
});

// CONNECTION EVENTS
socket.on("connect_error", (error) => {
    console.log("Connection error:", error.message);
});

socket.on("disconnect", (reason) => {
    console.log("User A disconnected:", reason);
});