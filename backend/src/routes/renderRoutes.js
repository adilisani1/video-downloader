const { Router } = require('express');
const { getRenderStatus, startRender } = require('../controllers/renderController');
const { renderStatusLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const { renderParamsSchema } = require('../utils/schemas');

const router = Router();

router.post('/:renderId/start', validate(renderParamsSchema, 'params'), startRender);
// Polled by the app while a video is being prepared; it has its own, higher limit.
router.get('/:renderId/status', renderStatusLimiter, validate(renderParamsSchema, 'params'), getRenderStatus);

module.exports = router;
