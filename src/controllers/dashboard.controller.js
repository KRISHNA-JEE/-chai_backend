import mongoose from "mongoose"
import { Video } from "../models/video.model.js"
import { Subscription } from "../models/subscription.model.js"
import { Like } from "../models/like.model.js"
import { ApiError } from "../utils/apiError.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { asyncHandler } from "../utils/asyncHandler.js"

// GET stats of current user's channel (e.g. total views, subscribers, likes, videos)
const getChannelStats = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    const totalVideos = await Video.countDocuments({ owner: userId });

    const videos = await Video.find({ owner: userId });
    const totalViews = videos.reduce((sum, video) => sum + (video.views || 0), 0);

    const totalLikes = await Like.countDocuments({ video: { $in: videos.map(v => v._id) } });

    const totalSubscribers = await Subscription.countDocuments({ channel: userId });

    return res.status(200).json(
        new ApiResponse(200, {
            totalVideos,
            totalViews,
            totalLikes,
            totalSubscribers
        }, "Channel stats fetched successfully")
    );
});

// GET all videos uploaded by the current user
const getChannelVideos = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    const videos = await Video.find({ owner: userId }).sort({ createdAt: -1 });

    return res.status(200).json(
        new ApiResponse(200, videos, "Channel videos fetched successfully")
    );
});

export {
    getChannelStats,
    getChannelVideos
}
