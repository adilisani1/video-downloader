const { z } = require('zod');
const { detectPlatform } = require('./platform');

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
  renderId: z.string().uuid('Invalid render id'),
});

module.exports = { videoInfoSchema, renderParamsSchema };
