
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

dotenv.config();

const User = require("./models/User");
const Message = require("./models/Message");
const Conversation = require("./models/Conversation");
const Call = require("./models/Call");

const conversationRoutes = require("./routes/conversationRoutes");
const messageRoutes = require("./routes/messageRoutes");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const callRoutes = require("./routes/callRoutes");

const connectDB = require("./config/db");

const app = express();
const server = http.createServer(app);

// =====================================
// MIDDLEWARE
// =====================================

app.use(cors({
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE"]
}));

app.use(express.json());

// =====================================
// SOCKET.IO SETUP
// =====================================

const io = new Server(server, {
    cors: {
        origin: "http://localhost:5173",
        methods: ["GET", "POST"]
    }
});

app.set("io", io);

// =====================================
// API ROUTES
// =====================================

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/uploads", express.static("uploads"));
app.use("/api/conversations", conversationRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/calls", callRoutes);

// =====================================
// TEST ROUTES
// =====================================

app.get("/", (req, res) => {
    res.send("ChatSphere Backend is Running!");
});

app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "ChatSphere API is working!"
    });
});

// =====================================
// ONLINE USERS TRACKING
// =====================================

const onlineUsers = new Map();

// =====================================
// ACTIVE CALLS TRACKING
// =====================================

const activeCalls = new Map();
const callDetails = new Map();
const callTimers = new Map();

// =====================================
// BLOCKING HELPER
// =====================================

const areUsersBlocked = async (userA, userB) => {

    const blocked = await User.exists({
        $or: [
            {
                _id: userA,
                blockedUsers: userB
            },
            {
                _id: userB,
                blockedUsers: userA
            }
        ]
    });

    return Boolean(blocked);
};

// =====================================
// LAST SEEN PRIVACY HELPER
// =====================================

const canViewerSeeLastSeen = async (
    ownerId,
    viewerId,
    settings
) => {

    const visibility =
        settings?.lastSeenVisibility || "everyone";

    if (visibility === "everyone") {
        return true;
    }

    if (visibility === "nobody") {
        return false;
    }

    if (visibility === "my_contacts") {

        const isContact = await Conversation.exists({
            participants: {
                $all: [ownerId, viewerId]
            }
        });

        return Boolean(isContact);
    }

    return false;
};

// =====================================
// ONLINE / OFFLINE PRIVACY NOTIFICATION
// =====================================

const notifyPresence = async (
    userId,
    isOnline,
    lastSeen = null
) => {

    try {

        const owner = await User.findById(userId)
            .select("privacySettings");

        if (!owner) return;

        const settings = owner.privacySettings || {};

        for (const viewerId of onlineUsers.keys()) {

            if (viewerId === userId) continue;

            let canSee = false;

            if (isOnline) {

                const onlineVisibility =
                    settings.onlineVisibility || "everyone";

                if (onlineVisibility === "everyone") {

                    canSee = true;

                } else if (
                    onlineVisibility === "same_as_last_seen"
                ) {

                    canSee = await canViewerSeeLastSeen(
                        userId,
                        viewerId,
                        settings
                    );
                }

            } else {

                canSee = await canViewerSeeLastSeen(
                    userId,
                    viewerId,
                    settings
                );
            }

            if (!canSee) continue;

            if (isOnline) {

                io.to(viewerId).emit("userOnline", {
                    userId,
                    isOnline: true
                });

            } else {

                io.to(viewerId).emit("userOffline", {
                    userId,
                    isOnline: false,
                    lastSeen
                });

            }
        }

    } catch (error) {

        console.error(
            "Presence privacy error:",
            error.message
        );
    }
};

// =====================================
// SYNC EXISTING ONLINE USERS TO NEW VIEWER
// =====================================

