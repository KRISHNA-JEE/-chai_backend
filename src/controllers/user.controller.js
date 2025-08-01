import { asyncHandler } from "../utils/asyncHandler.js";
import {ApiError} from "../utils/apiError.js";
import { User } from "../models/user.model.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import jwt from "jsonwebtoken";
import mongoose from 'mongoose'

const generateAccessAndRefreshToken = async (userID) =>{
   try{
      const user = await User.findById(userID)
      const accessToken = user.generateAccessToken()
      const refreshToken = user.generateRefreshToken()

      user.refreshToken = refreshToken
      await user.save({validateBeforeSave: false})

      return {accessToken, refreshToken}
   } catch (error) {
      throw new ApiError(500, "Something went wrong while generating referesh and access tokens")
   }
}
const registerUser = asyncHandler( async (req, res) => {
   // get user details from frontend
   // validation - not empty
   // check if user already exists: username, email
   // check for images, check for avtar
   // upload them to cloudinary, avatar
   // create user object - create entry in db
   // remove password and refresh token field from response
   // check for user creation
   // return res

   const {fullName, email, username, password} = req.body
   console.log("email: ", email,"name:",fullName)
   if(
      [fullName, email, username, password].some( (field) => 
         field?.trim() === "" )
    ) {
      throw new ApiError(400,"All field are required")
   }

   const existedUser = await User.findOne({
      $or: [
        { username: username.toLowerCase() },
        { email: email.toLowerCase() }
      ]
    });
    

   if (existedUser) {
      throw new ApiError(409, "User with email or username already exists")
   }

   const avtarLocalPath = req.files?.avtar[0]?.path ;
   const coverImageLocalPath = req.files?.coverImage[0]?.path;

   if (!avtarLocalPath) {
      throw new ApiError(400, "Avtar is required")
   }

   const avtar = await uploadOnCloudinary(avtarLocalPath)
   const coverImage = await uploadOnCloudinary(coverImageLocalPath)

   if (!avtar){
      throw new ApiError(400,"Avtar file is required")
   }

   const user = await User.create({
      fullName,
      avatar: avtar.url,
      coverImage: coverImage?.url || "",
      email: email.toLowerCase(),
      password,
      username: username.toLowerCase(),
    });
    

   const createdUser = await User.findById(user._id).select(
      "-password -refreshToken"
   )

   if (!createdUser) {
      throw new ApiError(500, "Something went wrong while registering the user")
   }

   return res.status(201).json(
      new ApiResponse(200, "User registured successfully")
   ) 

} )

const loginUser = asyncHandler( async (req, res) => {
   // req body -> data
   // username or email 
   // find user by username or email
   // password check
   // access and refresh token generation
   // send cookie

   const {email,username, password} = req.body
   console.log(email);
   if (!username && !email) {
      throw new ApiError(400, "Uusername and password is required")
  } 

  const user = await User.findOne({
   $or: [{username}, {email}]
  })

   if (!user) {
      throw new ApiError(404, "User not found")
   }

   const isPasswordCorrect = await user.isPasswordCorrect(password)

   if (!isPasswordCorrect) {
      throw new ApiError(401, "Invalid credintial")
   }

   const {accessToken, refreshToken} = await generateAccessAndRefreshToken(user._id)

   const loggedInUser = await User.findById(user._id).select("-password -refreshToken")

   const options = {
      httpOnly: true,
      secure: true
   }

   return res
   .status(200)
   .cookie("accessToken", accessToken, options)
   .cookie("refreshToken", refreshToken, options)
   .json(
      new ApiResponse(200,
      "User logged in successfully",
      {
         user: loggedInUser,
         accessToken,
         refreshToken
      }
      )
   )
})

const logoutUser = asyncHandler( async (req, res) => {
      await User.findByIdAndUpdate(
         req.user._id, {
            $unset: {
               refreshToken: 1 //this removes the field from the document
            }
         },
         {
            new: true
         }
      )
      console.log(`✅ User with ID ${req.user._id} has logged out.`);


   const options = {
      httpOnly: true,
      secure: true
   }

   return res
   .status(200)
   .clearCookie("accessToken", options)
   .clearCookie("refreshToken", options)
   .json(
      new ApiResponse(200, {} ,"User logged out successfully")
   )
   

})

const refreshAccessToken = asyncHandler( async (req, res) => {
   // get refresh token from cookie
   const incomingRefreshToken = req.cookies.refreshToken || 
   req.body.refreshToken 

   if (!incomingRefreshToken) {
      throw new ApiError(401, "Refresh token is required")
   }

   // verify refresh token
  try {
    const decodedToken = jwt.verify(
       incomingRefreshToken, 
       process.env.REFRESH_TOKEN_SECRET)
 
    const user = await User.findById(decodedToken?._id)
 
    if (!user) {
       throw new ApiError(404, "User not found")
    }
 
    if(user?.refreshToken !== incomingRefreshToken){
       throw new ApiError(401, "refresh token is expired or used")
    }
    
    // generate new access token
    const options = {
       httpOnly: true,
       secure: true
    }
 
    const {accessToken, newRefreshToken} = await generateAccessAndRefreshToken(user._id)
 
    return res
    .status(200)
    // send cookie
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", newRefreshToken, options)
    .json(
       new ApiResponse(200,
          "Access token refreshed successfully",
          {
             accessToken,
             refreshToken: newRefreshToken
          }
       )
    )
  } catch (error) {
      throw new ApiError(401, error?.message ,"Invalid refresh token")
  }
})

