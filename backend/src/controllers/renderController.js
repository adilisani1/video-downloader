const asyncHandler = require('../utils/asyncHandler');
const { renderService } = require('../services/render');

const startRender = asyncHandler(async (req, res) => {
  const data = await renderService.start(req.validated.params.renderId);
  res.status(202).json({ success: true, data });
});

const getRenderStatus = (req, res) => {
  const data = renderService.status(req.validated.params.renderId);
  res.status(200).json({ success: true, data });
};

module.exports = { startRender, getRenderStatus };
