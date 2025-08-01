import { Router } from "express";
import {
  getVideoComments,
  addComment,
  updateComment,
  deleteComment
} from "../controllers/comment.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/get/:videoId", getVideoComments);
router.post("/post/:videoId", verifyJWT, addComment);
router.patch("/update/:commentId", verifyJWT, updateComment);
router.delete("/delete/:commentId", verifyJWT, deleteComment);

export default router;