const changeCurrentPassword = asyncHandler(async(req,res) => {
   const {oldPassword, newPassword} = req.body

   const user = await User.findById(req.user?._id)
   const isPasswordCorrect = await user.
   isPasswordCorrect(oldPassword)

   if(!isPasswordCorrect){
      throw new ApiError(400, "Invalid old password")
   }

   user.password = newPassword
   await user.save({validateBeforeSave: false})

   return res
   .status(200)
   .json(new ApiResponse(200, {} ,
       "Password changed successfully" ))
})

const getCurrentUser = asyncHandler(async(req,res) => {
   return res
   .status(200)
   .json(new ApiResponse (
      200, 
      req.user,
      "current user fetched sucessfully"))
})

const updateAccountDetails = asyncHandler(async(req,res) => {
   const {fullName, email} = req.body

   if(!fullName || !email){
      throw new ApiError(400,"All fields are required")
   }

   const user = await User.findByIdAndUpdate(
      req.user?._id,
      {
         $set:{
            fullName,
            email: email
         }
      },
      {new: true}
   ).select("-password")

   return res
   .status(200)
   .json(new ApiResponse(200, user, "Account details updated successfully"))
})

const updateUserAvtar = asyncHandler(async(req, res) => {
   const avtarLocalPath = req.file?.path

   if(!avtarLocalPath){
      throw new ApiError(400, "Avatar file is missing")
   }

   const avatar = await uploadOnCloudinary
   (avtarLocalPath)

   if(!avatar.url){
      throw new ApiError(400,"Error while uploading on avatar")
   }

   const user = await User.findByIdAndUpdate(
      req.user?._id,
      {
         $set:{
            avatar: avatar.url
         }
      },
      {new: true}
   ).select("-password")

    return res
   .status(200)
   .json(
      new ApiResponse(200, user, "AvtarImage updated successfully")
   )
})

const updateUserCoverImage = asyncHandler(async(req, res) => {
   const coverImageLocalPath = req.file?.path

   if(!coverImageLocalPath){
      throw new ApiError(400, "CoverImage file is missing")
   }

   const coverImage = await uploadOnCloudinary
   (coverImageLocalPath)

   if(!coverImage.url){
      throw new ApiError(400,"Error while uploading on coverImage")
   }

   const user = await User.findByIdAndUpdate(
      req.user?._id,
      {
         $set:{
            coverImage: coverImage.url
         }
      },
      {new: true}
   ).select("-password")

   return res
   .status(200)
   .json(
      new ApiResponse(200, user, "Cover image updated successfully")
   )
})

const getUserChannelProfile = asyncHandler(async(req, res) => {
   const{username} = req.params

   if(!username?.trim()){
      throw new ApiError(400,"username is missing")
   }

   const channel = await User.aggregate([
      {
         $match:{
            username: username?.toLowerCase()
         }
      },
      {
         $lookup:{
            from: "subscriptions",
            localField:"_id",
            foreignField: "channel",
            as: "subscribers"
         }
      },
      {
         $lookup:{
            from: "subscriptions",
            localField:"_id",
            foreignField: "subscriber",
            as: "subscribedTo"
         }
      },
      {
         $addFields: {
            subscribersCount: {
               $size: "$subscribers"
            },
            channelsSubscribedToCount: {
               $size: "$subscribedTo"
            },
            isSubscribed: {
               $cond: {
                  if: {$in: [req.user?._id,
                      "$subscribers.subscriber"]},
                      then: true,
                      else: false
               }
            }
         }
      },
      {
         $project:{
            fullName: 1,
            username: 1,
            subscribersCount: 1,
            isSubscribed: 1,
            avatar: 1,
            coverImage: 1,
            email: 1
         }
      }
   ])

   if(!channel?.length){
      throw new ApiError(404, "channel does not exists")
   }

   return res
   .status(200)
   .json(
      new ApiResponse(200, channel[0],"user channel fetched sucessfully")
   )
})

const getWatchHistory = asyncHandler(async(req, res) => {
   const user = await User.aggregate([
      {
         $match: {
            _id: new mongoose.Types.ObjectId(req.user._id)
         }
      },
      {
         $lookup: {
            from: "vidios",
            localField: "watchHistory",
            foreignField: "_id",
            as: "watchHistory",
            pipeline: [
               {
                  $lookup: {
                     from: "users",
                     localField: "owner",
                     foreignField: "_id",
                     as: "owner",
                     pipeline: [
                        {
                           $project: {
                              fullName: 1,
                              username: 1,
                              avatar: 1
                           }
                        }
                     ]
                  }
               },
               {
                  $addFields:{
                     owner:{
                        $first: "$owner"
                     }
                  }
               }
            ]
            
         }
      }
   ])

   return res
   .status(200)
   .json(
      new ApiResponse(
         200,
         user[0].watchHistory,
         "Watch history fetched sucessfully"
      )
   )
})

export {
   registerUser,
   loginUser,
   logoutUser,
   refreshAccessToken,
   changeCurrentPassword,
   getCurrentUser,
   updateAccountDetails,
   updateUserAvtar,
   updateUserCoverImage,
   getUserChannelProfile,
   getWatchHistory
}