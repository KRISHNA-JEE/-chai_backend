import mongoose from "mongoose"
import Comment from "../models/comment.model.js"
import { Video } from "../models/video.model.js";
import {ApiError} from "../utils/apiError.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import {asyncHandler} from "../utils/asyncHandler.js"

const getVideoComments = asyncHandler(async (req, res) => {
    // Extract videoId from route parameters
    const { videoId } = req.params;
    // Extract pagination options from query parameters, with defaults
    const { page = 1, limit = 10 } = req.query;

    // Validate if the provided videoId is a valid MongoDB ObjectId
    if (!mongoose.isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID format. Please provide a valid ObjectId.");
    }

    // Check if the video exists and is published before fetching comments
    // This ensures comments are only fetched for valid, accessible videos.
    const video = await Video.findById(videoId);
    if (!video || !video.isPublished) {
        throw new ApiError(404, "Video not found or is not published.");
    }

    // Define pagination and sorting options for mongoose-aggregate-paginate-v2
    const options = {
        page: parseInt(page), // Ensure page number is an integer
        limit: parseInt(limit), // Ensure limit is an integer
        sort: { createdAt: -1 } // Sort comments by creation date in descending order (most recent first)
    };

    // Construct the aggregation pipeline to fetch comments
    const commentsAggregate = Comment.aggregate([
        {
            // Stage 1: Match comments that belong to the specified video ID
            // 'video' is the field name in your Comment model that references the Video ObjectId.
            $match: {
                video: new mongoose.Types.ObjectId(videoId)
            }
        },
        {
            // Stage 2: Perform a left outer join with the 'users' collection
            // to get details of the comment owner.
            $lookup: {
                from: "users", // The collection name for your User model (Mongoose pluralizes "User" to "users")
                localField: "owner", // Field from the input documents (Comment model)
                foreignField: "_id", // Field from the "users" documents
                as: "ownerDetails" // The output array field name
            }
        },
        {
            // Stage 3: Deconstructs the 'ownerDetails' array field from the input documents
            // to output a document for each element. Since a comment has one owner,
            // this effectively unwinds the array and makes ownerDetails an object directly.
            $unwind: "$ownerDetails"
        },
        {
            // Stage 4: Reshapes each document in the stream, including or excluding fields.
            // We select the comment content, creation timestamp, and specific owner details.
            $project: {
                content: 1, // Include comment content
                createdAt: 1, // Include comment creation timestamp
                "ownerDetails.username": 1, // Include owner's username
                "ownerDetails.avatar": 1, // Include owner's avatar
                "ownerDetails._id": 1, // Include owner's ID
                // You can add more owner details here if needed (e.g., ownerDetails.fullName)
            }
        }
    ]);

    // Execute the aggregation pipeline with pagination
    const result = await Comment.aggregatePaginate(commentsAggregate, options);

    // Send a successful API response with the fetched comments
    return res
        .status(200)
        .json(new ApiResponse(200, result, "Video comments fetched successfully"));
});

const addComment = asyncHandler(async (req, res) => {
    // TODO: add a comment to a video
    const { videoId } = req.params; // Get video ID from route parameters (e.g., /videos/:videoId/comments)
    const { content } = req.body;   // Get comment content from the request body
    const owner = req.user?._id;    // Assuming req.user is populated by your authentication middleware

    // 1. Input Validation: Check for valid video ID format
    if (!mongoose.isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID format. Please provide a valid ObjectId.");
    }

    // 2. Input Validation: Check if comment content is provided
    if (!content || content.trim() === "") {
        throw new ApiError(400, "Comment content is required.");
    }

    // 3. Authorization Check: Ensure the user is logged in
    if (!owner) {
        throw new ApiError(401, "Unauthorized: Please log in to add a comment.");
    }

    // 4. Video Existence Check: Verify that the video exists and is published
    const video = await Video.findById(videoId);
    if (!video || !video.isPublished) {
        throw new ApiError(404, "Video not found or is not published.");
    }

    // 5. Create the new comment document
    const comment = await Comment.create({
        content,
        video: videoId, // Link the comment to the video using its ID (ensure your Comment model has a 'video' field referencing 'Video')
        owner           // Assign the authenticated user as the owner of the comment
    });

    // 6. Check if the comment was successfully created
    if (!comment) {
        throw new ApiError(500, "Something went wrong while adding the comment.");
    }

    // 7. Send a successful response
    return res
        .status(201) // 201 Created status for successful resource creation
        .json(new ApiResponse(201, comment, "Comment added successfully!"));
});

const updateComment = asyncHandler(async (req, res) => {
    // TODO: update a comment
    const { commentId } = req.params; // Get comment ID from route parameters
    const { content } = req.body;   // Get updated content from the request body
    const owner = req.user?._id;    // Assuming req.user is populated by your authentication middleware

    // 1. Input Validation: Check for valid comment ID format
    if (!mongoose.isValidObjectId(commentId)) {
        throw new ApiError(400, "Invalid comment ID format. Please provide a valid ObjectId.");
    }

    // 2. Input Validation: Check if new content is provided and not empty
    if (!content || content.trim() === "") {
        throw new ApiError(400, "Comment content cannot be empty.");
    }

    // 3. Authorization Check: Ensure the user is logged in
    if (!owner) {
        throw new ApiError(401, "Unauthorized: Please log in to update a comment.");
    }

    // 4. Find the comment by its ID
    const comment = await Comment.findById(commentId);

    // 5. Check if the comment exists
    if (!comment) {
        throw new ApiError(404, "Comment not found.");
    }

    // 6. Authorization Check: Ensure the logged-in user is the owner of the comment
    // Convert owner IDs to strings for robust comparison
    if (comment.owner.toString() !== owner.toString()) {
        throw new ApiError(403, "Forbidden: You are not authorized to update this comment.");
    }

    // 7. Update the comment's content and save it
    comment.content = content;
    await comment.save({ validateBeforeSave: false }); // `validateBeforeSave: false` can be used if you're certain no other schema validations are needed/desired on update.

    // 8. Send a successful response
    return res
        .status(200) // 200 OK status for successful update
        .json(new ApiResponse(200, comment, "Comment updated successfully!"));
});

const deleteComment = asyncHandler(async (req, res) => {
    // TODO: delete a comment
    const { commentId } = req.params; // Get comment ID from route parameters
    const owner = req.user?._id;    // Assuming req.user is populated by your authentication middleware

    // 1. Input Validation: Check for valid comment ID format
    if (!mongoose.isValidObjectId(commentId)) {
        throw new ApiError(400, "Invalid comment ID format. Please provide a valid ObjectId.");
    }

    // 2. Authorization Check: Ensure the user is logged in
    if (!owner) {
        throw new ApiError(401, "Unauthorized: Please log in to delete a comment.");
    }

    // 3. Find the comment by its ID
    const comment = await Comment.findById(commentId);

    // 4. Check if the comment exists
    if (!comment) {
        throw new ApiError(404, "Comment not found.");
    }

    // 5. Authorization Check: Ensure the logged-in user is the owner of the comment
    // Convert owner IDs to strings for robust comparison
    if (comment.owner.toString() !== owner.toString()) {
        throw new ApiError(403, "Forbidden: You are not authorized to delete this comment.");
    }

    // 6. Delete the comment from the database
    await comment.deleteOne(); // Using deleteOne() is clear and recommended

    // 7. Send a successful response
    return res
        .status(200) // 200 OK status for successful deletion
        .json(new ApiResponse(200, null, "Comment deleted successfully!")); // Data is null as the resource is removed
});

export {
    getVideoComments, 
    addComment, 
    updateComment,
     deleteComment
    }