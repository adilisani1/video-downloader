const asyncHandler = require('../utils/asyncHandler');
const videoService = require('../services/videoService');

const getVideoInfo = asyncHandler(async (req, res) => {
  const { url } = req.validated.body;
  const data = await videoService.getVideoInfo(url);
  res.status(200).json({ success: true, data });
});

module.exports = { getVideoInfo };
