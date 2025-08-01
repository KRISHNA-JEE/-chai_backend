import mongoose, {isValidObjectId} from "mongoose" // Corrected: Using isValidObjectId directly
import {Video} from "../models/video.model.js"
import {User} from "../models/user.model.js" // Assuming you have a User model
import {ApiError} from "../utils/apiError.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import {asyncHandler} from "../utils/asyncHandler.js"
import {uploadOnCloudinary, deleteFromCloudinary} from "../utils/cloudinary.js" // Assuming a delete utility as well

// Helper function to check video ownership
const verifyVideoOwnership = async (videoId, userId) => {
    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }
    const video = await Video.findById(videoId);
    if (!video) {
        throw new ApiError(404, "Video not found");
    }
    if (video.owner.toString() !== userId.toString()) {
        throw new ApiError(403, "You are not authorized to perform this action on this video.");
    }
    return video;
};


const getAllVideos = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, query, sortBy, sortType, userId } = req.query;

    const pipeline = [];

    // Stage 1: Filter by userId if provided
    if (userId) {
        if (!isValidObjectId(userId)) {
            throw new ApiError(400, "Invalid User ID for filtering videos");
        }
        pipeline.push({
            $match: {
                owner: new mongoose.Types.ObjectId(userId)
            }
        });
    }

    // Stage 2: Filter by query (title or description)
    // For public listing, only show published videos
    const matchConditions = {
        isPublished: true // Default for public access
    };
    if (query) {
        matchConditions.$or = [
            { title: { $regex: query, $options: "i" } },
            { description: { $regex: query, $options: "i" } }
        ];
    }
    pipeline.push({
        $match: matchConditions
    });

    // Stage 3: Lookup owner details
    pipeline.push(
        {
            $lookup: {
                from: "users",
                localField: "owner",
                foreignField: "_id",
                as: "ownerDetails",
                pipeline: [
                    {
                        $project: {
                            username: 1,
                            avatar: 1,
                            fullName: 1,
                        }
                    }
                ]
            }
        },
        {
            $unwind: "$ownerDetails"
        }
    );

    // Stage 4: Add sorting
    const sort = {};
    const effectiveSortBy = sortBy || "createdAt"; // Default sort by creation date
    const effectiveSortType = sortType === "asc" ? 1 : -1; // Default descending

    sort[effectiveSortBy] = effectiveSortType;
    pipeline.push({
        $sort: sort
    });

    // Stage 5: Project fields to display
    pipeline.push({
        $project: {
            videoFile: 1,
            thumbnail: 1,
            title: 1,
            description: 1,
            duration: 1,
            views: 1,
            isPublished: 1,
            createdAt: 1,
            updatedAt: 1,
            "ownerDetails.username": 1,
            "ownerDetails.avatar": 1,
            "ownerDetails.fullName": 1,
            "ownerDetails._id": 1,
        }
    });

    // Pagination options for mongoose-aggregate-paginate-v2
    const options = {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10)
    };

    const videos = await Video.aggregatePaginate(Video.aggregate(pipeline), options);

    if (!videos.docs || videos.docs.length === 0) {
        return res.status(200).json(new ApiResponse(200, videos, "No videos found."));
    }

    return res.status(200).json(new ApiResponse(200, videos, "Videos fetched successfully."));
});


const publishAVideo = asyncHandler(async (req, res) => {
    const { title, description } = req.body;
    const owner = req.user?._id; // Assuming req.user is populated by verifyJWT

    if (!title || !description || title.trim() === "" || description.trim() === "") {
        throw new ApiError(400, "Title and description are required for the video.");
    }

    if (!owner) {
        throw new ApiError(401, "Unauthorized: Please log in to publish a video.");
    }

    // Get local paths of video and thumbnail files from multer
    const videoLocalPath = req.files?.videoFile?.[0]?.path;
    const thumbnailLocalPath = req.files?.thumbnail?.[0]?.path;

    if (!videoLocalPath) {
        throw new ApiError(400, "Video file is required.");
    }
    if (!thumbnailLocalPath) {
        throw new ApiError(400, "Thumbnail is required.");
    }

    // Upload video and thumbnail to Cloudinary
    const videoUploadResult = await uploadOnCloudinary(videoLocalPath);
    const thumbnailUploadResult = await uploadOnCloudinary(thumbnailLocalPath);

    if (!videoUploadResult || !videoUploadResult.url) {
        throw new ApiError(500, "Failed to upload video to Cloudinary.");
    }
    if (!thumbnailUploadResult || !thumbnailUploadResult.url) {
        throw new ApiError(500, "Failed to upload thumbnail to Cloudinary.");
    }

    const duration = videoUploadResult.duration || 0; // Cloudinary usually provides duration for videos

    // Create video entry in the database
    const video = await Video.create({
        videoFile: videoUploadResult.url,
        publicId_video: videoUploadResult.public_id, // Store Cloudinary public_id for future deletion
        thumbnail: thumbnailUploadResult.url,
        publicId_thumbnail: thumbnailUploadResult.public_id, // Store Cloudinary public_id for future deletion
        title,
        description,
        duration,
        owner,
        isPublished: true, // New videos are published by default
    });

    if (!video) {
        throw new ApiError(500, "Something went wrong while publishing the video.");
    }

    return res
        .status(201)
        .json(new ApiResponse(201, video, "Video published successfully!"));
});

