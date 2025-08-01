// routes/playlist.routes.js
import express from "express";
import {
  createPlaylist,
  getUserPlaylists,
  getPlaylistById,
  addVideoToPlaylist,
  removeVideoFromPlaylist,
  deletePlaylist,
  updatePlaylist,
} from "../controllers/playlist.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.post("/", verifyJWT, createPlaylist);
router.get("/", verifyJWT, getUserPlaylists);
router.get("/:playlistId", verifyJWT, getPlaylistById);
router.put("/update/:playlistId", verifyJWT, updatePlaylist);
router.delete("/delete/:playlistId", verifyJWT, deletePlaylist);
router.post("/:playlistId/addvideos/:videoId", verifyJWT, addVideoToPlaylist);
router.delete("/:playlistId/deletevideos/:videoId", verifyJWT, removeVideoFromPlaylist);

export default router;
