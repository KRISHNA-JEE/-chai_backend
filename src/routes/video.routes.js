import { Router } from "express";
import {
  getAllVideos,
  publishAVideo,
  getVideoById,
  updateVideo,
  deleteVideo,
  togglePublishStatus
} from "../controllers/video.controller.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";

const router = Router();

// ✅ Public Routes
router.route("/").get(getAllVideos); // Get all published videos

// ✅ POST /publish
router.route("/publish").post(
  verifyJWT,
  upload.fields([
    { name: "videoFile", maxCount: 1 },
    { name: "thumbnail", maxCount: 1 }
  ]),
  publishAVideo
);

// ✅ PATCH /toggle-publish/:videoId
router.route("/toggle-publish/:videoId").patch(
  verifyJWT,
  togglePublishStatus
);

// ✅ GET /details/:videoId
router.route("/:videoId").get(getVideoById);

// ✅ PATCH /update/:videoId
router.route("/update/:videoId").patch(
  verifyJWT,
  upload.fields([
    { name: "thumbnail", maxCount: 1 }
  ]),
  updateVideo
);

// ✅ DELETE /delete/:videoId
router.route("/delete/:videoId").delete(
  verifyJWT,
  deleteVideo
);

export default router;