const getVideoById = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID format.");
    }

    // Find video using aggregation to populate owner and ensure it's published
    const video = await Video.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(videoId),
                isPublished: true // Only allow fetching of published videos
            }
        },
        {
            $lookup: {
                from: "users",
                localField: "owner",
                foreignField: "_id",
                as: "ownerDetails",
                pipeline: [
                    {
                        $project: {
                            username: 1,
                            avatar: 1,
                            fullName: 1,
                        }
                    }
                ]
            }
        },
        {
            $unwind: "$ownerDetails"
        },
        {
            $project: {
                videoFile: 1,
                thumbnail: 1,
                title: 1,
                description: 1,
                duration: 1,
                views: 1,
                createdAt: 1,
                updatedAt: 1,
                isPublished: 1,
                "ownerDetails.username": 1,
                "ownerDetails.avatar": 1,
                "ownerDetails.fullName": 1,
                "ownerDetails._id": 1,
            }
        }
    ]);

    if (!video || video.length === 0) {
        throw new ApiError(404, "Video not found or is not published.");
    }

    // Increment view count (fire and forget, or handle more robustly if needed)
    await Video.findByIdAndUpdate(videoId, { $inc: { views: 1 } });

    return res
        .status(200)
        .json(new ApiResponse(200, video[0], "Video fetched successfully."));
});

const updateVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { title, description } = req.body;
    const thumbnailLocalPath = req.files?.thumbnail?.[0]?.path; // Optional new thumbnail

    const user = req.user; // Authenticated user from verifyJWT

    // 1. Validate inputs and ownership
    const video = await verifyVideoOwnership(videoId, user._id);

    if (!title && !description && !thumbnailLocalPath) {
        throw new ApiError(400, "At least one field (title, description, or thumbnail) is required for update.");
    }

    // 2. Handle thumbnail update if new one is provided
    let newThumbnailUrl = video.thumbnail; // Default to existing
    let newThumbnailPublicId = video.publicId_thumbnail;

    if (thumbnailLocalPath) {
        // Delete old thumbnail from Cloudinary
        if (video.publicId_thumbnail) {
            await deleteFromCloudinary(video.publicId_thumbnail);
        }
        // Upload new thumbnail
        const thumbnailUploadResult = await uploadOnCloudinary(thumbnailLocalPath);
        if (!thumbnailUploadResult || !thumbnailUploadResult.url) {
            throw new ApiError(500, "Failed to upload new thumbnail.");
        }
        newThumbnailUrl = thumbnailUploadResult.url;
        newThumbnailPublicId = thumbnailUploadResult.public_id;
    }

    // 3. Update video details in DB
    const updatedVideo = await Video.findByIdAndUpdate(
        videoId,
        {
            $set: {
                title: title || video.title, // Only update if provided
                description: description || video.description, // Only update if provided
                thumbnail: newThumbnailUrl,
                publicId_thumbnail: newThumbnailPublicId,
            }
        },
        { new: true } // Return the updated document
    );

    if (!updatedVideo) {
        throw new ApiError(500, "Failed to update video details.");
    }

    return res
        .status(200)
        .json(new ApiResponse(200, updatedVideo, "Video details updated successfully."));
});


const deleteVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const user = req.user; // Authenticated user from verifyJWT

    // 1. Validate inputs and ownership
    const video = await verifyVideoOwnership(videoId, user._id);

    // 2. Delete video and thumbnail from Cloudinary
    // It's crucial to store public_id when uploading for easy deletion
    if (video.publicId_video) {
        await deleteFromCloudinary(video.publicId_video, "video");
    }
    if (video.publicId_thumbnail) {
        await deleteFromCloudinary(video.publicId_thumbnail, "image");
    }

    // 3. Delete video document from DB
    const deleteResult = await Video.findByIdAndDelete(videoId);

    if (!deleteResult) {
        throw new ApiError(500, "Failed to delete video from database.");
    }

    // 4. (Optional/TODO): Delete all related comments, likes, and watch history entries
    // This typically involves separate calls or Mongoose pre-remove hooks
    // await Comment.deleteMany({ video: videoId });
    // await Like.deleteMany({ video: videoId });
    // await WatchHistory.deleteMany({ video: videoId });
    // etc.

    return res
        .status(200)
        .json(new ApiResponse(200, null, "Video deleted successfully."));
});


const togglePublishStatus = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const user = req.user; // Authenticated user from verifyJWT

    // 1. Validate inputs and ownership
    const video = await verifyVideoOwnership(videoId, user._id);

    // 2. Toggle the isPublished status
    video.isPublished = !video.isPublished;
    await video.save({ validateBeforeSave: false }); // Skip validation as only publish status changes

    return res
        .status(200)
        .json(new ApiResponse(200, video, `Video publish status toggled to ${video.isPublished}.`));
});

export {
    getAllVideos,
    publishAVideo,
    getVideoById,
    updateVideo,
    deleteVideo,
    togglePublishStatus
}