const syncPresenceForViewer = async (viewerId) => {

    try {

        for (const ownerId of onlineUsers.keys()) {

            if (ownerId === viewerId) continue;

            const owner = await User.findById(ownerId)
                .select("privacySettings");

            if (!owner) continue;

            const settings = owner.privacySettings || {};

            const onlineVisibility =
                settings.onlineVisibility || "everyone";

            let canSee = false;

            if (onlineVisibility === "everyone") {

                canSee = true;

            } else if (
                onlineVisibility === "same_as_last_seen"
            ) {

                canSee = await canViewerSeeLastSeen(
                    ownerId,
                    viewerId,
                    settings
                );
            }

            if (canSee) {

                io.to(viewerId).emit("userOnline", {
                    userId: ownerId,
                    isOnline: true
                });

            }
        }

    } catch (error) {

        console.error(
            "Sync presence error:",
            error.message
        );
    }
};

// =====================================
// SOCKET.IO JWT AUTHENTICATION
// =====================================

io.use(async (socket, next) => {

    try {

        const token = socket.handshake.auth?.token;

        if (!token) {
            return next(
                new Error("Authentication error: Token missing")
            );
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        const user = await User.findById(decoded.id)
            .select("-password");

        if (!user) {
            return next(
                new Error("Authentication error: User not found")
            );
        }

        socket.user = user;

        next();

    } catch (error) {

        next(
            new Error("Authentication error: Invalid token")
        );
    }
});

// =====================================
// SOCKET CONNECTION
// =====================================

io.on("connection", async (socket) => {

    const userId = socket.user._id.toString();

    try {

        // =====================================
        // JOIN PERSONAL ROOM
        // =====================================

        socket.join(userId);

        console.log("User connected:", userId);
        console.log("Socket ID:", socket.id);

        // =====================================
        // ADD SOCKET TO ACTIVE CONNECTIONS
        // =====================================

        let userSockets = onlineUsers.get(userId);

        if (!userSockets) {
            userSockets = new Set();
            onlineUsers.set(userId, userSockets);
        }

        const wasOffline = userSockets.size === 0;

        userSockets.add(socket.id);

        if (wasOffline) {

            await User.findByIdAndUpdate(userId, {
                isOnline: true
            });

            await notifyPresence(userId, true);

            console.log("User is online:", userId);
        }

        // =====================================
        // SYNC ALREADY ONLINE USERS
        // =====================================

        await syncPresenceForViewer(userId);

        console.log("Online users synced for:", userId);

        // =====================================
        // TYPING INDICATOR
        // =====================================

        socket.on("typing", async (data) => {

            console.log("TYPING EVENT RECEIVED:", data);

            try {

                const { conversationId } = data || {};

                if (
                    !conversationId ||
                    !Message.db.base.Types.ObjectId.isValid(
                        conversationId
                    )
                ) {
                    console.log(
                        "Invalid conversation ID:",
                        conversationId
                    );

                    return;
                }

                const conversation = await Conversation.findOne({
                    _id: conversationId,
                    participants: userId
                });

                if (!conversation) {
                    console.log(
                        "Conversation not found for user:",
                        userId
                    );

                    return;
                }

                const receiverIds = conversation.participants
                    .filter(
                        participant =>
                            participant.toString() !== userId
                    )
                    .map(participant => participant.toString());

                for (const receiverId of receiverIds) {

                    const isBlocked = await areUsersBlocked(
                        userId,
                        receiverId
                    );

                    if (isBlocked) {

                        console.log(
                            "Typing blocked between:",
                            userId,
                            receiverId
                        );

                        continue;
                    }

                    io.to(receiverId).emit("userTyping", {
                        userId,
                        conversationId,
                        isTyping: true
                    });

                    console.log(
                        "Typing event sent to:",
                        receiverId
                    );
                }

                console.log("User started typing:", userId);

            } catch (error) {

                console.error(
                    "Typing event error:",
                    error.message
                );
            }
        });

        // =====================================
        // STOP TYPING
        // =====================================

        socket.on("stopTyping", async (data) => {

            console.log("STOP TYPING EVENT RECEIVED:", data);

            try {

                const { conversationId } = data || {};

                if (
                    !conversationId ||
                    !Message.db.base.Types.ObjectId.isValid(
                        conversationId
                    )
                ) {
                    console.log(
                        "Invalid conversation ID:",
                        conversationId
                    );

                    return;
                }

                const conversation = await Conversation.findOne({
                    _id: conversationId,
                    participants: userId
                });

                if (!conversation) {
                    console.log(
                        "Conversation not found for user:",
                        userId
                    );

                    return;
                }

                const receiverIds = conversation.participants
                    .filter(
                        participant =>
                            participant.toString() !== userId
                    )
                    .map(participant => participant.toString());

                for (const receiverId of receiverIds) {

                    const isBlocked = await areUsersBlocked(
                        userId,
                        receiverId
                    );

                    if (isBlocked) {

                        console.log(
                            "Stop typing blocked between:",
                            userId,
                            receiverId
                        );

                        continue;
                    }

                    io.to(receiverId).emit(
                        "userStoppedTyping",
                        {
                            userId,
                            conversationId,
                            isTyping: false
                        }
                    );

                    console.log(
                        "Stop typing event sent to:",
                        receiverId
                    );
                }

                console.log("User stopped typing:", userId);

            } catch (error) {

                console.error(
                    "Stop typing event error:",
                    error.message
                );
            }
        });

        // =====================================
        // PENDING OFFLINE MESSAGES
        // =====================================

        const conversationIds = await Conversation.distinct(
            "_id",
            {
                participants: userId
            }
        );

        const pendingMessages = await Message.find({

            conversation: {
                $in: conversationIds
            },

            sender: {
                $ne: userId
            },

            isDelivered: false

        })
            .populate(
                "sender",
                "name email profilePicture"
            )
            .sort({
                createdAt: 1
            });

        const allowedPendingMessages = [];

        for (const message of pendingMessages) {

            const senderId = message.sender?._id
                ? message.sender._id.toString()
                : message.sender.toString();

            const isBlocked = await areUsersBlocked(
                userId,
                senderId
            );

            if (!isBlocked) {
                allowedPendingMessages.push(message);
            }
        }

        if (allowedPendingMessages.length > 0) {

            socket.emit(
                "pendingMessages",
                allowedPendingMessages
            );

            console.log(
                "Pending messages sent:",
                allowedPendingMessages.length
            );
        }

        // =====================================
        // MESSAGE DELIVERY ACKNOWLEDGMENT
        // =====================================

        socket.on("messageReceived", async (data) => {

            try {

                const messageId = data?.messageId;

                if (
                    !messageId ||
                    !Message.db.base.Types.ObjectId.isValid(
                        messageId
                    )
                ) {
                    return;
                }

                const message = await Message.findById(messageId);

                if (!message) return;

                if (message.sender.toString() === userId) return;

                const conversation = await Conversation.findById(
                    message.conversation
                );

                if (!conversation) return;

                const isParticipant = conversation.participants.some(
                    participant =>
                        participant.toString() === userId
                );

                if (!isParticipant) return;

                const isBlocked = await areUsersBlocked(
                    userId,
                    message.sender.toString()
                );

                if (isBlocked) {

                    console.log(
                        "Delivery blocked:",
                        messageId
                    );

                    return;
                }

                const updatedMessage = await Message.findOneAndUpdate(

                    {
                        _id: messageId,
                        sender: { $ne: userId },
                        isDelivered: false
                    },

                    {
                        $set: {
                            isDelivered: true
                        }
                    },

                    {
                        new: true
                    }
                );

                if (!updatedMessage) return;

                io.to(message.sender.toString()).emit(
                    "messageDelivered",
                    {
                        messageId: updatedMessage._id,
                        conversationId: updatedMessage.conversation,
                        isDelivered: true
                    }
                );

                console.log("Message delivered:", messageId);

            } catch (error) {

                console.error(
                    "Delivery acknowledgment error:",
                    error.message
                );
            }
        });

        // =====================================
        // AUDIO / VIDEO CALL
        // INITIATE CALL
        // =====================================

        socket.on("callUser", async (data) => {

            // DEBUG: Check whether callUser is triggered
            console.log("🚨 CALL USER EVENT TRIGGERED!");
            console.log("CALL DATA:", data);
            console.log("CALLING USER:", userId);

            try {

                const {
                    receiverId,
                    conversationId,
                    callType,
                    offer
                } = data || {};

                if (
                    !receiverId ||
                    !conversationId ||
                    !["audio", "video"].includes(callType) ||
                    !offer ||
                    typeof offer !== "object" ||
                    Array.isArray(offer) ||
                    !Message.db.base.Types.ObjectId.isValid(receiverId) ||
                    !Message.db.base.Types.ObjectId.isValid(conversationId)
                ) {

                    return socket.emit("callError", {
                        message: "Invalid call request"
                    });
                }

                const targetUserId = receiverId.toString();

                if (targetUserId === userId) {

                    return socket.emit("callError", {
                        message: "You cannot call yourself"
                    });
                }

                const conversation = await Conversation.findOne({

                    _id: conversationId,

                    participants: {
                        $all: [userId, targetUserId]
                    }

                });

                if (!conversation) {

                    return socket.emit("callError", {
                        message: "Conversation not found"
                    });
                }

                const isBlocked = await areUsersBlocked(
                    userId,
                    targetUserId
                );

                if (isBlocked) {

                    return socket.emit("callError", {
                        message: "You cannot call this user because one of you has blocked the other"
                    });
                }

                if (!onlineUsers.has(targetUserId)) {

                    return socket.emit("callError", {
                        message: "User is offline"
                    });
                }

                if (
                    activeCalls.has(userId) ||
                    activeCalls.has(targetUserId)
                ) {

                    return socket.emit("callError", {
                        message: "User is busy"
                    });
                }

                const savedCall = await Call.create({

                    caller: userId,
                    receiver: targetUserId,
                    conversation: conversationId,
                    callType,
                    status: "ringing"

                });

                // DEBUG: Confirm database record creation
                console.log(
                    "✅ NEW CALL SAVED IN DATABASE:",
                    savedCall._id
                );

                const callId = savedCall._id.toString();

                const call = {

                    callId,
                    callerId: userId,
                    receiverId: targetUserId,
                    conversationId: conversationId.toString(),
                    callType,
                    status: "ringing",
                    createdAt: new Date(),
                    startedAt: null

                };

                activeCalls.set(userId, callId);
                activeCalls.set(targetUserId, callId);

                callDetails.set(callId, call);

                io.to(targetUserId).emit("incomingCall", {

                    callId,
                    callerId: userId,
                    callerName: socket.user.name,
                    callerPicture: socket.user.profilePicture,
                    conversationId,
                    callType,
                    offer

                });

                socket.emit("callInitiated", {

                    callId,
                    receiverId: targetUserId,
                    callType,
                    status: "ringing"

                });

                const timer = setTimeout(async () => {

                    try {

                        const currentCall = callDetails.get(callId);

                        if (
                            !currentCall ||
                            currentCall.status !== "ringing"
                        ) {
                            return;
                        }

                        await Call.findByIdAndUpdate(callId, {

                            status: "missed",
                            endedAt: new Date()

                        });

                        io.to(currentCall.callerId).emit(
                            "callMissed",
                            {
                                callId,
                                receiverId: currentCall.receiverId
                            }
                        );

                        io.to(currentCall.receiverId).emit(
                            "missedCall",
                            {
                                callId,
                                callerId: currentCall.callerId,
                                callType: currentCall.callType
                            }
                        );

                        activeCalls.delete(currentCall.callerId);
                        activeCalls.delete(currentCall.receiverId);
                        callDetails.delete(callId);
                        callTimers.delete(callId);

                        console.log("Missed call saved:", callId);

                    } catch (error) {

                        console.error(
                            "Missed call error:",
                            error.message
                        );
                    }

                }, 30000);

                callTimers.set(callId, timer);

                console.log(
                    `${callType} call initiated:`,
                    callId
                );

            } catch (error) {

                console.error(
                    "Call request error:",
                    error.message
                );

                socket.emit("callError", {
                    message: "Unable to initiate call"
                });
            }
        });

        // =====================================
        // ACCEPT CALL
        // =====================================

        socket.on("acceptCall", async (data) => {

            try {

                const {
                    callId,
                    answer
                } = data || {};

                const call = callDetails.get(callId);

                if (call) {

                    const isBlocked = await areUsersBlocked(
                        userId,
                        call.callerId
                    );

                    if (isBlocked) {

                        return socket.emit("callError", {
                            message: "Call cannot be accepted because one of you has blocked the other"
                        });
                    }
                }

                if (
                    !call ||
                    call.receiverId !== userId ||
                    call.status !== "ringing" ||
                    !answer ||
                    typeof answer !== "object" ||
                    Array.isArray(answer)
                ) {

                    return socket.emit("callError", {
                        message: "Invalid call acceptance"
                    });
                }

                clearTimeout(callTimers.get(callId));
                callTimers.delete(callId);

                call.status = "accepted";
                call.startedAt = new Date();

                await Call.findByIdAndUpdate(callId, {

                    status: "accepted",
                    startedAt: call.startedAt

                });

                io.to(call.callerId).emit("callAccepted", {

                    callId,
                    answer,
                    receiverId: userId

                });

                socket.emit("callConnected", {

                    callId,
                    callerId: call.callerId

                });

                console.log("Call accepted:", callId);

            } catch (error) {

                console.error(
                    "Accept call error:",
                    error.message
                );
            }
        });

        // =====================================
        // REJECT CALL
        // =====================================

        socket.on("rejectCall", async (data) => {

            try {

                const { callId } = data || {};

                const call = callDetails.get(callId);

                if (
                    !call ||
                    call.receiverId !== userId ||
                    call.status !== "ringing"
                ) {
                    return;
                }

                clearTimeout(callTimers.get(callId));
                callTimers.delete(callId);

                await Call.findByIdAndUpdate(callId, {

                    status: "rejected",
                    endedAt: new Date()

                });

                io.to(call.callerId).emit("callRejected", {

                    callId,
                    receiverId: userId

                });

                activeCalls.delete(call.callerId);
                activeCalls.delete(call.receiverId);
                callDetails.delete(callId);

                console.log("Call rejected:", callId);

            } catch (error) {

                console.error(
                    "Reject call error:",
                    error.message
                );
            }
        });

        // =====================================
        // WEBRTC ICE CANDIDATE EXCHANGE
        // =====================================

        socket.on("iceCandidate", async (data) => {

            try {

                const {
                    callId,
                    candidate
                } = data || {};

                const call = callDetails.get(callId);

                if (
                    !call ||
                    !candidate ||
                    !["ringing", "accepted"].includes(call.status)
                ) {
                    return;
                }

                let receiverId;

                if (call.callerId === userId) {

                    receiverId = call.receiverId;

                } else if (call.receiverId === userId) {

                    receiverId = call.callerId;

                } else {

                    return;
                }

                const isBlocked = await areUsersBlocked(
                    userId,
                    receiverId
                );

                if (isBlocked) {

                    console.log(
                        "ICE exchange blocked:",
                        userId,
                        receiverId
                    );

                    return;
                }

                io.to(receiverId).emit("iceCandidate", {

                    callId,
                    candidate,
                    senderId: userId

                });

            } catch (error) {

                console.error(
                    "ICE candidate error:",
                    error.message
                );
            }
        });

        // =====================================
        // END CALL
        // =====================================

        socket.on("endCall", async (data) => {

            try {

                const { callId } = data || {};

                const call = callDetails.get(callId);

                if (
                    !call ||
                    (
                        call.callerId !== userId &&
                        call.receiverId !== userId
                    )
                ) {
                    return;
                }

                const otherUserId =
                    call.callerId === userId
                        ? call.receiverId
                        : call.callerId;

                clearTimeout(callTimers.get(callId));
                callTimers.delete(callId);

                const endedAt = new Date();

                const duration = call.startedAt
                    ? Math.floor(
                        (endedAt - call.startedAt) / 1000
                    )
                    : 0;

                const finalStatus =
                    call.status === "accepted"
                        ? "completed"
                        : call.callerId === userId
                            ? "cancelled"
                            : "rejected";

                await Call.findByIdAndUpdate(callId, {

                    status: finalStatus,
                    endedAt,
                    duration

                });

                io.to(otherUserId).emit("callEnded", {

                    callId,
                    endedBy: userId

                });

                activeCalls.delete(call.callerId);
                activeCalls.delete(call.receiverId);
                callDetails.delete(callId);

                console.log("Call ended:", callId);

            } catch (error) {

                console.error(
                    "End call error:",
                    error.message
                );
            }
        });

        // =====================================
        // DISCONNECT
        // =====================================

        socket.on("disconnect", async () => {

            try {

                const currentSockets = onlineUsers.get(userId);

                if (currentSockets) {

                    currentSockets.delete(socket.id);

                    if (currentSockets.size === 0) {

                        onlineUsers.delete(userId);

                        const activeCallId = activeCalls.get(userId);

                        if (activeCallId) {

                            const call = callDetails.get(activeCallId);

                            if (call) {

                                const otherUserId =
                                    call.callerId === userId
                                        ? call.receiverId
                                        : call.callerId;

                                clearTimeout(
                                    callTimers.get(activeCallId)
                                );

                                callTimers.delete(activeCallId);

                                const endedAt = new Date();

                                const duration = call.startedAt
                                    ? Math.floor(
                                        (endedAt - call.startedAt) / 1000
                                    )
                                    : 0;

                                const finalStatus =
                                    call.status === "accepted"
                                        ? "completed"
                                        : call.callerId === userId
                                            ? "cancelled"
                                            : "missed";

                                await Call.findByIdAndUpdate(
                                    activeCallId,
                                    {
                                        status: finalStatus,
                                        endedAt,
                                        duration
                                    }
                                );

                                io.to(otherUserId).emit("callEnded", {

                                    callId: activeCallId,
                                    endedBy: userId,
                                    reason: "disconnected"

                                });

                                activeCalls.delete(call.callerId);
                                activeCalls.delete(call.receiverId);
                                callDetails.delete(activeCallId);

                                console.log(
                                    "Call ended due to disconnection:",
                                    activeCallId
                                );
                            }
                        }

                        const lastSeen = new Date();

                        const updatedUser = await User.findByIdAndUpdate(

                            userId,

                            {
                                $set: {
                                    isOnline: false,
                                    lastSeen: lastSeen
                                }
                            },

                            {
                                returnDocument: "after"
                            }
                        );

                        await notifyPresence(
                            userId,
                            false,
                            updatedUser?.lastSeen || lastSeen
                        );

                        console.log("User is offline:", userId);
                        console.log("Last seen:", lastSeen);
                    }
                }

                console.log("User disconnected:", userId);

            } catch (error) {

                console.error(
                    "Disconnect error:",
                    error.message
                );
            }
        });

    } catch (error) {

        console.error(
            "Socket connection error:",
            error.message
        );

        socket.disconnect(true);
    }
});

// =====================================
// SERVER START
// =====================================

const PORT = process.env.PORT || 5000;

const startServer = async () => {

    try {

        await connectDB();

        server.listen(PORT, () => {

            console.log(
                `ChatSphere Server running on port ${PORT}`
            );

        });

    } catch (error) {

        console.error(
            "Server startup error:",
            error.message
        );

        process.exit(1);
    }
};

startServer();
