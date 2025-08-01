import express from "express";
import { toggleSubscription, getUserChannelSubscribers, getSubscribedChannels } from "../controllers/subscription.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = express.Router();

// 🔄 Toggle subscribe/unsubscribe to a channel (user must be logged in)
router.route("/toggle/:channelId").post(verifyJWT, toggleSubscription);

// 📥 Get all subscribers of a channel
router.route("/subscribers/:channelId").get(getUserChannelSubscribers);

// 📤 Get all channels a user has subscribed to
router.route("/subscriptions/:subscriberId").get(getSubscribedChannels);

export default router;
