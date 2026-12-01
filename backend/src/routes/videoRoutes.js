const { Router } = require('express');
const { getVideoInfo } = require('../controllers/videoController');
const { videoInfoLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const { videoInfoSchema } = require('../utils/schemas');

const router = Router();

router.post('/info', videoInfoLimiter, validate(videoInfoSchema), getVideoInfo);

module.exports = router;
