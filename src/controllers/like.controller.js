import mongoose, { isValidObjectId } from "mongoose";
import { Like } from "../models/like.model.js";
import { ApiError } from "../utils/apiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const toggleLike = async ({ userId, filter }) => {
    const existingLike = await Like.findOne({ likedBy: userId, ...filter });

    if (existingLike) {
        await Like.deleteOne({ _id: existingLike._id });
        return { liked: false };
    } else {
        await Like.create({ likedBy: userId, ...filter });
        return { liked: true };
    }
};

const toggleVideoLike = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }

    const result = await toggleLike({
        userId: req.user._id,
        filter: { vidio: videoId },
    });

    return res.status(200).json(new ApiResponse(200, result, `Video like ${result.liked ? "added" : "removed"}`));
});

const toggleCommentLike = asyncHandler(async (req, res) => {
    const { commentId } = req.params;

    if (!isValidObjectId(commentId)) {
        throw new ApiError(400, "Invalid comment ID");
    }

    const result = await toggleLike({
        userId: req.user._id,
        filter: { comment: commentId },
    });

    return res.status(200).json(new ApiResponse(200, result, `Comment like ${result.liked ? "added" : "removed"}`));
});

const toggleTweetLike = asyncHandler(async (req, res) => {
    const { tweetId } = req.params;

    if (!isValidObjectId(tweetId)) {
        throw new ApiError(400, "Invalid tweet ID");
    }

    const result = await toggleLike({
        userId: req.user._id,
        filter: { tweet: tweetId },
    });

    return res.status(200).json(new ApiResponse(200, result, `Tweet like ${result.liked ? "added" : "removed"}`));
});

const getLikedVideos = asyncHandler(async (req, res) => {
    const likes = await Like.find({
        likedBy: req.user._id,
        $or: [
            { video: { $exists: true } },
            { vidio: { $exists: true } } // allow fetching old data, but won't populate
        ]
    }).populate("video"); // ✅ only populate defined field

    return res.status(200).json(
        new ApiResponse(200, likes, "Liked videos fetched successfully")
    );
});


export {
    toggleCommentLike,
    toggleTweetLike,
    toggleVideoLike,
    getLikedVideos
};
