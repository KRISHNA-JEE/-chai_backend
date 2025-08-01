import multer from "multer";
import fs from "fs";
import path from "path";

// Ensure public/temp exists
const tempPath = path.join(process.cwd(), "public", "temp");
if (!fs.existsSync(tempPath)) {
  fs.mkdirSync(tempPath, { recursive: true });
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, tempPath)
    },
    filename: function (req, file, cb) {

      cb(null, file.originalname)
    }
  })
  
  export const upload = multer({
     storage,
    })