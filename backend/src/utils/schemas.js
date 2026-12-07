const { z } = require('zod');
const { detectPlatform } = require('./platform');
const { MAX_TOKEN_LENGTH, TOKEN_PATTERN } = require('../services/render/renderToken');

const videoInfoSchema = z
  .object({
    url: z
      .string({ required_error: 'url is required' })
      .trim()
      .min(1, 'url is required')
      .max(2048, 'url is too long')
      .refine((value) => detectPlatform(value) !== null, {
        message: 'Only YouTube, Instagram and Facebook video URLs are supported',
      }),
  })
  .strict();

const renderParamsSchema = z.object({
  // Memory-only UUIDs (older ids / no secret) or encrypted self-contained tokens.
  renderId: z
    .string()
    .max(MAX_TOKEN_LENGTH, 'Invalid render id')
    .refine((id) => z.string().uuid().safeParse(id).success || TOKEN_PATTERN.test(id), 'Invalid render id'),
});

module.exports = { videoInfoSchema, renderParamsSchema };
