import { z } from "zod";

import { getSessionCookieName, getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { buildRepair, downloaderStatus, inspectMedia } from "./media";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(getSessionCookieName(ctx.req), {
        ...cookieOptions,
        maxAge: -1,
      });
      return { success: true } as const;
    }),
  }),
  media: router({
    inspect: publicProcedure.input(z.object({ url: z.string().trim().min(8).max(2048) })).mutation(({ input }) => inspectMedia(input.url)),
    repair: publicProcedure
      .input(
        z.object({
          url: z.string().trim().max(2048).optional(),
          error: z.string().trim().max(2000).optional(),
          format: z.enum(["video", "audio"]).default("video"),
        }),
      )
      .mutation(({ input }) => buildRepair(input)),
    downloaderStatus: publicProcedure.query(() => downloaderStatus()),
  }),
});

export type AppRouter = typeof appRouter;
