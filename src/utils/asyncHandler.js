

// src/utils/asyncHandler.js
const asyncHandler = (requestHandler) => {
    return (req, res, next) => {
      Promise.resolve(requestHandler(req, res, next)).catch(next);
    };
  };
  
  export { asyncHandler };
  

// const asyncHandler=() =>{}
// const asyncHandler = (fn) => () => {}
// const asyncHandler = (fb) => async()=> {}


// const asyncHandler = (fn) => async (req, res, next) => {
//     try{

//     } catch(error) {
//         res.status(err.code || 500).json({
//             sucess: false,
//             message: err.message
//         })
//     }
// }
