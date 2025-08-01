import express from "express";
import {
    toggleCommentLike,
    toggleTweetLike,
    toggleVideoLike,
    getLikedVideos
} from "../controllers/like.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = express.Router();

// Toggle like on a video
router.post("/videoLike/:videoId", verifyJWT, toggleVideoLike);

// Toggle like on a comment
router.post("/commentLike/:commentId", verifyJWT, toggleCommentLike);

// Toggle like on a tweet
router.post("/tweetLike/:tweetId", verifyJWT, toggleTweetLike);

// Get all liked videos of the current user
router.get("/getCountLikeVideos", verifyJWT, getLikedVideos);

export default router;
