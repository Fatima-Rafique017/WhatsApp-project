
const Call = require("../models/Call");

const getCallHistory = async (req, res) => {
    try {
        const userId = req.user._id;

        const {
            type,
            startDate,
            endDate,
            userId: otherUserId
        } = req.query;

        // Base query
        const query = {
            $or: [
                { caller: userId },
                { receiver: userId }
            ]
        };

        // Call type filters
        if (type === "missed") {
            query.status = "missed";
        }
        else if (type === "audio") {
            query.callType = "audio";
        }
        else if (type === "video") {
            query.callType = "video";
        }
        else if (type && type !== "all") {
            return res.status(400).json({
                success: false,
                message: "Invalid call history filter"
            });
        }

        // Validate Specific User ID
        if (otherUserId && !/^[0-9a-fA-F]{24}$/.test(otherUserId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        // Specific User Filter
        if (otherUserId) {
            query.$and = [
                {
                    $or: [
                        { caller: userId, receiver: otherUserId },
                        { caller: otherUserId, receiver: userId }
                    ]
                }
            ];
        }

        // Date filters (YYYY-MM-DD)
        if (startDate || endDate) {
            const dateFilter = {};

            if (startDate) {
                const start = new Date(`${startDate}T00:00:00.000Z`);

                if (
                    !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
                    isNaN(start.getTime()) ||
                    start.toISOString().slice(0, 10) !== startDate
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid startDate. Use YYYY-MM-DD"
                    });
                }

                dateFilter.$gte = start;
            }

            if (endDate) {
                const end = new Date(`${endDate}T00:00:00.000Z`);

                if (
                    !/^\d{4}-\d{2}-\d{2}$/.test(endDate) ||
                    isNaN(end.getTime()) ||
                    end.toISOString().slice(0, 10) !== endDate
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid endDate. Use YYYY-MM-DD"
                    });
                }

                // Include complete end date
                end.setUTCDate(end.getUTCDate() + 1);
                dateFilter.$lt = end;
            }

            if (
                startDate &&
                endDate &&
                new Date(startDate) > new Date(endDate)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "startDate cannot be after endDate"
                });
            }

            query.createdAt = dateFilter;
        }

        // Fetch Call History
        const calls = await Call.find(query)
            .populate("caller", "name email profilePicture")
            .populate("receiver", "name email profilePicture")
            .populate("conversation")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            filter: type || "all",
            userId: otherUserId || null,
            startDate: startDate || null,
            endDate: endDate || null,
            count: calls.length,
            calls
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = { getCallHistory };

