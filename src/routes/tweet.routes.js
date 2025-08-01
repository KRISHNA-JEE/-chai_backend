import express from "express";
import {
    createTweet,
    getUserTweets,
    updateTweet,
    deleteTweet
} from "../controllers/tweet.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = express.Router();

// Create a tweet (authenticated user)
router.post("/", verifyJWT, createTweet);

// Get tweets by a specific user or the current user
router.get("/:userId?", verifyJWT, getUserTweets); // optional :userId

// Update a tweet by ID
router.put("/update/:tweetId", verifyJWT, updateTweet);

// Delete a tweet by ID
router.delete("/delete/:tweetId", verifyJWT, deleteTweet);

export default router;
